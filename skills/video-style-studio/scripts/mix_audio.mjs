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
  const hits = shots.flatMap((s) => s.words ?? []).filter((w) => [w.w, ...String(w.w).split(/\s+/)].some((p) => normWord(p) === normWord(cue.word))); // TTS can time "In 1932" as one word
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
  // comedy and story beats
  scratch: (d = 0.6) => `aevalsrc=exprs='0.5*(sin(2*PI*(300*t-120*cos(2*PI*5*t)/PI))+0.4*(random(3)*2-1))*(1-t/${d})':d=${d}:s=48000,bandpass=f=1400:w=1800`,
  buzzer: (d = 0.7) => `aevalsrc=exprs='0.45*(gt(sin(2*PI*110*t),0)*2-1)*(1-pow(t/${d},4))':d=${d}:s=48000,lowpass=f=1800`,
  gunshot: (d = 0.9) => `aevalsrc=exprs='0.9*(random(6)*2-1)*exp(-45*t)+0.7*sin(2*PI*(70+60*exp(-20*t))*t)*exp(-7*t)':d=${d}:s=48000,aecho=0.6:0.5:90:0.3`,
  sting: (d = 1.8) => `aevalsrc=exprs='(sin(2*PI*220*t)+sin(2*PI*233.1*t)+0.8*sin(2*PI*329.6*t)+0.8*sin(2*PI*349.2*t)+0.3*sin(2*PI*466.2*t))*0.16*min(1,t/0.02)*exp(-1.4*t)*(0.8+0.2*sin(2*PI*9*t))':d=${d}:s=48000,aecho=0.7:0.6:60|120:0.3|0.2`,
  slide: (d = 1.0) => `aevalsrc=exprs='0.4*sin(2*PI*(500*t+1100*t*t/${d}-700*pow(t,3)/(${d}*${d})))*min(1,t/0.03)*(1-t/${d})':d=${d}:s=48000`,
  splat: (d = 0.5) => `aevalsrc=exprs='0.8*(random(8)*2-1)*exp(-14*t)+0.5*sin(2*PI*(90-40*t)*t)*exp(-10*t)':d=${d}:s=48000,lowpass=f=900`,
  crickets: (d = 4) => `aevalsrc=exprs='0.25*sin(2*PI*4600*t)*lt(mod(t,0.07),0.035)*lt(mod(t,0.9),0.3)+0.15*sin(2*PI*5100*t)*lt(mod(t+0.03,0.06),0.03)*lt(mod(t+0.45,1.1),0.25)':d=${d}:s=48000`,
  boing: (d = 0.8) => `aevalsrc=exprs='0.5*sin(2*PI*(180*t+60*sin(2*PI*14*t)*exp(-3*t)/(2*PI*14)*14))*exp(-3.5*t)':d=${d}:s=48000`,
  hooves: (d = 2.5) => `aevalsrc=exprs='(random(9)*2-1)*(exp(-90*mod(t,0.34))+0.8*exp(-90*mod(t-0.11,0.34)))*0.7':d=${d}:s=48000,bandpass=f=700:w=900`,
  choir: (d = 2.2) => `aevalsrc=exprs='0.16*(sin(2*PI*523.3*t+0.4*sin(2*PI*5*t))+sin(2*PI*659.3*t+0.4*sin(2*PI*5.3*t))+sin(2*PI*784*t+0.4*sin(2*PI*4.7*t))+0.5*sin(2*PI*1046.5*t))*min(1,t/0.25)*min(1,(${d}-t)/0.6)':d=${d}:s=48000,lowpass=f=3500,aecho=0.8:0.7:80|160:0.4|0.3`,
  gasp: (d = 0.6) => `anoisesrc=d=${d}:c=pink:r=48000:a=0.6:seed=11,bandpass=f=1500:w=1200,afade=t=in:d=0.08,afade=t=out:st=0.15:d=${d - 0.15}`,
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

