// Frame-perfect renderer: serves the scene folder, drives a virtual clock, screenshots every frame, encodes with FFmpeg.
// Usage: node render_video.mjs <scene/index.html> <out.mp4> [seconds=15] [fps=30] [width=1080] [height=1920] [--audio=file]
// --start=12.5 renders [start, start + seconds): one beat on its own while iterating (audio is trimmed to match).
// Faster: --workers=3 renders in 3 tabs at once (try 2-4; more stops helping once the GPU is saturated).
// Stills: node render_video.mjs <scene/index.html> <out-dir> --frames=1,12.5,30 [--size=540x960]
//   -> out-dir/still_000.png... (in time order) + out-dir/sheet.png, in seconds instead of a full render.
import { chromium } from 'playwright';
import { spawnSync } from 'node:child_process';
import { createServer } from 'node:http';
import { once } from 'node:events';
import { readFile, readdir, mkdtemp, mkdir, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';

const args = process.argv.slice(2);
const flag = (name) => args.find((a) => a.startsWith(`--${name}=`))?.slice(name.length + 3);
const audio = flag('audio');
const start = Number(flag('start') ?? 0);
const stills = flag('frames')?.split(',').map(Number).filter(Number.isFinite).sort((a, b) => a - b);
const [scene, outFile, secondsArg = '15', fpsArg = '30', widthArg = '1080', heightArg = '1920'] =
  args.filter((a) => !a.startsWith('--'));
if (!scene || !outFile) {
  console.error('Usage: node render_video.mjs <scene/index.html> <out.mp4> [seconds] [fps] [width] [height] [--audio=file]');
  process.exit(1);
}
const [seconds, fps] = [secondsArg, fpsArg].map(Number);
const [width, height] = (flag('size')?.split('x') ?? [widthArg, heightArg]).map(Number);

// Serve the scene folder over http so GLB/HDRI/texture loads work (file:// blocks them).
const root = path.dirname(path.resolve(scene));
const TYPES = {
  '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css',
  '.json': 'application/json', '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg',
  '.webp': 'image/webp', '.svg': 'image/svg+xml', '.glb': 'model/gltf-binary', '.gltf': 'model/gltf+json',
  '.mp3': 'audio/mpeg', '.wav': 'audio/wav', '.woff2': 'font/woff2', '.ttf': 'font/ttf',
};
const server = createServer(async (req, res) => {
  const file = path.join(root, decodeURIComponent(new URL(req.url, 'http://x').pathname));
  if (file !== root && !file.startsWith(root + path.sep)) return res.writeHead(403).end();
  try {
    const body = await readFile(file);
    res.writeHead(200, { 'content-type': TYPES[path.extname(file).toLowerCase()] ?? 'application/octet-stream' }).end(body);
  } catch {
    res.writeHead(404).end();
  }
}).listen(0, '127.0.0.1');
await once(server, 'listening');
const url = `http://127.0.0.1:${server.address().port}/${path.basename(scene)}`;

const framesDir = await mkdtemp(path.join(tmpdir(), 'vss-frames-'));
await mkdir(path.dirname(path.resolve(outFile)), { recursive: true });

const browser = await chromium.launch({
  headless: true,
  // Full Chromium in new-headless mode: ~20x faster WebGL screenshots than the default headless shell.
  channel: 'chromium',
  // ANGLE/D3D11 gives hardware WebGL on Windows; elsewhere Chromium picks its own backend.
  // high_performance_gpu picks the discrete GPU on laptops that have two.
  // unsafe-swiftshader allows software WebGL on GPU-less machines (CI); it is only "unsafe" for untrusted pages.
  args: ['--enable-gpu', '--ignore-gpu-blocklist', '--force_high_performance_gpu', '--enable-unsafe-swiftshader',
    ...(process.platform === 'win32' ? ['--use-angle=d3d11'] : [])],
});
const context = await browser.newContext({ viewport: { width, height } });
// Optional files whose 404 is not an error: timings.json (only with narration) and the browser's favicon request.
const optional = /\/(timings\.json|favicon\.ico)$/;

// Virtual clock: performance.now / requestAnimationFrame / CSS animations only advance when we step.
await context.addInitScript(() => {
  let now = 0;
  let id = 0;
  let queue = new Map();
  performance.now = () => now;
  window.requestAnimationFrame = (cb) => (queue.set(++id, cb), id);
  window.cancelAnimationFrame = (h) => queue.delete(h);
  window.__step = (dt) => {
    now += dt;
    const run = [...queue.values()];
    queue = new Map();
    run.forEach((cb) => cb(now));
    document.getAnimations().forEach((a) => {
      if (a.__v === undefined) (a.pause(), (a.__v = 0));
      a.__v += dt;
      a.currentTime = a.__v;
    });
  };
});

async function openPage() {
  const page = await context.newPage();
  let crashed; // set by an uncaught scene error, so loading fails fast instead of waiting out the timeout
  const crash = new Promise((resolve) => (crashed = resolve));
  page.on('pageerror', (e) => { console.error('[scene error]', e.message); crashed(e); });
  page.on('console', (m) => m.type() === 'error' && !optional.test(m.location().url) && console.error('[scene console]', m.text()));
  // 'load' + a long timeout: three.js comes from a CDN, which can be slow on shaky networks. The scene's own
  // __ready flag (below) is what guarantees its assets are loaded.
  await page.goto(url, { waitUntil: 'load', timeout: 120_000 });
  await page.evaluate(() => document.fonts.ready);
  try {
    // Poll on a timer: the default polls on requestAnimationFrame, which the virtual clock freezes, so a scene that
    // finishes loading after the first check (HDRIs, models) would never be seen as ready.
    const ready = page.waitForFunction(() => window.__ready === true, null, { timeout: 120_000, polling: 100 });
    const failed = crash.then(() => { throw new Error('crashed'); });
    await Promise.race([ready, failed]);
  } catch (e) {
    console.error(e.message === 'crashed'
      ? 'Scene crashed while loading (see [scene error] above).'
      : 'Scene never set window.__ready = true (set it after assets load, outside requestAnimationFrame).');
    await browser.close();
    server.close();
    process.exit(1);
  }
  return page;
}

// A scene may set window.__busy = true while it finishes async per-frame work (e.g. path tracing); wait for it.
const settle = (page) => page.waitForFunction(() => !window.__busy, null, { polling: 20, timeout: 300_000 });

if (stills) {
  // The scene contract makes every frame a pure function of time, so jump the clock straight to each moment.
  const outDir = path.resolve(outFile);
  await mkdir(outDir, { recursive: true });
  const page = await openPage();
  let now = 0;
  for (const [i, t] of stills.entries()) {
    await page.evaluate((d) => window.__step(d), t * 1000 - now);
    await settle(page);
    now = t * 1000;
    await page.screenshot({ path: path.join(outDir, `still_${String(i).padStart(3, '0')}.png`) });
    console.log(`still_${String(i).padStart(3, '0')}.png = ${t.toFixed(2)} s`);
  }
  await browser.close();
  server.close();
  await rm(framesDir, { recursive: true, force: true });
  const cols = Math.min(stills.length, 6), rows = Math.ceil(stills.length / cols);
  const sheet = spawnSync('ffmpeg', ['-y', '-loglevel', 'error', '-i', path.join(outDir, 'still_%03d.png'), '-vf', `scale=320:-2,tile=${cols}x${rows}`, '-frames:v', '1', path.join(outDir, 'sheet.png')], { stdio: 'inherit' });
  console.log(sheet.status === 0 ? `Contact sheet: ${path.join(outDir, 'sheet.png')}` : 'ffmpeg failed to build the contact sheet');
  process.exit(sheet.status ?? 1);
}

const totalFrames = Math.ceil(seconds * fps);
const subSteps = Math.max(1, Math.round(60 / fps)); // physics/animation ticks at ~60Hz
const dt = 1000 / fps / subSteps; // sub-steps always sum to exactly one frame
// --workers=N renders N contiguous chunks of frames in N tabs at once. Each tab jumps its clock to the start of
// its chunk, which is exact because every frame is a pure function of time (the rule stills already rely on).
const workers = Math.max(1, Math.min(Number(flag('workers') ?? 1), totalFrames));
const chunk = Math.ceil(totalFrames / workers);
let done = 0;
await Promise.all(Array.from({ length: workers }, async (_, w) => {
  const page = await openPage();
  const from = w * chunk, to = Math.min(totalFrames, from + chunk);
  const skip = start * 1000 + (from * 1000) / fps; // every frame is a pure function of time, so jump straight there
  if (skip > 0) await page.evaluate((ms) => window.__step(ms), skip);
  for (let i = from; i < to; i++) {
    await page.evaluate(([n, d]) => { for (let k = 0; k < n; k++) window.__step(d); }, [subSteps, dt]);
    await settle(page);
    await page.screenshot({ path: path.join(framesDir, `f${String(i).padStart(5, '0')}.jpg`), type: 'jpeg', quality: 92 });
    if (++done % fps === 0) process.stdout.write(`\rframe ${done}/${totalFrames}`);
  }
}));
process.stdout.write(`\rframe ${totalFrames}/${totalFrames}\n`);
await browser.close();
server.close();

// Catch the most common scene bug: animation not driven by performance.now, so every frame is identical.
const frames = (await readdir(framesDir)).sort();
const [first, last] = await Promise.all([frames[0], frames.at(-1)].map((f) => readFile(path.join(framesDir, f))));
if (frames.length > 1 && first.equals(last)) {
  console.error('ERROR: first and last frames are identical - is the scene animating from performance.now()?');
  process.exitCode = 1; // still encode, so the MP4 can be inspected
}

const ff = ['-y', '-loglevel', 'error', '-framerate', String(fps), '-i', path.join(framesDir, 'f%05d.jpg')];
if (audio) ff.push(...(start ? ['-ss', String(start)] : []), '-i', path.resolve(audio), '-af', 'apad', '-shortest', '-c:a', 'aac', '-b:a', '192k');
ff.push('-c:v', 'libx264', '-crf', '20', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', path.resolve(outFile));
const { status } = spawnSync('ffmpeg', ff, { stdio: ['ignore', 'ignore', 'inherit'] });
await rm(framesDir, { recursive: true, force: true });
if (status !== 0) {
  console.error('ffmpeg failed - is it installed and on PATH?');
  process.exit(1);
}
console.log(`Rendered: ${path.resolve(outFile)}`);
