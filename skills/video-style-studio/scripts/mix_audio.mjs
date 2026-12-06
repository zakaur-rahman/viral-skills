// Sound design: music bed + timed sound effects + narration -> mix.wav (music ducked under the voice, -14 LUFS,
// or cues.json "lufs": the style's measured loudness, e.g. -12).
// Usage: node mix_audio.mjs <project-dir>
// Reads <project-dir>/cues.json, plus timings.json and narration.wav when present. See SKILL.md "Music & sound effects".
// Built-in sounds are synthesised by FFmpeg (no downloads, no licences); any entry can also be a file path instead.
import { spawnSync } from 'node:child_process';
import { readFile, writeFile, access } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';

const dir = process.argv[2];
if (!dir) {
  console.error('Usage: node mix_audio.mjs <project-dir>');
  process.exit(1);
}
const p = (f) => path.resolve(dir, f);
const exists = (f) => access(f).then(() => true, () => false);
const readJson = async (f) => ((await exists(p(f))) ? JSON.parse(await readFile(p(f), 'utf8')) : null);

const cues = await readJson('cues.json');
if (!cues) {
  console.error(`No cues.json in ${p('.')}`);
  process.exit(1);
}
const timings = await readJson('timings.json');
const narration = (await exists(p('narration.wav'))) ? p('narration.wav') : null;
const total = cues.duration ?? timings?.total;
if (!total) {
  console.error('Set "duration" in cues.json (or run narrate.mjs first so timings.json has the total).');
  process.exit(1);
}