// Beds synthesised sample by sample (FFmpeg expressions can't do chord changes or note patterns). Each returns [L, R].
const hz = (m) => 440 * 2 ** ((m - 69) / 12); // MIDI note -> Hz
function addNote(L, R, at, dur, midi, amp, { decay = 6, harmonics = 4, pan = 0, attack = 0.005 } = {}) {
  const sr = 48000, i0 = Math.floor(at * sr), len = Math.floor(dur * sr), f = hz(midi);
  for (let i = 0; i < len && i0 + i < L.length; i++) {
    const t = i / sr; let v = 0;
    for (let h = 1; h <= harmonics; h++) v += Math.sin(2 * Math.PI * f * h * t) / h;
    v *= amp * Math.min(1, t / attack) * Math.exp(-decay * t) * Math.min(1, (len - i) / 240);
    L[i0 + i] += v * (1 - pan) / 2; R[i0 + i] += v * (1 + pan) / 2;
  }
}
const JS_BEDS = {
  // suspense: a cinematic minor progression (sustained strings, low swells, a dissonant rub). Audio classifiers hear it
  // as "tense suspense music"; a fast tremolo or a steady pulse makes them hear dance music instead.
  suspense(d) {
    const sr = 48000, n = Math.ceil(d * sr), beat = 60 / (cues.bpm ?? 100), span = beat * 12;
    const chords = [[50, 53, 57, 38], [46, 50, 53, 34], [43, 46, 50, 31], [45, 49, 52, 33]]; // Dm Bb Gm A (+ bass)
    const L = new Float32Array(n), R = new Float32Array(n);
    let lpL = 0, lpR = 0;
    for (let i = 0; i < n; i++) {
      const t = i / sr, c = Math.floor(t / span), u = t - c * span;
      let l = 0, r = 0;
      for (const [k, gain] of [[c, Math.min(1, u / 0.9)], [c - 1, Math.max(0, 1 - u / 1.4)]]) {
        if (k < 0 || gain <= 0) continue;
        for (const [v, m] of chords[k % 4].entries()) {
          const swell = v < 3 ? 0.85 + 0.15 * Math.sin(2 * Math.PI * 0.3 * t + v) : 1; // slow bowing swell
          for (const det of [-0.12, 0.12]) {
            let s = 0; const f = hz(m + det);
            for (let h = 1; h <= 6; h++) s += Math.sin(2 * Math.PI * f * h * t) / h;
            s *= gain * swell * (v < 3 ? 0.05 : 0.07);
            if (det < 0) l += s; else r += s;
          }
        }
      }
      const root = hz(chords[c % 4][3] + 12);
      const low = 0.12 * Math.sin(2 * Math.PI * root * t) * Math.exp(-1.5 * u) * Math.min(1, u / 0.3)
        + 0.03 * Math.sin(2 * Math.PI * hz(chords[c % 4][3] + 25) * t) * (0.6 + 0.4 * Math.sin(2 * Math.PI * 0.15 * t));
      lpL += 0.22 * (l - lpL); lpR += 0.22 * (r - lpR);
      L[i] = lpL + low; R[i] = lpR + low;
    }
    return [L, R];
  },
  // pizzicato: sneaky comedy plucks, an "oom-pah" bass on the beat and a tiptoeing arpeggio on the off-beats.
  pizzicato(d) {
    const n = Math.ceil(d * 48000), L = new Float32Array(n), R = new Float32Array(n), beat = 60 / (cues.bpm ?? 116);
    const bars = [[38, 45, [62, 65, 69, 65]], [38, 45, [62, 65, 70, 69]], [43, 50, [67, 70, 74, 70]], [45, 52, [69, 73, 76, 73]]]; // Dm Dm Gm A
    for (let b = 0; b * 4 * beat < d; b++) {
      const [root, fifth, arp] = bars[b % 4];
      for (let k = 0; k < 4; k++) {
        const t0 = (b * 4 + k) * beat;
        addNote(L, R, t0, 0.3, k % 2 ? fifth : root, 0.5, { decay: 14, harmonics: 3, pan: -0.2 });
        addNote(L, R, t0 + beat / 2, 0.22, arp[k], 0.32, { decay: 18, harmonics: 5, pan: 0.3 });
      }
    }
    return [L, R];
  },
  // chase: fast minor string ostinato in sixteenths, low hits on the beat and a stab every two bars.
  chase(d) {
    const n = Math.ceil(d * 48000), L = new Float32Array(n), R = new Float32Array(n), beat = 60 / (cues.bpm ?? 160);
    const bars = [57, 53, 55, 52]; // A F G E roots (minor feel)
    for (let b = 0; b * 4 * beat < d; b++) {
      const root = bars[b % 4], pattern = [0, 12, 7, 12, 0, 12, 3, 12];
      for (let k = 0; k < 16; k++) addNote(L, R, (b * 4) * beat + k * beat / 4, beat / 4, root + pattern[k % 8], 0.16, { decay: 10, harmonics: 6, pan: k % 2 ? 0.4 : -0.4 });
      for (let k = 0; k < 4; k++) addNote(L, R, (b * 4 + k) * beat, 0.35, root - 24, 0.6, { decay: 9, harmonics: 2 });
      if (b % 2 === 0) for (const iv of [0, 3, 7]) addNote(L, R, b * 4 * beat, 0.5, root + iv - 12, 0.18, { decay: 4, harmonics: 7 });
    }
    return [L, R];
  },
};
function wav([L, R]) {
  const n = L.length, buf = Buffer.alloc(44 + n * 4);
  buf.write('RIFF', 0); buf.writeUInt32LE(36 + n * 4, 4); buf.write('WAVEfmt ', 8);
  buf.writeUInt32LE(16, 16); buf.writeUInt16LE(1, 20); buf.writeUInt16LE(2, 22); buf.writeUInt32LE(48000, 24);
  buf.writeUInt32LE(48000 * 4, 28); buf.writeUInt16LE(4, 32); buf.writeUInt16LE(16, 34); buf.write('data', 36); buf.writeUInt32LE(n * 4, 40);
  const peak = Math.max(1e-9, ...[L, R].map((ch) => ch.reduce((a, x) => Math.max(a, Math.abs(x)), 0)));
  for (let i = 0; i < n; i++) { buf.writeInt16LE(Math.round((L[i] / peak) * 0.8 * 32767), 44 + i * 4); buf.writeInt16LE(Math.round((R[i] / peak) * 0.8 * 32767), 46 + i * 4); }
  return buf;
}

