// Characters' own spoken lines for a stage project: TTS per line, a loudness envelope for lip-sync, and sound cues.
// Usage: node voices.mjs <project-dir>
// Reads timeline.json: cast.<id>.voice ("de-DE-ConradNeural"), .rate ("+0%"), .pitch ("+0Hz"), and in shots
// characters[].say: [{ at, text, voice?, rate?, pitch?, volume?, echo? }]  (at: seconds into the shot or { word, nth }).
// Writes voices/*.wav, voices.json (start cue + 60 Hz envelope per line, read by lib/stage.js for the mouths) and
// adds the clips to cues.json as sfx entries marked "voice": true (replacing earlier ones), so mix_audio.mjs mixes them.
import { spawnSync } from 'node:child_process';
import { readFile, writeFile, mkdir, access } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import path from 'node:path';

const dir = path.resolve(process.argv[2] ?? '.');
const p = (f) => path.join(dir, f);
const T = JSON.parse(await readFile(p('timeline.json'), 'utf8'));
const run = (cmd, args, opts = {}) => spawnSync(cmd, args, { encoding: opts.encoding ?? 'utf8', maxBuffer: 1 << 28, ...opts });
const python = ['python', 'python3', 'py'].find((c) => run(c, ['-c', 'import edge_tts']).status === 0);
if (!python) { console.error('edge-tts not found: pip install edge-tts'); process.exit(1); }
const SPEAK = `
import asyncio, sys, edge_tts
text, voice, rate, pitch, out = sys.argv[1:6]
asyncio.run(edge_tts.Communicate(text, voice, rate=rate, pitch=pitch).save(out))
`;
await mkdir(p('voices'), { recursive: true });
const RATE = 60, lines = [];
for (const [si, shot] of (T.shots ?? []).entries()) {
  for (const ch of shot.characters ?? []) {
    for (const [k, say] of (ch.say ?? []).entries()) {
      const c = T.cast?.[ch.id] ?? {}, voice = say.voice ?? c.voice ?? 'en-US-GuyNeural', rate = say.rate ?? c.rate ?? '+0%', pitch = say.pitch ?? c.pitch ?? '+0Hz';
      const key = createHash('sha1').update(`${voice}|${rate}|${pitch}|${say.text}|${say.echo ?? ''}`).digest('hex').slice(0, 12);
      const mp3 = p(`voices/${key}.mp3`), wav = `voices/${ch.id}_${si + 1}_${k + 1}_${key}.wav`;
      if (!(await access(mp3).then(() => true, () => false))) {
        let r; for (let a = 1; a <= 4 && r?.status !== 0; a++) r = run(python, ['-c', SPEAK, say.text, voice, rate, pitch, mp3]);
        if (r.status !== 0) { console.error(`TTS failed for "${say.text}": ${r.stderr.trim().split('\n').at(-1)}`); process.exit(1); }
      }
      // trim leading/trailing silence; optional echo (a shout across a camp)
      const trim = 'silenceremove=start_periods=1:start_threshold=-45dB:stop_periods=-1:stop_threshold=-45dB';
      run('ffmpeg', ['-loglevel', 'error', '-y', '-i', mp3, '-af', [trim, say.echo ? 'aecho=0.8:0.85:260|520:0.45|0.25' : null].filter(Boolean).join(','), '-ar', '24000', '-ac', '1', p(wav)]);
      // loudness envelope for lip-sync from the dry voice (an echo tail would keep the mouth moving): RMS per 1/60 s,
      // normalised to the line's 95th percentile, then smoothed
      const pcm = run('ffmpeg', ['-loglevel', 'error', '-i', mp3, '-af', trim, '-f', 's16le', '-ac', '1', '-ar', '24000', '-'], { encoding: 'buffer' }).stdout;
      const smp = new Int16Array(pcm.buffer, pcm.byteOffset, Math.floor(pcm.length / 2)), win = 24000 / RATE;
      let env = []; for (let i = 0; i < smp.length; i += win) { let s = 0, n = 0; for (let j = i; j < Math.min(i + win, smp.length); j++) { s += (smp[j] / 32768) ** 2; n++; } env.push(Math.sqrt(s / Math.max(1, n))); }
      const ref = [...env].sort((a, b) => a - b)[Math.floor(env.length * 0.95)] || 1;
      env = env.map((v, i, a) => Math.min(1, ((v + (a[i - 1] ?? v) + (a[i + 1] ?? v)) / 3) / ref)).map((v) => +(v < 0.12 ? 0 : Math.sqrt(v)).toFixed(3));
      lines.push({ shot: si, id: ch.id, at: say.at ?? 0, file: wav, duration: +(env.length / RATE).toFixed(3), rate: RATE, env, volume: say.volume ?? 0.9, text: say.text });
      console.log(`${ch.id} (shot ${si + 1}): "${say.text}" ${voice} ${(env.length / RATE).toFixed(2)} s`);
    }
  }
}
await writeFile(p('voices.json'), JSON.stringify(lines));

// sound: the clips become sfx cues on the same word / time as the mouths
const cuesFile = p('cues.json');
const cues = (await access(cuesFile).then(() => true, () => false)) ? JSON.parse(await readFile(cuesFile, 'utf8')) : { sfx: [] };
const timings = JSON.parse(await readFile(p('timings.json'), 'utf8'));
cues.sfx = (cues.sfx ?? []).filter((c) => !c.voice).concat(lines.map((l) => {
  const line = T.shots[l.shot].line ?? l.shot;
  return typeof l.at === 'object'
    ? { word: l.at.word, shot: line + 1, ...(l.at.nth ? { nth: l.at.nth } : {}), ...(l.at.offset ? { offset: l.at.offset } : {}), sound: l.file, volume: l.volume, voice: true }
    : { at: +(timings.shots[line].from + l.at).toFixed(3), sound: l.file, volume: l.volume, voice: true };
}));
await writeFile(cuesFile, JSON.stringify(cues, null, 2));
console.log(`${lines.length} lines -> voices.json, cues.json (run mix_audio.mjs next)`);
