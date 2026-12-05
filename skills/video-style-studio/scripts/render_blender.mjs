// Photoreal path: render a Blender scene script (see scripts/blender/vss.py) to MP4, or to stills.
// Usage:
//   node render_blender.mjs <scene.py> <out.mp4> [--fps=30] [--size=1080x1920] [--engine=EEVEE|CYCLES] [--samples=64]
//                           [--audio=mix.wav] [--captions=word|phrase|file.ass] [--view=Standard] [--exposure=-0.5] [--saturation=1.3]
//   node render_blender.mjs <scene.py> <out-dir> --frames=2,8.5,30 [--size=540x960]   -> stills + sheet.png
// Captions word|phrase are built from timings.json next to the scene. Set BLENDER=<path> if Blender isn't found.
import { spawn, spawnSync } from 'node:child_process';
import { existsSync, readdirSync } from 'node:fs';
import { mkdtemp, mkdir, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const args = process.argv.slice(2);
const flag = (n, d) => args.find((a) => a.startsWith(`--${n}=`))?.slice(n.length + 3) ?? d;
const [scene, out] = args.filter((a) => !a.startsWith('--'));
if (!scene || !out) { console.error('Usage: node render_blender.mjs <scene.py> <out.mp4|out-dir> [--frames=..] [--size=WxH] [--fps=30] [--engine=EEVEE|CYCLES] [--samples=N] [--audio=f] [--captions=word|phrase|f.ass]'); process.exit(1); }

function findBlender() {
  if (process.env.BLENDER) return process.env.BLENDER;
  const candidates = [];
  if (process.platform === 'win32') {
    const base = 'C:/Program Files/Blender Foundation';
    if (existsSync(base)) for (const d of readdirSync(base).sort().reverse()) candidates.push(path.join(base, d, 'blender.exe'));
  } else if (process.platform === 'darwin') candidates.push('/Applications/Blender.app/Contents/MacOS/Blender');
  candidates.push('blender');
  return candidates.find((c) => c === 'blender' ? spawnSync(c, ['--version']).status === 0 : existsSync(c));
}
const blender = findBlender();
if (!blender) { console.error('Blender not found. Install it (winget install BlenderFoundation.Blender / brew install --cask blender) or set BLENDER.'); process.exit(1); }

const sceneDir = path.dirname(path.resolve(scene));
const stills = flag('frames');
const framesDir = stills ? path.resolve(out) : await mkdtemp(path.join(tmpdir(), 'vss-blender-'));
await mkdir(framesDir, { recursive: true });
// Clear frames from a previous run, or the contact sheet mixes stale stills in.
for (const f of readdirSync(framesDir)) if (/^f\d{5}\.png$/.test(f)) await rm(path.join(framesDir, f));
const pass = ['size', 'fps', 'engine', 'samples', 'frames', 'view', 'exposure'].filter((k) => flag(k)).map((k) => `--${k}=${flag(k)}`);

const code = await new Promise((resolve) => {
  const p = spawn(blender, ['-b', '-P', path.resolve(scene), '--', `--out=${framesDir}`, ...pass], {
    cwd: sceneDir, env: { ...process.env, VSS_BLENDER_LIB: path.join(here, 'blender') },
  });
  const relay = (buf) => { for (const line of buf.toString().split(/\r?\n/)) if (/\[vss\]|Error|Traceback|^\s+File "|Exception/.test(line)) console.log(line); };
  p.stdout.on('data', relay); p.stderr.on('data', relay); p.on('close', resolve);
});
if (code !== 0) { console.error(`Blender exited with code ${code}`); process.exit(1); }

if (stills) {
  const n = readdirSync(framesDir).filter((f) => /^f\d{5}\.png$/.test(f)).length;
  const cols = Math.min(n, 6), rows = Math.ceil(n / cols);
  spawnSync('ffmpeg', ['-y', '-loglevel', 'error', '-i', path.join(framesDir, 'f%05d.png'), '-vf', `${flag('saturation') ? `eq=saturation=${flag('saturation')},` : ''}scale=320:-2,tile=${cols}x${rows}`, '-frames:v', '1', path.join(framesDir, 'sheet.png')]);
  console.log(`Stills: ${framesDir}  (sheet.png)`);
} else {
  let captions = flag('captions');
  if (captions === 'word' || captions === 'phrase') {
    const ass = path.join(framesDir, 'captions.ass');
    const r = spawnSync('node', [path.join(here, 'captions_ass.mjs'), path.join(sceneDir, 'timings.json'), ass, `--style=${captions}`, `--size=${flag('size', '1080x1920')}`], { stdio: 'inherit' });
    if (r.status !== 0) process.exit(1);
    captions = ass;
  }
  const enc = ['--fps=' + flag('fps', '30'), ...(flag('audio') ? [`--audio=${path.resolve(flag('audio'))}`] : []), ...(captions ? [`--captions=${path.resolve(captions)}`] : []), ...(flag('saturation') ? [`--saturation=${flag('saturation')}`] : [])];
  const r = spawnSync('node', [path.join(here, 'encode.mjs'), framesDir, path.resolve(out), ...enc], { stdio: 'inherit' });
  await rm(framesDir, { recursive: true, force: true });
  process.exit(r.status ?? 1);
}
