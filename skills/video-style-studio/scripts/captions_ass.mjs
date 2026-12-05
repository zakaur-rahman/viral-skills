// Captions as an .ass subtitle file from timings.json, for burning in with FFmpeg (used by the Blender path;
// Three.js scenes can still draw captions in HTML). Same chunking as lib/core.js wordCaptions().
// Usage: node captions_ass.mjs <timings.json> <out.ass> [--style=word|phrase] [--size=1080x1920]
//   word   : one word at a time, heavy font, thick outline, pop-in (fast Shorts, e.g. Rick's Clips)
//   phrase : 2-word phrases, bold, thin outline + shadow, 78% down (explainers; sized and timed from measured Zack D. Films)
import { readFile, writeFile } from 'node:fs/promises';

const args = process.argv.slice(2);
const flag = (n, d) => args.find((a) => a.startsWith(`--${n}=`))?.slice(n.length + 3) ?? d;
const [timingsFile, outFile] = args.filter((a) => !a.startsWith('--'));
if (!timingsFile || !outFile) { console.error('Usage: node captions_ass.mjs <timings.json> <out.ass> [--style=word|phrase] [--size=WxH]'); process.exit(1); }
const style = flag('style', 'phrase');
const [W, H] = flag('size', '1080x1920').split('x').map(Number);

const PRESETS = {
  word: { font: 'Arial Black', size: 0.082, outline: 0.016, shadow: 0.008, y: 0.66, group: 1, maxChars: 99, strip: false, pop: true },
  phrase: { font: 'Segoe UI', size: 0.074, outline: 0.0055, shadow: 0.006, y: 0.78, group: 2, maxChars: 22, strip: true, pop: true },
};
const P = PRESETS[style];
if (!P) { console.error(`Unknown style "${style}" (word | phrase)`); process.exit(1); }

const { shots } = JSON.parse(await readFile(timingsFile, 'utf8'));
// Chunking identical to wordCaptions(): size, punctuation, or a pause in the speech.
const chunks = [];
for (const s of shots) {
  let cur = null;
  for (const w of s.words ?? []) {
    const full = cur && (cur.words.length >= P.group || /[.,!?;:]$/.test(cur.words.at(-1).w) || `${cur.text} ${w.w}`.length > P.maxChars || w.from - cur.words.at(-1).to > 0.12);
    if (!cur || full) { cur = { words: [] }; chunks.push(cur); }
    cur.words.push(w); cur.text = cur.words.map((x) => x.w).join(' ');
  }
}
const ts = (t) => { const cs = Math.max(0, Math.round(t * 100)); const h = Math.floor(cs / 360000), m = Math.floor(cs / 6000) % 60, s = Math.floor(cs / 100) % 60; return `${h}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}.${String(cs % 100).padStart(2, '0')}`; };
const esc = (t) => t.replace(/[{}]/g, '').replace(/\\/g, '');
const lines = chunks.map((c, i) => {
  const from = c.words[0].from, next = chunks[i + 1]?.words[0].from ?? Infinity;
  const to = Math.min(c.words.at(-1).to + 0.35, next);
  const text = P.strip ? c.text.replace(/[.,;:]+$/, '') : c.text;
  const pop = P.pop ? '{\\fscx118\\fscy118\\t(0,80,\\fscx100\\fscy100)}' : '';
  return `Dialogue: 0,${ts(from)},${ts(to)},Cap,,0,0,0,,${pop}${esc(text)}`;
});
const px = (k) => Math.round(k * W);
const ass = `[Script Info]
ScriptType: v4.00+
PlayResX: ${W}
PlayResY: ${H}
WrapStyle: 0
ScaledBorderAndShadow: yes

[V4+ Styles]
Format: Name, Fontname, Fontsize, PrimaryColour, SecondaryColour, OutlineColour, BackColour, Bold, Italic, Underline, StrikeOut, ScaleX, ScaleY, Spacing, Angle, BorderStyle, Outline, Shadow, Alignment, MarginL, MarginR, MarginV, Encoding
Style: Cap,${P.font},${px(P.size)},&H00FFFFFF,&H00FFFFFF,&H00000000,&H8C000000,-1,0,0,0,100,100,0,0,1,${px(P.outline)},${px(P.shadow)},2,${px(0.05)},${px(0.05)},${Math.round(H * (1 - P.y)) - px(P.size) / 2},1

[Events]
Format: Layer, Start, End, Style, Name, MarginL, MarginR, MarginV, Effect, Text
${lines.join('\n')}
`;
await writeFile(outFile, ass);
console.log(`${chunks.length} captions (${style}) -> ${outFile}`);
