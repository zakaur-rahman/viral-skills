// Free voiceover with exact shot timing: one narration line per shot -> narration.wav + timings.json.
// Usage: node narrate.mjs <lines.txt> <out-dir> [voice=en-US-GuyNeural] [rate=+0%] [gap-seconds=0.3]
// lines.txt: one shot's narration per line; an empty line = a silent shot (length taken from gap * 4).
// Needs edge-tts (pip install edge-tts) and an internet connection (Microsoft's online voices).
import { spawnSync } from 'node:child_process';
import { readFile, writeFile, mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';

const [linesFile, outDir, voice = 'en-US-GuyNeural', rate = '+0%', gapArg = '0.3'] = process.argv.slice(2);
if (!linesFile || !outDir) {
  console.error('Usage: node narrate.mjs <lines.txt> <out-dir> [voice] [rate] [gap-seconds]');
  process.exit(1);
}
const gap = Number(gapArg);
const lines = (await readFile(linesFile, 'utf8')).replace(/\r/g, '').replace(/\n+$/, '').split('\n');

const run = (cmd, args) => spawnSync(cmd, args, { encoding: 'utf8' });
// edge-tts may be on PATH, or only reachable through the Python that installed it.
const tts = [['edge-tts', []], ['python', ['-m', 'edge_tts']], ['python3', ['-m', 'edge_tts']], ['py', ['-m', 'edge_tts']]]
  .find(([cmd, pre]) => run(cmd, [...pre, '--version']).status === 0);
if (!tts) {
  console.error('edge-tts not found. Install it with: pip install edge-tts');
  process.exit(1);
}
const duration = (file) => Number(run('ffprobe', ['-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', file]).stdout);

const tmp = await mkdtemp(path.join(tmpdir(), 'vss-tts-'));
const clips = [];
for (const [i, text] of lines.entries()) {
  const clip = path.join(tmp, `c${i}.wav`);
  const silent = !text.trim();
  if (silent) {
    run('ffmpeg', ['-loglevel', 'error', '-y', '-f', 'lavfi', '-i', 'anullsrc=r=24000:cl=mono', '-t', String(gap * 4), clip]);
  } else {
    const mp3 = path.join(tmp, `c${i}.mp3`);
    const r = run(tts[0], [...tts[1], '--voice', voice, `--rate=${rate}`, '--text', text, '--write-media', mp3]);
    if (r.status !== 0) {
      console.error(`edge-tts failed on line ${i + 1}:\n${r.stderr}`);
      process.exit(1);
    }
    // Pad each line with the gap so the next shot starts after a breath. WAV keeps durations exact.
    run('ffmpeg', ['-loglevel', 'error', '-y', '-i', mp3, '-af', `apad=pad_dur=${gap}`, '-ar', '24000', '-ac', '1', clip]);
  }
  clips.push({ clip, text: text.trim(), silent });
}

let t = 0;
const shots = clips.map(({ clip, text }) => {
  const d = duration(clip);
  const shot = { from: +t.toFixed(3), to: +(t + d).toFixed(3), text };
  t += d;
  return shot;
});

const wav = path.resolve(outDir, 'narration.wav');
const inputs = clips.flatMap(({ clip }) => ['-i', clip]);
const filter = clips.map((_, i) => `[${i}:a]`).join('') + `concat=n=${clips.length}:v=0:a=1`;
const cat = run('ffmpeg', ['-loglevel', 'error', '-y', ...inputs, '-filter_complex', filter, wav]);
await rm(tmp, { recursive: true, force: true });
if (cat.status !== 0) {
  console.error(cat.stderr);
  process.exit(1);
}

const total = duration(wav);
// Self-check: shot timings must add up to the real audio length, or captions drift out of sync.
if (Math.abs(total - t) > 0.1) {
  console.error(`Timing mismatch: shots sum to ${t.toFixed(2)} s but narration.wav is ${total.toFixed(2)} s`);
  process.exit(1);
}
await writeFile(path.resolve(outDir, 'timings.json'), JSON.stringify({ total: +total.toFixed(3), shots }, null, 2));
console.log(`narration.wav ${total.toFixed(2)} s, ${shots.length} shots -> ${path.resolve(outDir, 'timings.json')}`);
