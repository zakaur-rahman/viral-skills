// One command from a stage project to a finished, checked video.
// Usage: node make_short.mjs <project-dir> [--stills] [--fps=30] [--size=1080x1920] [--workers=3] [--out=name.mp4]
// Steps (each skipped when its output is newer than its inputs):
//   0. a bare folder gets index.html (templates/stage.html) and lib/ copied in
//   1. narration.txt -> narration.wav + timings.json (voice from timeline.json "voice": { name, rate, gap, maxPause, talk })
//   2. characters' say lines -> voices/ + voices.json + cues.json   (voices.mjs)
//   3. check the timeline (check_timeline.mjs): stops on errors
//   4. mix: cues.json duration = narration + endHold, then mix_audio.mjs
//   5. review/stills.png: three stills per shot          (--stills stops here, for iterating)
//   6. render the video with the mix
//   7. QA: frame count, loudness, review/contact.png (1 frame per second)
import { spawnSync } from 'node:child_process';
import { readFile, writeFile, stat, mkdir, cp } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const args = process.argv.slice(2), flag = (n, d) => args.find((a) => a.startsWith(`--${n}=`))?.slice(n.length + 3) ?? d;
const dir = path.resolve(args.find((a) => !a.startsWith('--')) ?? '.'), p = (f) => path.join(dir, f);
const mtime = (f) => stat(p(f)).then((s) => s.mtimeMs, () => 0);
const step = (name, cmd, a, opts = {}) => {
  console.log(`\n== ${name}`);
  const r = spawnSync(cmd, a, { cwd: dir, stdio: 'inherit', ...opts });
  if (r.status !== 0) { console.error(`\n${name} failed (exit ${r.status}). Fix it and run again: finished steps are skipped.`); process.exit(r.status ?? 1); }
};
const T = JSON.parse(await readFile(p('timeline.json'), 'utf8'));
const V = { name: 'en-US-AndrewNeural', rate: '+5%', gap: 0, maxPause: 0.12, talk: 98, ...(T.voice ?? {}) };
const [W, H] = flag('size', '1080x1920').split('x').map(Number), fps = Number(flag('fps', T.fps ?? 30));
const out = flag('out', `${path.basename(dir)}.mp4`);

// 0. a bare project (a story folder with narration.txt + timeline.json) gets the stage page and its libraries
if (!(await mtime('index.html'))) await cp(path.join(here, '../templates/stage.html'), p('index.html'));
if (!(await mtime('lib'))) await cp(path.join(here, '../templates/lib'), p('lib'), { recursive: true });

// 1. narration
if ((await mtime('narration.txt')) > (await mtime('timings.json')))
  step('narration', 'node', [path.join(here, 'narrate.mjs'), 'narration.txt', '.', V.name, V.rate, String(V.gap), `--max-pause=${V.maxPause}`, `--talk=${V.talk}`]);
else console.log('== narration: up to date');
const timings = JSON.parse(await readFile(p('timings.json'), 'utf8'));
const length = +(timings.total + (T.endHold ?? 1)).toFixed(2);

// 2. character voices
const hasSay = (T.shots ?? []).some((s) => (s.characters ?? []).some((c) => (c.say ?? []).length));
if (hasSay && (await mtime('timeline.json')) > (await mtime('voices.json'))) step('character voices', 'node', [path.join(here, 'voices.mjs'), '.']);

// 3. check
step('check timeline', 'node', [path.join(here, 'check_timeline.mjs'), '.']);

// 4. mix
const cues = JSON.parse(await readFile(p('cues.json'), 'utf8').catch(() => '{"sfx":[]}'));
if (cues.duration !== length) { cues.duration = length; await writeFile(p('cues.json'), JSON.stringify(cues, null, 2)); }
step('mix', 'node', [path.join(here, 'mix_audio.mjs'), '.']);

// 5. stills review: start, middle, end of every shot
await mkdir(p('review'), { recursive: true });
// each shot's span: its narration line, cut short where a later shot splits the line ("cut": { word } or seconds)
const nw = (w) => String(w).toLowerCase().replace(/[^\p{L}\p{N}']/gu, '');
const cutAt = (s, l) => { if (s.cut === undefined || !l) return null; if (typeof s.cut === 'number') return l.from + s.cut;
  const hits = (l.words ?? []).filter((w) => [w.w, ...String(w.w).split(/\s+/)].some((p) => nw(p).startsWith(nw(s.cut.word)))); return (hits[(s.cut.nth ?? 1) - 1]?.from ?? l.from) + (s.cut.offset ?? 0); };
const spans = (T.shots ?? []).map((s, i) => { const l = timings.shots[s.line ?? i]; return l ? [cutAt(s, l) ?? l.from, l.to] : null; });
spans.forEach((sp, i) => { const nx = T.shots[i + 1]; if (sp && nx?.cut !== undefined && spans[i + 1] && (nx.line ?? i + 1) === (T.shots[i].line ?? i)) sp[1] = spans[i + 1][0]; });
const frames = spans.flatMap((sp) => (sp ? [0.2, 0.55, 0.9].map((k) => (sp[0] + (sp[1] - sp[0]) * k).toFixed(2)) : []));
step('stills', 'node', [path.join(here, 'render_video.mjs'), 'index.html', 'review/stills', `--frames=${frames.join(',')}`, '--size=360x640']);
spawnSync('ffmpeg', ['-loglevel', 'error', '-y', '-i', p('review/stills/sheet.png'), p('review/stills.png')]);
console.log(`Review the stills: ${p('review/stills.png')} (three per shot, in order)`);
if (args.includes('--stills')) process.exit(0);

// 6. render
step('render', 'node', [path.join(here, 'render_video.mjs'), 'index.html', out, String(length), String(fps), String(W), String(H), '--audio=mix.wav', `--workers=${flag('workers', 3)}`]);

// 7. QA
const probe = spawnSync('ffprobe', ['-v', 'error', '-count_frames', '-select_streams', 'v:0', '-show_entries', 'stream=nb_read_frames', '-of', 'default=nw=1:nk=1', p(out)], { encoding: 'utf8' });
// the integrated value is the last "I:" in ebur128's output (earlier ones are running values)
const lufs = [...spawnSync('ffmpeg', ['-i', p(out), '-af', 'ebur128', '-f', 'null', '-'], { encoding: 'utf8' }).stderr.matchAll(/I:\s+(-?[\d.]+) LUFS/g)].at(-1)?.[1];
spawnSync('ffmpeg', ['-loglevel', 'error', '-y', '-i', p(out), '-vf', 'fps=1,scale=140:-1,tile=8x7', '-frames:v', '1', p('review/contact.png')]);
const expected = Math.ceil(length * fps), got = Number(probe.stdout.trim());
console.log(`\n== done: ${p(out)}\n   ${got} frames (expected ${expected})${got === expected ? '' : '  <- MISMATCH'}, loudness ${lufs} LUFS${Math.abs(Number(lufs) + 14) > 1.5 ? '  <- check' : ''}\n   review: ${p('review/contact.png')} (1 per second), ${p('review/stills.png')}`);