// "shot 3" = start of the 3rd shot in timings.json, so cues follow the narration when it changes.
// { "word": "clogs" } = the moment that word is spoken (optionally "shot": N to search one shot, "nth": 2 for a repeat).
const normWord = (w) => String(w).toLowerCase().replace(/[^\p{L}\p{N}']/gu, '');
function wordAt(cue) {
  const shots = cue.shot ? [timings?.shots[cue.shot - 1]].filter(Boolean) : timings?.shots ?? [];
  const hits = shots.flatMap((s) => s.words ?? []).filter((w) => normWord(w.w) === normWord(cue.word));
  const hit = hits[(cue.nth ?? 1) - 1];
  if (!hit) throw new Error(`Cue word "${cue.word}"${cue.shot ? ` in shot ${cue.shot}` : ''}${cue.nth ? ` (#${cue.nth})` : ''} not found in timings.json words`);
  return hit.from;
}
function when(at, cue) {
  if (cue.word !== undefined) return wordAt(cue);
  if (typeof at === 'number') return at;
  const n = Number(/^shot\s+(\d+)$/i.exec(String(at))?.[1]);
  const shot = timings?.shots[n - 1];
  if (!shot) throw new Error(`Bad cue time "${at}" (use seconds, or "shot N" with 1..${timings?.shots.length ?? 0})`);
  return shot.from;
}

const B = 60 / (cues.bpm ?? 110); // beat length for "pulse"
// aevalsrc expressions; t is time in seconds. Commas are fine inside the single quotes.
const SFX = {
  whoosh: (d = 0.7) => `anoisesrc=d=${d}:c=pink:r=48000:a=0.7:seed=3,highpass=f=500,lowpass=f=6000,afade=t=in:d=${d * 0.6}:curve=exp,afade=t=out:st=${d * 0.6}:d=${d * 0.4}`,
  boom: (d = 2.5) => `aevalsrc=exprs='0.9*sin(2*PI*(38+40*exp(-6*t))*t)*exp(-1.6*t)':d=${d}:s=48000,lowpass=f=220`,
  impact: (d = 1.2) => `aevalsrc=exprs='0.8*sin(2*PI*55*t)*exp(-5*t)+0.5*(random(1)*2-1)*exp(-25*t)':d=${d}:s=48000,lowpass=f=3000`,
  riser: (d = 2) => `aevalsrc=exprs='0.35*sin(2*PI*(150*t+250*t*t/${d}))*pow(t/${d},2)+0.25*(random(2)*2-1)*pow(t/${d},3)':d=${d}:s=48000,highpass=f=80`,
  pop: (d = 0.15) => `aevalsrc=exprs='0.8*sin(2*PI*(1200*t-3000*t*t))*exp(-35*t)':d=${d}:s=48000`,
  click: (d = 0.05) => `aevalsrc=exprs='0.7*(random(4)*2-1)*exp(-300*t)':d=${d}:s=48000,highpass=f=2000`,
  ding: (d = 1.5) => `aevalsrc=exprs='0.5*sin(2*PI*1318.5*t)*exp(-3*t)+0.25*sin(2*PI*1975.5*t)*exp(-4*t)':d=${d}:s=48000`,
};
const fade = (d) => `afade=t=in:d=2,afade=t=out:st=${Math.max(0, d - 2.5)}:d=2.5`;
const BEDS = {
  // documentary: slow-breathing low chord with a little echo for space
  drone: (d) => `aevalsrc=exprs='0.18*(sin(2*PI*55*t)+0.7*sin(2*PI*82.41*t)+0.5*sin(2*PI*110.3*t)+0.3*sin(2*PI*164.8*t))*(0.75+0.25*sin(2*PI*0.08*t))':d=${d}:s=48000,lowpass=f=900,aecho=0.8:0.7:120|240:0.35|0.25,${fade(d)}`,
  // suspense: dark beating drone + heartbeat
  tension: (d) => `aevalsrc=exprs='0.15*(sin(2*PI*49*t)+0.6*sin(2*PI*51.9*t))+0.6*sin(2*PI*48*mod(t,1.2))*exp(-14*mod(t,1.2))+0.4*sin(2*PI*44*mod(t+0.95,1.2))*exp(-14*mod(t+0.95,1.2))':d=${d}:s=48000,lowpass=f=600,${fade(d)}`,
  // upbeat: kick on the beat, hat and bass on the off-beat, at cues.bpm
  pulse: (d) => `aevalsrc=exprs='0.7*sin(2*PI*55*mod(t,${B})*(1+2*exp(-35*mod(t,${B}))))*exp(-10*mod(t,${B}))+0.12*(random(5)*2-1)*exp(-80*mod(t+${B / 2},${B}))+0.25*sin(2*PI*55*t)*exp(-5*mod(t+${B / 2},${B}))':d=${d}:s=48000,${fade(d)}`,
};

// suspense: a cinematic minor progression (strings with tremolo, low swells, a dissonant rub), synthesised sample by
// sample because chord changes need smooth crossfades that an FFmpeg expression can't do. Audio classifiers hear
// it as "tense suspense music"; the FFmpeg beds above read as tones or heartbeats.
function suspenseWav(d) {
  const sr = 48000, n = Math.ceil(d * sr), beat = 60 / (cues.bpm ?? 100), span = beat * 12;
  const hz = (m) => 440 * 2 ** ((m - 69) / 12); // MIDI note -> Hz
  const chords = [[50, 53, 57, 38], [46, 50, 53, 34], [43, 46, 50, 31], [45, 49, 52, 33]]; // Dm Bb Gm A (+ bass)
  const L = new Float32Array(n), R = new Float32Array(n);
  let lpL = 0, lpR = 0;
  for (let i = 0; i < n; i++) {
    const t = i / sr, c = Math.floor(t / span), u = t - c * span;
    let l = 0, r = 0;
    // current chord fading in, previous one ringing out under it
    for (const [k, gain] of [[c, Math.min(1, u / 0.9)], [c - 1, Math.max(0, 1 - u / 1.4)]]) {
      if (k < 0 || gain <= 0) continue;
      for (const [v, m] of chords[k % 4].entries()) {
        const trem = v < 3 ? 0.75 + 0.25 * Math.sin(2 * Math.PI * 7 * t + v) : 1;
        for (const det of [-0.12, 0.12]) { // two detuned saws per note, one per side
          let s = 0;
          const f = hz(m + det);
          for (let h = 1; h <= 6; h++) s += Math.sin(2 * Math.PI * f * h * t) / h;
          s *= gain * trem * (v < 3 ? 0.05 : 0.07);
          if (det < 0) l += s; else r += s;
        }
      }
    }
    // a low swell at each chord change (a steady beat pulse reads as dance music), plus a quiet minor-second rub
    // above the bass that keeps it uneasy
    const root = hz(chords[c % 4][3] + 12);
    const pluck = 0.12 * Math.sin(2 * Math.PI * root * t) * Math.exp(-1.5 * u) * Math.min(1, u / 0.3)
      + 0.03 * Math.sin(2 * Math.PI * hz(chords[c % 4][3] + 25) * t) * (0.6 + 0.4 * Math.sin(2 * Math.PI * 0.15 * t));
    lpL += 0.22 * (l - lpL); lpR += 0.22 * (r - lpR); // one-pole low-pass: soft, dark strings
    L[i] = lpL + pluck; R[i] = lpR + pluck;
  }
  const buf = Buffer.alloc(44 + n * 4);
  buf.write('RIFF', 0); buf.writeUInt32LE(36 + n * 4, 4); buf.write('WAVEfmt ', 8);
  buf.writeUInt32LE(16, 16); buf.writeUInt16LE(1, 20); buf.writeUInt16LE(2, 22); buf.writeUInt32LE(sr, 24);
  buf.writeUInt32LE(sr * 4, 28); buf.writeUInt16LE(4, 32); buf.writeUInt16LE(16, 34); buf.write('data', 36); buf.writeUInt32LE(n * 4, 40);
  const peak = Math.max(1e-9, ...[L, R].map((ch) => ch.reduce((a, x) => Math.max(a, Math.abs(x)), 0)));
  for (let i = 0; i < n; i++) {
    buf.writeInt16LE(Math.round((L[i] / peak) * 0.8 * 32767), 44 + i * 4);
    buf.writeInt16LE(Math.round((R[i] / peak) * 0.8 * 32767), 46 + i * 4);
  }
  return buf;
}
if (cues.music === 'suspense') {
  const file = path.join(tmpdir(), `vss-suspense-${process.pid}.wav`);
  await writeFile(file, suspenseWav(total));
  cues.music = file;
}

const args = ['-loglevel', 'error', '-y'];
const parts = []; // filter chains, one per input, each ending in a label
const mixLabels = [];
let n = 0;
const input = (spec, loop) => {
  if (spec.lavfi) args.push('-f', 'lavfi', '-i', spec.lavfi);
  else args.push(...(loop ? ['-stream_loop', '-1'] : []), '-i', spec.file);
  return n++;
};
const norm = 'aresample=48000,aformat=sample_fmts=fltp:channel_layouts=stereo';
const source = async (name, d, table) => {
  if (table[name]) return { lavfi: table[name](d) };
  const file = p(name);
  if (!(await exists(file))) throw new Error(`Unknown sound "${name}": not built-in (${Object.keys(table).join(', ')}) and no file ${file}`);
  return { file };
};

if (narration) {
  const i = input({ file: narration });
  parts.push(`[${i}:a]${norm},asplit=2[voice][key]`);
  mixLabels.push('[voice]');
}
if (cues.music) {
  const isFile = !BEDS[cues.music];
  const i = input(await source(cues.music, total, BEDS), isFile);
  let chain = `[${i}:a]${norm},atrim=0:${total},volume=${cues.musicVolume ?? 0.3}`;
  if (isFile) chain += `,${fade(total)}`;
  if (narration) {
    parts.push(`${chain}[bed]`);
    // Ducking: the voice squeezes the music down while it speaks.
    parts.push('[bed][key]sidechaincompress=threshold=0.02:ratio=10:attack=15:release=350[music]');
  } else parts.push(`${chain}[music]`);
  mixLabels.push('[music]');
} else if (narration) {
  parts.push('[key]anullsink');
}
for (const [k, cue] of (cues.sfx ?? []).entries()) {
  const d = cue.duration;
  const sound = SFX[cue.sound] ? SFX[cue.sound](...(d ? [d] : [])) : null;
  const len = d ?? (cue.sound === 'riser' ? 2 : 0);
  // A riser ends at its cue (it builds into the moment); every other sound starts there.
  const start = when(cue.at, cue) + (cue.offset ?? 0) - (cue.sound === 'riser' ? len : 0);
  const i = input(sound ? { lavfi: sound } : await source(cue.sound, d, SFX));
  const ms = Math.max(0, Math.round(start * 1000));
  parts.push(`[${i}:a]${norm},volume=${cue.volume ?? 0.8},adelay=${ms}|${ms}[s${k}]`);
  mixLabels.push(`[s${k}]`);
}
if (!mixLabels.length) {
  console.error('Nothing to mix: no narration.wav, no music and no sfx.');
  process.exit(1);
}
parts.push(`${mixLabels.join('')}amix=inputs=${mixLabels.length}:normalize=0:duration=longest,apad=whole_dur=${total},atrim=0:${total},loudnorm=I=${cues.lufs ?? -14}:TP=-1.5:LRA=11,aresample=48000[out]`);

const out = p('mix.wav');
const r = spawnSync('ffmpeg', [...args, '-filter_complex', parts.join(';'), '-map', '[out]', '-ac', '2', out], { encoding: 'utf8' });
if (r.status !== 0) {
  console.error(r.stderr);
  process.exit(1);
}

// Self-check: right length, and no clipping.
const dur = Number(spawnSync('ffprobe', ['-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', out], { encoding: 'utf8' }).stdout);
const peak = Number(/max_volume: (-?[\d.]+) dB/.exec(spawnSync('ffmpeg', ['-i', out, '-af', 'volumedetect', '-f', 'null', '-'], { encoding: 'utf8' }).stderr)?.[1]);
if (Math.abs(dur - total) > 0.1) {
  console.error(`mix.wav is ${dur.toFixed(2)} s, expected ${total} s`);
  process.exit(1);
}
if (!(peak < 0)) {
  console.error(`mix.wav clips (peak ${peak} dB). Lower musicVolume or sfx volumes.`);
  process.exit(1);
}
console.log(`mix.wav ${dur.toFixed(2)} s, peak ${peak} dB, ${mixLabels.length} layers -> render with --audio=${out}`);
