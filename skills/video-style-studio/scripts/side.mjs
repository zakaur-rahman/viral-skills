// Ours beside theirs: pairs of frames (from videos at a time, or images) side by side, one pair per row.
// Usage: node side.mjs <out.png> <ours.mp4@12.2> <ref.mp4@8.5> [<ours@t> <ref@t> ...]
//   An input without @t is an image (a still). Match the beat, not the clock: the same moment in the story
//   (the hook, the reveal, the payoff) is usually at a different time in each video.
import { spawnSync } from 'node:child_process';

const [out, ...items] = process.argv.slice(2);
if (!out || items.length < 2 || items.length % 2) {
  console.error('Usage: node side.mjs <out.png> <ours[@seconds]> <theirs[@seconds]> [more pairs...]');
  process.exit(1);
}
const H = 640;
const inputs = items.flatMap((it) => {
  const m = it.match(/^(.*)@([\d.]+)$/);
  return m ? ['-ss', m[2], '-i', m[1]] : ['-i', it];
});
const n = items.length;
const scale = items.map((_, i) => `[${i}:v]scale=-2:${H},setsar=1,trim=end_frame=1[s${i}]`).join(';');
const rows = Array.from({ length: n / 2 }, (_, r) => `[s${2 * r}][s${2 * r + 1}]hstack[r${r}]`).join(';');
const pad = Array.from({ length: n / 2 }, (_, r) => `[r${r}]`).join('');
// Rows can differ in width (different aspect ratios), so pad each row to the widest before stacking.
const stack = n === 2 ? `;[r0]copy[out]` : `;${pad}xstack=inputs=${n / 2}:layout=${Array.from({ length: n / 2 }, (_, r) => `0_${r * H}`).join('|')}:fill=black[out]`;
const r = spawnSync('ffmpeg', ['-loglevel', 'error', '-y', ...inputs, '-filter_complex', `${scale};${rows}${stack}`,
  '-map', '[out]', '-frames:v', '1', out], { stdio: 'inherit' });
if (r.status !== 0) process.exit(1);
console.log(`Side by side: ${out} (left: ours, right: theirs)`);
