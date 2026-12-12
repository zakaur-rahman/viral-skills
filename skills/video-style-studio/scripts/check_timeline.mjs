// Check a stage project before rendering: catches in seconds what would otherwise cost a full render.
// Usage: node check_timeline.mjs <project-dir | timeline.json>       (exit code 1 if there are errors)
// Errors: missing files, unknown cast/scene ids, unknown actions/expressions/motions/effects, word cues that are not
// in their narration line, props a character doesn't have. Warnings: labels in the caption band, characters
// overlapping or ending off-frame, feet cut off by the frame bottom.
import { readFile, access } from 'node:fs/promises';
import path from 'node:path';

const arg = path.resolve(process.argv[2] ?? '.'), TL = arg.endsWith('.json') ? path.basename(arg) : 'timeline.json'; // a project folder, or a timeline file
const dir = arg.endsWith('.json') ? path.dirname(arg) : arg;
const p = (f) => path.join(dir, f);
const exists = (f) => access(p(f)).then(() => true, () => false);
const json = async (f) => JSON.parse(await readFile(p(f), 'utf8'));
const errors = [], warnings = [];
const err = (m) => errors.push(m), warn = (m) => warnings.push(m);

// Keep these in sync with templates/lib/stage.js and puppet.js.
const ACTIONS = ['hop', 'drop', 'rub_hands', 'pinch_nose', 'fan_face', 'point_down', 'nod', 'shake_head', 'idle', 'walk', 'run', 'talk', 'point', 'shrug', 'punch', 'flinch', 'cheer', 'wave', 'dance', 'drink', 'panic', 'cover_ears', 'kneel', 'fall'];
const EXPRS = ['sad', 'neutral', 'happy', 'laugh', 'angry', 'shout', 'shock', 'scared', 'pain', 'confused', 'smug', 'drunk'];
const MOTIONS = ['push_in', 'pull_out', 'truck_left', 'truck_right', 'whip_pan', 'impact_shake', 'static'];
const FX = ['flash', 'explosion', 'smoke', 'dust', 'coins'];
// procedural cast and sets (templates/lib/procgen.js, sets.js)
const KINDS = ['human', 'mascot', 'object', 'emu', 'ostrich', 'chicken', 'horse', 'cow', 'pig', 'dog', 'cat'];
const PROPS = ['mug', 'cup', 'musket', 'sword', 'spear', 'flag', 'torch', 'scroll', 'bag', 'shield', 'staff', 'bottle', 'telescope', 'pitchfork', 'machine_gun', 'pistol', 'axe', 'hammer', 'book', 'lantern', 'umbrella', 'cane', 'megaphone', 'bread', 'fish', 'shovel', 'broom', 'bucket', 'trumpet', 'map', 'phone', 'coin', 'custom', 'sign'];
const HATS = ['tricorn', 'bicorne', 'shako', 'kepi', 'top', 'crown', 'turban', 'roman_helmet', 'viking', 'fez', 'cap', 'straw', 'pickelhaube', 'bowler', 'hood', 'laurel', 'headband'];
const HAIRS = ['short', 'long', 'tufts', 'spiky', 'curly', 'mohawk', 'bun', 'ponytail', 'bald'], BUILDS = ['average', 'thin', 'stout', 'tall', 'big', 'kid'];
const SETS = ['field', 'camp', 'battlefield', 'river_bridge', 'town', 'castle', 'throne_room', 'room', 'tavern', 'beach', 'desert', 'forest', 'snow', 'palace', 'harbor', 'ship_deck', 'market', 'village', 'farm', 'jungle', 'mountain', 'trenches', 'graveyard', 'arena', 'street', 'temple', 'office', 'volcano'];
const PIECES = ['tree', 'pine', 'palm', 'bush', 'cactus', 'rock', 'reeds', 'log', 'fence', 'tent', 'house', 'castle', 'palace', 'pyramid', 'bridge', 'well', 'barrel', 'cannon', 'flagpole', 'banner', 'campfire', 'lamp', 'column', 'throne', 'carpet', 'window', 'table', 'shelf', 'boat', 'smoke', 'ship', 'pier', 'rail', 'mast', 'stall', 'hut', 'barn', 'haystack', 'windmill', 'statue', 'tower', 'wall', 'gate', 'crate', 'sandbags', 'barbed_wire', 'gravestone', 'volcano', 'desk', 'cabinet', 'painting', 'lighthouse', 'jungle_tree', 'signpost', 'cart', 'custom'];
const CAPTION_BAND = [0.2, 0.34]; // fraction of frame height from the top (stage.html #cap)
const ASPECT = 9 / 16, HALF = 0.5; // fov 53.13 deg: half-height = 0.5 x distance

