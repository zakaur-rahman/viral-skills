// Frames -> MP4 with optional audio and burned-in .ass captions (the Blender path's last step).
// Usage: node encode.mjs <frames-dir> <out.mp4> [--fps=30] [--audio=mix.wav] [--captions=captions.ass] [--saturation=1.3]
// Frames must be named f00000.png, f00001.png ... (render_blender.mjs writes them that way).
import { spawnSync } from 'node:child_process';
import { readdir } from 'node:fs/promises';
import path from 'node:path';

const args = process.argv.slice(2);
const flag = (n, d) => args.find((a) => a.startsWith(`--${n}=`))?.slice(n.length + 3) ?? d;
const [framesDir, outFile] = args.filter((a) => !a.startsWith('--'));
if (!framesDir || !outFile) { console.error('Usage: node encode.mjs <frames-dir> <out.mp4> [--fps=30] [--audio=file] [--captions=file.ass]'); process.exit(1); }
const fps = flag('fps', '30'), audio = flag('audio'), captions = flag('captions'), saturation = flag('saturation');
const frames = (await readdir(framesDir)).filter((f) => /^f\d{5}\.(png|jpg)$/.test(f)).sort();
if (!frames.length) { console.error(`No f00000.png-style frames in ${framesDir}`); process.exit(1); }
const ext = path.extname(frames[0]);

const ff = ['-y', '-loglevel', 'error', '-framerate', fps, '-i', path.resolve(framesDir, `f%05d${ext}`)];
if (audio) ff.push('-i', path.resolve(audio), '-af', 'apad', '-shortest', '-c:a', 'aac', '-b:a', '192k');
// The subtitles filter can't take Windows drive paths (the ':' is a filter separator), so run FFmpeg from the
// captions' folder and pass a bare file name.
// Saturation first, so it grades the picture and not the captions.
const vf = [saturation && `eq=saturation=${saturation}`, captions && `subtitles=${path.basename(captions)}`].filter(Boolean);
if (vf.length) ff.push('-vf', vf.join(','));
ff.push('-c:v', 'libx264', '-crf', '18', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', path.resolve(outFile));
const r = spawnSync('ffmpeg', ff, { stdio: ['ignore', 'ignore', 'inherit'], cwd: captions ? path.dirname(path.resolve(captions)) : undefined });
if (r.status !== 0) { console.error('ffmpeg failed'); process.exit(1); }
console.log(`Encoded ${frames.length} frames -> ${path.resolve(outFile)}`);
