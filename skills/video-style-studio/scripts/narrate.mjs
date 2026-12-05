// Free voiceover with exact shot and word timing: one narration line per shot -> narration.wav + timings.json
// (each shot has from/to/text and words: [{ w, from, to }] for word-by-word captions).
// Usage: node narrate.mjs <lines.txt> <out-dir> [voice=en-US-GuyNeural] [rate=+0%] [gap-seconds=0.3] [--max-pause=0.3]
// --max-pause: longest pause allowed between words inside a line (the voice pauses ~0.6 s after each full stop);
//   0.12-0.18 for continuous, fast narration (Shorts explainers).
// lines.txt: one shot's narration per line; an empty line = a silent shot (length taken from gap * 4).
// Needs edge-tts (pip install edge-tts) and an internet connection (Microsoft's online voices).
import { spawnSync } from 'node:child_process';
import { readFile, writeFile, mkdtemp, mkdir, access, rm } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { tmpdir } from 'node:os';
import path from 'node:path';

const cli = process.argv.slice(2);
const maxPause = Number(cli.find((a) => a.startsWith('--max-pause='))?.slice(12) ?? 0.3);
const [linesFile, outDir, voice = 'en-US-GuyNeural', rate = '+0%', gapArg = '0.3'] = cli.filter((a) => !a.startsWith('--'));
if (!linesFile || !outDir) {
  console.error('Usage: node narrate.mjs <lines.txt> <out-dir> [voice] [rate] [gap-seconds]');
  process.exit(1);
}
const gap = Number(gapArg);
const lines = (await readFile(linesFile, 'utf8')).replace(/\r/g, '').replace(/\n+$/, '').split('\n');

const run = (cmd, args) => spawnSync(cmd, args, { encoding: 'utf8' });
// The edge-tts CLI only reports sentence timing; its Python API also reports every word.
const python = ['python', 'python3', 'py'].find((cmd) => run(cmd, ['-c', 'import edge_tts']).status === 0);
if (!python) {
  console.error('edge-tts not found. Install it with: pip install edge-tts');
  process.exit(1);
}
const SPEAK = `
import asyncio, json, sys, edge_tts
text, voice, rate, out = sys.argv[1:5]
async def main():
    words = []
    with open(out, 'wb') as f:
        async for c in edge_tts.Communicate(text, voice, rate=rate, boundary='WordBoundary').stream():
            if c['type'] == 'audio': f.write(c['data'])
            elif c['type'] == 'WordBoundary': words.append([c['text'], c['offset'] / 1e7, (c['offset'] + c['duration']) / 1e7])
    print(json.dumps(words))
asyncio.run(main())
`;
const duration = (file) => Number(run('ffprobe', ['-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', file]).stdout);

const tmp = await mkdtemp(path.join(tmpdir(), 'vss-tts-'));
const cacheDir = path.resolve(outDir, '.tts-cache');
await mkdir(cacheDir, { recursive: true });
const sleep = (ms) => Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, ms);
const clips = [];
for (const [i, text] of lines.entries()) {
  const clip = path.join(tmp, `c${i}.wav`);
  const silent = !text.trim();
  let words = [];
  if (silent) {
    run('ffmpeg', ['-loglevel', 'error', '-y', '-f', 'lavfi', '-i', 'anullsrc=r=24000:cl=mono', '-t', String(gap * 4), clip]);
  } else {
    // Each spoken line is cached by voice + rate + text, so a rerun (after a network error, or after
    // editing one line) only fetches what changed.
    const key = createHash('sha1').update(`${voice}|${rate}|${text.trim()}`).digest('hex').slice(0, 16);
    const mp3 = path.join(cacheDir, `${key}.mp3`), wordsFile = path.join(cacheDir, `${key}.json`);
    if (await access(wordsFile).then(() => true, () => false)) {
      words = JSON.parse(await readFile(wordsFile, 'utf8'));
    } else {
      // The online voice service occasionally times out or drops; retry with growing pauses.
      let r;
      for (let attempt = 1; attempt <= 5; attempt++) {
        r = run(python, ['-c', SPEAK, text, voice, rate, mp3]);
        if (r.status === 0) break;
        if (attempt < 5) { console.error(`edge-tts failed on line ${i + 1}, retrying (${attempt}/5)...`); sleep(2000 * attempt); }
      }
      if (r.status !== 0) {
        console.error(`edge-tts failed on line ${i + 1}. Lines before it are cached, so just rerun.\n${r.stderr.trim().split('\n').slice(-2).join('\n')}`);
        process.exit(1);
      }
      words = JSON.parse(r.stdout.trim().split(/\r?\n/).at(-1));
      await writeFile(wordsFile, JSON.stringify(words));
    }
    // edge-tts appends up to ~0.8 s of silence; cut each line just after its last word (0.15 s tail so the
    // word isn't clipped). It also pauses ~0.5-0.8 s after every full stop inside a line: shorten any pause
    // between words to maxPause and shift the later word times to match. Then pad with the chosen gap.
    const end = words.length ? words.at(-1)[2] + 0.15 : duration(mp3);
    const keep = []; let from = 0;
    for (let k = 0; k < words.length - 1; k++) {
      const a = words[k][2], b = words[k + 1][1];
      if (b - a > maxPause) { keep.push([from, a + maxPause / 2]); from = b - maxPause / 2; }
    }
    keep.push([from, end]);
    const shift = (x) => x - keep.reduce((cut, [s0], k) => (k > 0 && s0 <= x ? cut + (s0 - keep[k - 1][1]) : cut), 0);
    words = words.map(([w, a, b]) => [w, shift(a), shift(b)]);
    const graph = keep.map(([s0, e0], k) => `[0:a]atrim=${s0.toFixed(3)}:${e0.toFixed(3)},asetpts=N/SR/TB[s${k}]`).join(';')
      + `;${keep.map((_, k) => `[s${k}]`).join('')}concat=n=${keep.length}:v=0:a=1,apad=pad_dur=${gap}[out]`;
    run('ffmpeg', ['-loglevel', 'error', '-y', '-i', mp3, '-filter_complex', graph, '-map', '[out]', '-ar', '24000', '-ac', '1', clip]);
  }
  clips.push({ clip, text: text.trim(), silent, words });
}

let t = 0;
const shots = clips.map(({ clip, text, words }) => {
  const d = duration(clip);
  const at = (x) => +(t + x).toFixed(3);
  const shot = { from: at(0), to: at(d), text, words: words.map(([w, a, b]) => ({ w, from: at(a), to: at(b) })) };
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