if (!(await exists(TL))) { console.error(`No ${TL} in ${dir}`); process.exit(1); }
const T = await json(TL);
const timings = (await exists('timings.json')) ? await json('timings.json') : null;
if (!timings && !(T.shots ?? []).every((s) => s.start_sec !== undefined)) warn('No timings.json yet: run narrate.mjs first; word cues are not checked');
const norm = (s) => String(s).toLowerCase().replace(/[^a-z0-9']/g, '');

// files
for (const [id, s] of Object.entries(T.scenes ?? {})) {
  if (s.plate && !(await exists(s.plate))) err(`scene "${id}": plate ${s.plate} not found`);
  if (s.depth && !(await exists(s.depth))) warn(`scene "${id}": depth ${s.depth} not found (no parallax)`);
  if (!s.plate && !s.color && !s.set) warn(`scene "${id}": no plate, set or color`);
  if (s.set) { const st = typeof s.set === 'string' ? { type: s.set } : s.set;
    if (st.type && !SETS.includes(st.type)) err(`scene "${id}": unknown set type "${st.type}" (${SETS.join(', ')})`);
    if (st.time && !['day', 'sunset', 'night'].includes(st.time)) err(`scene "${id}": set time "${st.time}" is not day, sunset or night`);
    for (const pc of st.pieces ?? []) { if (!PIECES.includes(pc.type)) err(`scene "${id}": unknown set piece "${pc.type}" (${PIECES.join(', ')})`);
      if (pc.type === 'custom' && !(pc.shapes ?? []).length) err(`scene "${id}": a custom piece needs "shapes"`); } }
  if (s.crowd) { if (s.crowd.action && !ACTIONS.includes(s.crowd.action)) err(`scene "${id}": crowd action "${s.crowd.action}" unknown`);
    if (s.crowd.spec?.kind && !KINDS.includes(s.crowd.spec.kind)) err(`scene "${id}": crowd kind "${s.crowd.spec.kind}" unknown`);
    if ((s.crowd.n ?? 8) > 24) warn(`scene "${id}": a crowd of ${s.crowd.n} is slow to render; 8-16 reads as a crowd`); }
}
const rigs = {};
for (const [id, c] of Object.entries(T.cast ?? {})) {
  if (c.spec) { const k = c.spec.kind ?? 'human', props = (c.spec.props ?? []).map((x) => (typeof x === 'string' ? x : x.as ?? x.name));
    if (!KINDS.includes(k)) err(`cast "${id}": unknown kind "${k}" (${KINDS.join(', ')})`);
    if (c.spec.hat && !HATS.includes(c.spec.hat)) err(`cast "${id}": unknown hat "${c.spec.hat}" (${HATS.join(', ')})`);
    for (const x of c.spec.props ?? []) { const n = typeof x === 'string' ? x : x.name; if (!PROPS.includes(n)) err(`cast "${id}": unknown prop "${n}" (${PROPS.join(', ')})`); }
    if (c.spec.hair && !HAIRS.includes(c.spec.hair)) err(`cast "${id}": unknown hair "${c.spec.hair}" (${HAIRS.join(', ')})`);
    if (c.spec.build && !BUILDS.includes(c.spec.build)) err(`cast "${id}": unknown build "${c.spec.build}" (${BUILDS.join(', ')})`);
    if (k === 'object' && !(c.spec.shapes ?? []).length) err(`cast "${id}": an object needs "shapes"`);
    rigs[id] = { arm: KINDS.indexOf(k) > 1 ? 0 : 1, props: Object.fromEntries(props.map((n) => [n, 1])), extraProps: [] }; continue; }
  if (!(await exists(`${c.rig}/rig.json`))) { err(`cast "${id}": ${c.rig}/rig.json not found (build it with scripts/rig/build_cast.py)`); continue; }
  rigs[id] = { ...(await json(`${c.rig}/rig.json`)), height: c.height ?? 1.8, extraProps: Object.keys(c.props ?? {}) };
}
for (const [k, f] of Object.entries(T.mascot?.sprites ?? {})) if (!(await exists(f))) err(`mascot sprite "${k}": ${f} not found`);

// shots
(T.shots ?? []).forEach((s, i) => {
  const where = `shot ${i + 1}`, line = timings?.shots?.[s.line ?? i];
  if (timings && !line && s.start_sec === undefined) err(`${where}: narration line ${s.line ?? i} does not exist (timings has ${timings.shots.length})`);
  if (!T.scenes?.[s.scene_id]) err(`${where}: unknown scene_id "${s.scene_id}"`);
  const cue = (c, what) => {
    if (c === undefined || c === null || typeof c === 'number' || !line) return;
    const hits = line.words.filter((w) => [w.w, ...String(w.w).split(/\s+/)].some((p) => norm(p).startsWith(norm(c.word))));
    if (hits.length < (c.nth ?? 1)) err(`${where}: ${what} cue "${c.word}"${c.nth ? ` #${c.nth}` : ''} is not in the line: "${line.text}"`);
  };
  if (s.cut !== undefined) cue(s.cut, 'cut');
  const cam = s.camera ?? {};
  if (cam.motion && !MOTIONS.includes(cam.motion)) err(`${where}: unknown camera motion "${cam.motion}" (${MOTIONS.join(', ')})`);
  (cam.shake ?? []).forEach((x) => cue(x.at, 'shake')); (cam.zoom_punch ?? []).forEach((x) => cue(x, 'zoom_punch'));
  if (s.mascot_expression && T.mascot?.sprites && !T.mascot.sprites[s.mascot_expression]) err(`${where}: mascot expression "${s.mascot_expression}" has no sprite`);
  const cx = cam.x ?? 0, cy = cam.y ?? -1.3, cz = cam.z ?? 8.5;
  const screenY = (y, z) => 0.5 - (y - cy) / (2 * HALF * (cz - z)); // 0 = top, 1 = bottom
  const halfW = (z) => HALF * (cz - z) * ASPECT;
  const rest = [];
  (s.characters ?? []).forEach((ch) => {
    const who = `${where} "${ch.id}"`, r = rigs[ch.id];
    if (!T.cast?.[ch.id]) { err(`${who}: not in cast`); return; }
    for (const b of [ch, ...(ch.beats ?? [])]) {
      if (b.action && !ACTIONS.includes(b.action)) err(`${who}: unknown action "${b.action}" (${ACTIONS.join(', ')})`);
      if (b.expression && !EXPRS.includes(b.expression)) err(`${who}: unknown expression "${b.expression}" (${EXPRS.join(', ')})`);
      cue(b.at, `${b === ch ? '' : 'beat '}at`);
      if (Array.isArray(b.talk)) b.talk.forEach(([a]) => cue(a, 'talk'));
      for (const prop of Object.values(b.hold ?? {})) if (r && !(r.props?.[prop] || r.extraProps.includes(prop))) err(`${who}: holds "${prop}" but its rig has ${Object.keys(r.props ?? {}).join(', ') || 'no props'}`);
    }
    ['move_at', 'arrive_at', 'enter_at', 'exit_at'].forEach((k) => cue(ch[k], k));
    (ch.say ?? []).forEach((x) => cue(x.at, 'say'));
    if (typeof ch.look_at === 'string' && !(s.characters ?? []).some((o) => o.id === ch.look_at)) warn(`${who}: looks at "${ch.look_at}", who is not in this shot`);
    if (r && r.arm === 0 && [ch.action, ...(ch.beats ?? []).map((b) => b.action)].some((a) => ['point', 'shrug', 'punch', 'cheer', 'wave', 'drink', 'cover_ears'].includes(a))) warn(`${who}: an arm action, but this character's arms are part of its art`);
    const last = [ch, ...(ch.beats ?? [])].reverse().find((b) => b.to_pos) ?? ch, [x, y] = last.to_pos ?? ch.from_pos ?? [0, -2.7], z = ch.z ?? 1;
    if (ch.action !== 'fall' && Math.abs(x - cx) > halfW(z) + 0.2 && ch.exit_at === undefined) warn(`${who}: ends at x ${x}, outside the frame (visible ${(cx - halfW(z)).toFixed(1)} to ${(cx + halfW(z)).toFixed(1)})`);
    if (screenY(y, z) > 0.99) warn(`${who}: feet at ${(screenY(y, z) * 100).toFixed(0)}% of the frame height, cut off at the bottom`);
    rest.push({ id: ch.id, x, z });
  });
  rest.forEach((a, k) => rest.slice(k + 1).forEach((b) => { if (Math.abs(a.z - b.z) < 0.12 && Math.abs(a.x - b.x) < 0.4) warn(`${where}: "${a.id}" and "${b.id}" overlap (x ${a.x} / ${b.x}, z ${a.z} / ${b.z}); spread them or stagger z`); }));
  (s.labels ?? []).forEach((l, k) => {
    const name = l.text ?? 'graphic'; cue(l.at, `label "${name}"`); cue(l.until, `label "${name}" until`);
    const size = l.size ?? (l.pos ? 0.8 : 0.45);
    const [top, bot] = l.pos && l.style !== 'title' ? [screenY(l.pos[1] + size / 2, l.z ?? 1.3), screenY(l.pos[1] - size / 2, l.z ?? 1.3)] : [0.5 - ((l.pos?.[1] ?? 0.3) + size / 2) / 4, 0.5 - ((l.pos?.[1] ?? 0.3) - size / 2) / 4];
    if (!l.attach && top < CAPTION_BAND[1] && bot > CAPTION_BAND[0]) warn(`${where}: label "${l.text ?? 'graphic'}" sits in the caption band (${(top * 100).toFixed(0)}-${(bot * 100).toFixed(0)}% from the top); move it down`);
  });
  if (s.crowd && typeof s.crowd === 'object') { if (!T.scenes?.[s.scene_id]?.crowd) warn(`${where}: "crowd" set but scene "${s.scene_id}" has no crowd`);
    for (const b of [s.crowd, ...(s.crowd.beats ?? [])]) { if (b.action && !ACTIONS.includes(b.action)) err(`${where}: crowd action "${b.action}" unknown`); if (b.expression && !EXPRS.includes(b.expression)) err(`${where}: crowd expression "${b.expression}" unknown`); cue(b.at, 'crowd beat'); } }
  (s.fx ?? []).forEach((f) => { if (!FX.includes(f.type)) err(`${where}: unknown fx "${f.type}" (${FX.join(', ')})`); cue(f.at, `fx ${f.type}`); });
});

for (const w of warnings) console.log(`warning: ${w}`);
for (const e of errors) console.log(`ERROR: ${e}`);
console.log(`${T.shots?.length ?? 0} shots, ${Object.keys(T.cast ?? {}).length} cast: ${errors.length} errors, ${warnings.length} warnings`);
process.exit(errors.length ? 1 : 0);