// Music sections: "music" is one bed for the whole video, or a list of { music, from, to, volume } sections
// (from/to: seconds, "shot N", or { word, shot, nth }), e.g. comedy plucks, then a chase, then silence.
const bound = (x, fallback) => (x === undefined ? fallback : typeof x === 'object' ? wordAt(x) : when(x, {}));
const sections = (Array.isArray(cues.music) ? cues.music : cues.music ? [{ music: cues.music }] : []).map((s) => {
  const from = bound(s.from, 0), to = bound(s.to, total);
  if (!(to > from)) throw new Error(`Music section "${s.music}" ends before it starts (${from} -> ${to})`);
  return { ...s, from, to, volume: s.volume ?? cues.musicVolume ?? 0.3, whole: !Array.isArray(cues.music) };
});
for (const s of sections) if (JS_BEDS[s.music]) {
  const file = path.join(tmpdir(), `vss-${s.music}-${process.pid}-${s.from.toFixed(2)}.wav`);
  await writeFile(file, wav(JS_BEDS[s.music](s.to - s.from)));
  s.music = file;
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
if (sections.length) {
  const labels = [];
  for (const [j, sec] of sections.entries()) {
    const d = sec.to - sec.from, isFile = !BEDS[sec.music];
    const i = input(await source(sec.music, d, BEDS), isFile);
    // A whole-video bed fades over 2 s; a section starts and stops crisply, like an edit.
    const fades = sec.whole ? fade(d) : `afade=t=in:d=0.08,afade=t=out:st=${Math.max(0, d - 0.12)}:d=0.12`;
    const ms = Math.round(sec.from * 1000);
    parts.push(`[${i}:a]${norm},atrim=0:${d},volume=${sec.volume},${fades},adelay=${ms}|${ms}[m${j}]`);
    labels.push(`[m${j}]`);
  }
  parts.push(labels.length > 1 ? `${labels.join('')}amix=inputs=${labels.length}:normalize=0:duration=longest[bed0]` : `${labels[0]}anull[bed0]`);
  if (narration) {
    // Ducking: the voice squeezes the music down while it speaks.
    parts.push('[bed0][key]sidechaincompress=threshold=0.02:ratio=10:attack=15:release=350[music]');
  } else parts.push('[bed0]anull[music]');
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
