// Stage: plays a director's JSON timeline (timeline.json) as a finished animated short, with no per-video code.
// Living painted backgrounds (lib/living.js), puppets with real limbs and live faces (lib/puppet.js), camera moves,
// labels, effects, the host mascot and word-timed captions. Every frame is a pure function of time, so
// render_video.mjs captures it exactly; window.__WOBBLEROOM.renderAtTime(t) is exposed for other capture tools.
// The JSON format and the action list are documented in references/stage.md.
import * as THREE from 'three';
import { ease, clamp01, lerp, shake, loadTimings, wordCaptions } from './core.js';
import { createPuppet, gait, contactShadow, setPuppetTime } from './puppet.js';
import { livingBackground } from './living.js';
import { makeCharacter, drawShapes } from './procgen.js';
import { paintSet } from './sets.js';

const hash = (n) => { const x = Math.sin(n * 127.1) * 43758.5453; return x - Math.floor(x); };
const decay = (t, at, rate = 6) => (t >= at ? Math.exp(-(t - at) * rate) : 0);
const img = (src) => new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => no(new Error(`Missing image ${src}`)); i.src = src; });
const canvasTexture = (w, h, draw) => { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; };

/** Build and run the stage from a timeline URL. Resolves when ready (window.__ready is set). */
export async function runStage(url = 'timeline.json') {
  const T = await (await fetch(url)).json();
  const W = innerWidth, H = innerHeight;
  const renderer = new THREE.WebGLRenderer({ antialias: true });
  renderer.setPixelRatio(1); renderer.setSize(W, H); renderer.outputColorSpace = THREE.SRGBColorSpace;
  document.body.prepend(renderer.domElement);
  const scene = new THREE.Scene(); scene.background = new THREE.Color(T.background ?? '#0b0f1a');
  const camera = new THREE.PerspectiveCamera(53.13, W / H, 0.1, 100); scene.add(camera); // 10 units tall at z = 0 from z = 10
  const HUD_Z = -4; // camera-attached layer: 4 units tall
  const font = T.font ?? 'Fredoka';
  await document.fonts.load(`700 100px ${font}`).catch(() => {});
  const loader = new THREE.TextureLoader();
  const tex = async (p) => { const t = await loader.loadAsync(p); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; };
  const optTex = (p) => (p ? loader.loadAsync(p).catch(() => null) : Promise.resolve(null));

  // ---------- timing: shots bind to narration lines; "at" is seconds into the shot or { word, nth } ----------
  const timing = await loadTimings([], (total) => Math.max(total, ...T.shots.map((s) => s.end_sec ?? 0)) + (T.endHold ?? 1)); // shots with start_sec/end_sec need no narration
  const narr = timing.shots, norm = (s) => String(s).toLowerCase().replace(/[^a-z0-9']/g, '');
  const SHOTS = T.shots.map((s, i) => {
    const line = narr[s.line ?? i];
    const from = s.start_sec ?? line?.from ?? 0, to = s.end_sec ?? (i === T.shots.length - 1 ? timing.length : line?.to ?? from + 3);
    return { ...s, from, to, words: line?.words ?? [] };
  });
  const at = (shot, a, delay = 0) => {
    if (a === undefined || a === null) return shot.from + delay;
    if (typeof a === 'number') return shot.from + a + delay;
    const hits = shot.words.filter((w) => [w.w, ...String(w.w).split(/\s+/)].some((p) => norm(p).startsWith(norm(a.word)))); // TTS can time "In 1932" as one word
    const w = hits[(a.nth ?? 1) - 1];
    if (!w) console.warn(`Word "${a.word}" not in shot ${SHOTS.indexOf(shot) + 1}; using the shot start`);
    return (w?.from ?? shot.from) + (a.offset ?? 0) + delay;
  };
  // "cut": { word } (or seconds into the line) starts a shot partway through its narration line, for extra camera
  // angles inside one line; the shot before it ends at the cut
  SHOTS.forEach((s, i) => { if (s.cut === undefined) return; const c = at(s, s.cut); s.from = c; if (SHOTS[i - 1] && (SHOTS[i - 1].line ?? i - 1) === (s.line ?? i)) SHOTS[i - 1].to = c; });
  const shotAt = (t) => { let i = SHOTS.findIndex((s) => t < s.to); if (i < 0) i = SHOTS.length - 1; return i; };

  // ---------- scenes: living plates ----------
  const living = livingBackground(scene, 12.8);
  const SC = {};
  const canvasTex = (c, srgb) => { const t = new THREE.CanvasTexture(c); if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; };
  for (const [id, s] of Object.entries(T.scenes ?? {})) {
    if (s.set) { const { plate, depth, ...live } = paintSet(typeof s.set === 'string' ? { type: s.set } : s.set); SC[id] = { ...live, ...s, map: canvasTex(plate, true), depthTex: canvasTex(depth) }; } // drawn in code (lib/sets.js)
    else SC[id] = { ...s, map: s.plate ? await tex(s.plate) : null, depthTex: await optTex(s.depth) };
  }
  const LIGHT = { night: 'night', day: '#fff4e2', fire: '#ffd9b0', interior: '#ffe8cf' };
  function lightFor(sc, t, k, x) {
    const l = sc.light ?? 'day';
    if (l !== 'night') return new THREE.Color(LIGHT[l] ?? l);
    const fire = (sc.fires ?? [])[0], fx = fire ? (fire[0] - 0.5) * 12.8 * (sc.map?.image.width / sc.map?.image.height || 0.68) : 0;
    const warm = fire ? 0.45 - Math.min(0.3, Math.abs(x - fx) * 0.12) : 0.15;
    const f = 0.75 + 0.15 * Math.sin(t * 9 + k) + 0.1 * Math.sin(t * 23 + k * 2);
    return new THREE.Color(0.74, 0.78, 0.92).lerp(new THREE.Color(1.0, 0.78, 0.55), warm * f);
  }

  // ---------- cast: rig.json folders (scripts/rig/build_cast.py), or a spec drawn in code (lib/procgen.js) ----------
  const RIGS = {};
  for (const [id, c] of Object.entries(T.cast ?? {})) {
    if (c.spec) { RIGS[id] = makeCharacter(c.spec); continue; }
    if (RIGS[c.rig]) continue;
    const r = await (await fetch(`${c.rig}/rig.json`)).json(), p = (f) => `${c.rig}/${f}`;
    const def = { ...r, body: await img(p(r.body)), props: {} };
    for (const [k, pr] of Object.entries(r.props ?? {})) def.props[k] = { ...pr, img: await img(p(pr.img)) };
    for (const [k, pr] of Object.entries(c.props ?? {})) def.props[k] = { ...pr, img: await img(pr.img) }; // extra props from the timeline
    if (r.face && c.face !== false) def.face = { ...r.face, blank: await img(p(r.face.blank)), overlay: r.face.overlay ? await img(p(r.face.overlay)) : null };
    RIGS[c.rig] = def;
  }
  const VOICES = await fetch('voices.json').then((r) => (r.ok ? r.json() : []), () => []); // from scripts/voices.mjs
  const ACTORS = Object.fromEntries(Object.entries(T.cast ?? {}).map(([id, c], k) => [id, { id, def: RIGS[c.spec ? id : c.rig], pup: createPuppet(scene, RIGS[c.spec ? id : c.rig], c.height ?? 1.8), seed: k + 1, shadow: contactShadow(scene) }]));

  // where a character is this frame, for labels attached to it: anchor 'head' (above it), 'eyes', 'hand' (right hand), 'feet'
  const POSES = {};
  function anchor({ st, a }, where) {
    const d = a.def, hc = [(d.hips[0][0] + d.hips[1][0]) / 2, (d.hips[0][1] + d.hips[1][1]) / 2], u = a.pup.unit * (st.scale ?? 1), f = st.facing ?? 1;
    const eyes = d.face?.eyes ?? [[hc[0], d.shoulders[0][1] - 40]], ex = eyes.reduce((s2, e) => s2 + e[0], 0) / eyes.length, ey = eyes.reduce((s2, e) => s2 + e[1], 0) / eyes.length;
    const px = where === 'hand' ? d.shoulders[1][0] + (Array.isArray(st.armR) ? st.armR[0] : 30) : where === 'feet' ? hc[0] : ex;
    const py = where === 'head' ? ey - 95 : where === 'hand' ? d.shoulders[1][1] + (Array.isArray(st.armR) ? st.armR[1] : 40) : where === 'feet' ? d.footY : ey;
    return [st.x + f * (px - hc[0]) * u, st.y + (d.footY - py - (st.bob ?? 0)) * u, st.z ?? 1];
  }

  // ---------- crowds: background extras per scene, drawn in code with varied looks; they idle, cheer or panic ----------
  // scenes.<id>.crowd: { n, seed, spec (shared by all, e.g. a uniform), action, expression, x: [a, b], z: [a, b], y, height: [a, b] }
  // shots[i].crowd: false to hide, or { action, expression, beats, reaction_delay } for this shot
  const POOL = { outfit: ['shirt', 'coat', 'vest', 'robe', 'tshirt', 'dress'], color: ['#3f6fb5', '#b0402a', '#3f8a4a', '#7a4a8a', '#c9a46a', '#5a6a7a', '#d07a2a', '#2a8a8a'],
    skin: ['light', 'tan', 'brown', 'dark', 'pale'], hair: ['short', 'long', 'curly', 'bald', 'bun', 'spiky'], hat: ['cap', 'straw', 'top', 'bowler', 'hood', 'fez', 'kepi'], build: ['average', 'thin', 'stout', 'tall', 'big'] };
  const CROWDS = {};
  for (const [sid, sc] of Object.entries(T.scenes ?? {})) { const cr = sc.crowd; if (!cr) continue;
    const ANIMAL_H = { emu: [1.7, 2.0], ostrich: [1.9, 2.2], chicken: [0.7, 0.9], horse: [2.0, 2.3], cow: [1.6, 1.9], pig: [0.9, 1.1], dog: [0.8, 1.0], cat: [0.6, 0.8] };
    const n = cr.n ?? 8, seed = cr.seed ?? 1, [x0, x1] = cr.x ?? [-2.3, 2.3], [z0, z1] = cr.z ?? [0.25, 0.7], [h0, h1] = cr.height ?? ANIMAL_H[cr.spec?.kind] ?? [1.55, 1.85];
    CROWDS[sid] = Array.from({ length: n }, (_, k) => { const r = (i) => hash(seed * 97.3 + k * 13.7 + i * 3.1), pick = (arr, i) => arr[Math.floor(r(i) * arr.length)];
      const animal = cr.spec?.kind && !['human', 'mascot'].includes(cr.spec.kind);
      const spec = animal ? { ...cr.spec } : { outfit: pick(POOL.outfit, 1), color: pick(POOL.color, 2), skin: pick(POOL.skin, 3), hair: pick(POOL.hair, 4), beard: r(5) > 0.8 ? 'full' : undefined,
        mustache: r(6) > 0.8 ? 'thin' : undefined, hat: r(7) > 0.45 ? pick(POOL.hat, 8) : undefined, build: pick(POOL.build, 9), ...cr.spec };
      const id = `${sid}~${k}`, def = makeCharacter(spec), x = x0 + (x1 - x0) * ((k + 0.2 + 0.6 * r(10)) / n);
      ACTORS[id] = { id, def, pup: createPuppet(scene, def, h0 + (h1 - h0) * r(11)), seed: 100 + k, shadow: contactShadow(scene) };
      return { id, k, from_pos: [x, cr.y ?? -2.55 + 0.1 * r(12)], z: z0 + (z1 - z0) * r(13), action: cr.action ?? 'idle', expression: cr.expression, facing: cr.facing ?? (x < 0 ? 1 : -1) };
    });
  }

  // ---------- graphics: labels, bubbles, effects ----------
  function card(t, h, parent = scene, extra = {}) {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: t, transparent: true, depthWrite: false, toneMapped: false, ...extra }));
    m.userData = { h, aspect: t.image.width / t.image.height }; m.visible = false; parent.add(m); return m;
  }
  function show(m, x, y, z, { h, rot = 0, s = 1, alpha = 1 } = {}) {
    m.visible = true; m.position.set(x, y, z); if (h) m.userData.h = h;
    m.scale.set(m.userData.h * m.userData.aspect * s, m.userData.h * s, 1); m.rotation.z = rot; m.material.opacity = alpha;
  }
  const textTex = (lines, { color = '#ffd43b', bg = null, bubble = false, size = 150 }) => {
    const ls = Array.isArray(lines) ? lines : String(lines).split('\n');
    const w = 1200, h = Math.round(size * 1.25 * ls.length + (bg ? 90 : 60) + (bubble ? 70 : 0));
    return canvasTexture(w, h, (g) => {
      g.font = `700 ${size}px ${font}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round';
      const tw = Math.min(w - 40, Math.max(...ls.map((l) => g.measureText(l).width)) + 110), bh = h - (bubble ? 70 : 0);
      if (bg) { g.fillStyle = bg; g.strokeStyle = '#111'; g.lineWidth = 16; g.beginPath(); g.roundRect((w - tw) / 2, 10, tw, bh - 20, 60);
        if (bubble) { g.moveTo(w / 2 - 60, bh - 12); g.lineTo(w / 2 - 110, h - 6); g.lineTo(w / 2 + 10, bh - 12); } g.fill(); g.stroke(); if (bubble) g.fillRect(w / 2 - 66, bh - 30, 84, 22); }
      ls.forEach((l, i) => { const y = (bg ? bh : h) / 2 + (i - (ls.length - 1) / 2) * size * 1.08 + 6;
        if (!bg) { g.lineWidth = size * 0.2; g.strokeStyle = '#111'; g.strokeText(l, w / 2, y); } g.fillStyle = color; g.fillText(l, w / 2, y); });
    });
  };
  const LABELS = SHOTS.map((s) => (s.labels ?? []).map((l) => {
    const hud = !l.pos && !l.attach || l.style === 'title';
    const art = l.shapes ? canvasTexture(...(l.box ?? [200, 200]), (g) => drawShapes(g, l.shapes)) // a graphic: lightbulb, sparkles, sunglasses...
      : textTex(l.text, { color: l.color ?? (l.bg ? '#111' : '#ffd43b'), bg: l.bg ?? (l.style === 'bubble' ? '#ffffff' : null), bubble: l.style === 'bubble' });
    const m = card(art, l.size ?? (hud ? 0.45 : 0.8), hud ? camera : scene);
    m.renderOrder = 30; m.material.depthTest = !hud; return { ...l, m, hud };
  }));
  const fireTex = canvasTexture(256, 256, (g) => { const gr = g.createRadialGradient(128, 128, 0, 128, 128, 128); gr.addColorStop(0, 'rgba(255,250,220,1)'); gr.addColorStop(0.3, 'rgba(255,190,80,.95)'); gr.addColorStop(0.65, 'rgba(240,90,20,.55)'); gr.addColorStop(1, 'rgba(200,40,0,0)'); g.fillStyle = gr; g.fillRect(0, 0, 256, 256); });
  const puffTex = canvasTexture(128, 128, (g) => { for (const [x, y, r] of [[64, 70, 42], [42, 58, 30], [86, 56, 32], [64, 40, 30], [40, 84, 26], [90, 86, 26]]) { const gr = g.createRadialGradient(x, y, 0, x, y, r); gr.addColorStop(0, 'rgba(255,255,255,.7)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.fillRect(0, 0, 128, 128); } });
  const fireballs = Array.from({ length: 6 }, () => { const m = card(fireTex, 1); m.material.blending = THREE.AdditiveBlending; m.renderOrder = 7; return m; });
  const puffs = Array.from({ length: 60 }, () => { const m = card(puffTex, 1); m.renderOrder = 5; return m; });
  const coinTex = canvasTexture(64, 64, (g) => { g.fillStyle = '#f2c230'; g.strokeStyle = '#141414'; g.lineWidth = 5; g.beginPath(); g.arc(32, 32, 27, 0, Math.PI * 2); g.fill(); g.stroke(); g.strokeStyle = '#c8921a'; g.lineWidth = 3; g.beginPath(); g.arc(32, 32, 17, 0, Math.PI * 2); g.stroke(); g.fillStyle = '#fff6c0'; g.beginPath(); g.arc(23, 22, 6, 0, Math.PI * 2); g.fill(); });
  const coins = Array.from({ length: 48 }, () => card(coinTex, 0.3));
  const debris = Array.from({ length: 24 }, () => { const m = new THREE.Mesh(new THREE.CircleGeometry(0.045, 6), new THREE.MeshBasicMaterial({ color: '#2a1d14' })); m.visible = false; scene.add(m); return m; });
  const flashEl = Object.assign(document.createElement('div'), { style: 'position:absolute;inset:0;pointer-events:none;background:#fff;opacity:0' }); document.body.append(flashEl);
  function effect(f, t, t0, slot) {
    const k = t - t0, [x, y] = f.pos ?? [0, 0], z = f.z ?? 1.2, size = f.size ?? 1;
    if (k < 0) return 0;
    if (f.type === 'flash') { if (k < 0.15) flashEl.style.opacity = String(Math.max(+flashEl.style.opacity, (f.intensity ?? 0.8) * (1 - k / 0.15))); return 0; }
    if (f.type === 'explosion') {
      if (k < 0.45) show(fireballs[slot % fireballs.length], x, y + 0.2 * k, z + 0.02, { h: size * (0.5 + 1.6 * Math.sqrt(k / 0.45)), alpha: 1 - (k / 0.45) ** 2 });
      for (let i = 0; i < 6; i++) { const m = puffs[(slot * 6 + i) % puffs.length], u = (k - 0.05) / 2.3; if (u < 0 || u > 1) continue; m.material.color.set(i % 2 ? '#5a4c42' : '#7d6d60');
        show(m, x + (hash(i + slot * 9) - 0.5) * size * 0.9 + 0.25 * u, y + size * 0.25 + u * size * 1.1, z + 0.01 * i, { h: size * (0.45 + 1.1 * Math.sqrt(u)), rot: i * 1.7 + u, alpha: 0.75 * Math.min(1, u * 8) * (1 - u) }); }
      if (k < 1.2) for (let i = 0; i < 4; i++) { const m = debris[(slot * 4 + i) % debris.length], a = (i / 4) * Math.PI + 0.2 + hash(i + slot) * 0.4, v = 2 * size * (0.6 + 0.6 * hash(i * 3 + slot));
        m.visible = true; m.position.set(x + Math.cos(a) * v * k, y + Math.sin(a) * v * k - 4.5 * k * k, z + 0.03); }
      if (k < 0.1) flashEl.style.opacity = String(Math.max(+flashEl.style.opacity, 0.35 * (1 - k / 0.1)));
      return decay(t, t0, 6) * 0.08 * size; // camera kick
    }
    if (f.type === 'coins') { // a rain of spinning coins that bounce on the floor (pos = floor point, width = spread)
      const n = Math.min(f.count ?? 30, coins.length), w = f.width ?? 4.5, rate = f.rate ?? 1.6;
      for (let i = 0; i < n; i++) { const m = coins[i], kk = k - hash(i * 5.3 + slot) * rate; if (kk < 0 || kk > (f.duration ?? 3)) continue;
        const y0 = y + 4.5 + 2 * hash(i * 1.7), land = Math.sqrt((y0 - y) / 4.9), yy = kk < land ? y0 - 4.9 * kk * kk : y + 0.3 * Math.abs(Math.sin((kk - land) * 7)) * Math.exp(-(kk - land) * 3);
        show(m, x + (hash(i * 2.1) - 0.5) * w, yy, z + (hash(i * 7.9) - 0.5) * 1.2, { h: (f.size ?? 0.3) * (0.8 + 0.4 * hash(i)), s: 1, rot: kk * 3 + i }); m.scale.x *= Math.max(0.15, Math.abs(Math.cos(kk * 9 + i))); }
    }
    if (f.type === 'smoke' || f.type === 'dust') {
      for (let i = 0; i < 5; i++) { const m = puffs[(slot * 6 + i) % puffs.length], u = k / (f.type === 'dust' ? 1.2 : 2.6); if (u > 1) continue; m.material.color.set(f.color ?? (f.type === 'dust' ? '#b08a5e' : '#d9d2c6'));
        show(m, x + (i - 2) * 0.18 * size * (1 + u), y + u * (f.type === 'dust' ? 0.3 : 1.4) * size, z, { h: size * (0.35 + 1.2 * u), alpha: 0.75 * Math.min(1, u * 10) * (1 - u), rot: i }); }
    }
    return 0;
  }

  // ---------- mascot (host): a sprite per expression, bounces on every change ----------
  const MS = T.mascot ?? null, mascotTex = {};
  for (const [k, p] of Object.entries(MS?.sprites ?? {})) mascotTex[k] = await tex(p);
  const mascot = Object.keys(mascotTex).length ? card(Object.values(mascotTex)[0], MS.height ?? 1.12, camera) : null;
  if (mascot) { mascot.renderOrder = 20; mascot.material.depthTest = false; }
  const PLACES = { 'corner-left': [-0.68, -1.38], 'corner-right': [0.68, -1.38], center: [0, -0.7] };

  // ---------- captions ----------
  const capEl = document.getElementById('cap');
  const caption = capEl ? wordCaptions(capEl, narr, { group: T.captions?.group ?? 3, maxChars: T.captions?.maxChars ?? 20, linger: 0.25, highlight: T.captions?.highlight ?? null }) : () => {};

  // ---------- characters: actions ----------
  const DEFAULT_EXPR = { hop: 'shock', rub_hands: 'smug', pinch_nose: 'pain', fan_face: 'pain', point_down: 'happy', nod: 'smug', shake_head: 'confused', idle: 'neutral', walk: 'neutral', run: 'neutral', talk: 'neutral', point: 'angry', shrug: 'confused', punch: 'angry', flinch: 'shock', cheer: 'laugh', dance: 'laugh', drink: 'drunk', panic: 'scared', fall: 'scared', cover_ears: 'pain', kneel: 'neutral', wave: 'happy' };
  function actorState(a, ch, shot, t, others) {
    // merge the base direction with the latest beat that has started (beats change action/expression mid-shot)
    const delay = ch.reaction_delay ?? 0;
    let cur = { ...ch };
    for (const b of ch.beats ?? []) if (t >= at(shot, b.at, delay)) cur = { ...cur, ...b, beatStart: at(shot, b.at, delay) };
    const def = a.def, L = def.arm || 60, legLen = def.leg || 40, s0 = cur.beatStart ?? at(shot, ch.at, delay);
    const from = ch.from_pos ?? [0, -2.7], to = cur.to_pos ?? ch.to_pos ?? from;
    const moveStart = at(shot, ch.move_at ?? ch.at, delay), moveEnd = ch.arrive_at !== undefined ? at(shot, ch.arrive_at, delay) : Math.max(moveStart + 0.6, shot.to - 0.3);
    const k = clamp01((t - moveStart) / (moveEnd - moveStart)), moving = (cur.action === 'walk' || cur.action === 'run') && k > 0 && k < 1 && Math.abs(to[0] - from[0]) > 0.01;
    const x = lerp(from[0], to[0], ease(k)), y = lerp(from[1], to[1], ease(k));
    const run = cur.action === 'run' || cur.action === 'panic';
    const g = gait(Math.hypot(x - from[0], y - from[1]) / a.pup.unit, { leg: legLen, stride: legLen * (run ? 1.55 : 1.1), lift: legLen * (run ? 0.45 : 0.3), bob: legLen * (run ? 0.12 : 0.08) });
    // eye-lines: face whoever/whatever we look at when not walking; pupils follow too
    const target = typeof cur.look_at === 'string' ? others[cur.look_at] : Array.isArray(cur.look_at) ? { x: cur.look_at[0] } : null;
    let facing = cur.facing ?? (moving ? Math.sign(to[0] - from[0]) || 1 : target ? Math.sign(target.x - x) || 1 : 1);
    const seed = a.seed, breathe = 1 + 0.015 * Math.sin(t * 3 + seed), u = t - s0;
    const st = { x, y, z: cur.z ?? 1, facing, squash: breathe, bob: 2 * Math.sin(t * 1.3 + seed), hold: cur.hold ?? {}, t,
      armL: [-8, L * 0.85], armR: [8, L * 0.85], legL: [-6, 0], legR: [8, 0] };
    if (moving && def.hips.length > 2) { const g2 = gait(Math.hypot(x - from[0], y - from[1]) / a.pup.unit + legLen * (run ? 1.55 : 1.1) * 0.25, { leg: legLen, stride: legLen * (run ? 1.55 : 1.1), lift: legLen * (run ? 0.45 : 0.3) }); st.legL2 = g2.feet[0]; st.legR2 = g2.feet[1]; } // back pair a quarter step behind
    if (moving) Object.assign(st, { legL: g.feet[0], legR: g.feet[1], bob: g.bob, lean: run ? 0.2 : 0.05, squash: breathe * (1 - (run ? 0.06 : 0.035) * g.impact),
      armL: run ? { angle: Math.PI / 2 + 0.9 * g.swing, reach: 0.72 } : [-10 - L * 0.15 * g.swing, L * 0.85], armR: run ? { angle: Math.PI / 2 - 0.9 * g.swing, reach: 0.72 } : [10 + L * 0.15 * g.swing, L * 0.85] });
    const act = cur.action ?? 'idle', wv = Math.sin(t * 9 + seed);
    if (!moving) switch (act) {
      case 'talk': { const beat = Math.sin(t * 5.5 + seed); st.armR = [L * 0.55 + L * 0.15 * beat, -L * 0.05 - L * 0.12 * Math.abs(beat)]; st.bob += -3 * Math.abs(beat); break; } // beat gestures
      case 'point': { const wind = clamp01(u / 0.2), thrust = clamp01((u - 0.2) / 0.12); st.armR = [lerp(lerp(20, -10, wind), L * 0.98, thrust), lerp(lerp(40, 20, wind), -L * 0.25, thrust)]; st.lean = 0.12 * thrust; break; }
      case 'shrug': { const sh = Math.max(0, Math.sin(Math.PI * clamp01(u / 0.9))); st.armL = [lerp(-8, -L * 0.8, sh), lerp(L * 0.85, -L * 0.25, sh)]; st.armR = [lerp(8, L * 0.8, sh), lerp(L * 0.85, -L * 0.25, sh)]; st.bob = -7 * sh; break; }
      case 'punch': { const c = u / 0.52, ph = c - Math.floor(c), wind = ph < 0.62 ? ease(ph / 0.62) : 1, hit = ph < 0.62 ? 0 : ease((ph - 0.62) / 0.38);
        const reach = target ? Math.min(Math.abs(target.x - x) / a.pup.unit - 30, L) : L; st.armR = [lerp(-L * 0.4, reach, hit), lerp(12, -L * 0.55, hit)]; st.armL = [L * 0.4, -L * 0.3]; st.lean = -0.12 * wind * (1 - hit) + 0.22 * hit; st.legL = [-12, 0]; st.legR = [16, 0]; break; }
      case 'flinch': { const f = decay(t, s0, 3); st.lean = -0.3 * f; st.armL = [8, -L * 0.95]; st.armR = [-6, -L]; break; }
      case 'cheer': st.armL = [-L * 0.3 + 10 * wv, -L * 0.95]; st.armR = [L * 0.3 - 10 * wv, -L * 0.98]; st.bob = -8 * Math.abs(Math.sin(t * 7 + seed)); break;
      case 'wave': st.armR = [L * 0.45 + L * 0.2 * wv, -L * 0.85]; break;
      case 'dance': { const bt = (t - shot.from) / (60 / (T.bpm ?? 116)), kk = Math.abs(Math.sin(Math.PI * bt)), step = Math.floor(bt) % 2;
        st.bob = -9 * kk; const knee = (on) => (on ? [legLen * 0.15 * kk, -legLen * 0.22 * kk] : [-4 * kk, 0]); st.legL = knee(step); st.legR = knee(!step);
        st.armL = { angle: Math.PI * 0.75 + 0.4 * Math.sin(Math.PI * bt), reach: 0.9 }; break; }
      case 'drink': { const c = (u % 2.6) / 2.6, lift = c < 0.25 ? ease(c / 0.25) : c < 0.62 ? 1 : c < 0.82 ? 1 - ease((c - 0.62) / 0.2) : 0, tip = c > 0.28 && c < 0.62 ? Math.sin(Math.PI * (c - 0.28) / 0.34) : 0;
        const mouth = def.face?.mouth ?? def.mouth ?? [def.shoulders[1][0] - 30, def.shoulders[1][1] - 30], sh = def.shoulders[1];
        st.armR = [lerp(30, mouth[0] - sh[0] + 22, lift), lerp(30, mouth[1] - sh[1] + 6, lift)]; st.holdTilt = -0.9 * tip; st.lean = -0.12 * tip; break; }
      case 'panic': { const ang = t * 3.2 + seed, gg = gait(t * 160 + seed * 40, { leg: legLen, stride: legLen * 1.4, lift: legLen * 0.4 }); st.x += Math.sin(ang) * 0.28; st.facing = Math.cos(ang) >= 0 ? 1 : -1;
        Object.assign(st, { legL: gg.feet[0], legR: gg.feet[1], bob: gg.bob, lean: 0.18, armL: [-L * 0.35 + 16 * wv, -L], armR: [L * 0.35 - 16 * wv, -L * 1.05], hold: {} }); break; }
      case 'cover_ears': { const head = def.face?.eyes ?? [[def.shoulders[0][0], def.shoulders[0][1] - 70], [def.shoulders[1][0], def.shoulders[1][1] - 70]];
        st.armL = [head[0][0] - def.shoulders[0][0] - 12, head[0][1] - def.shoulders[0][1] + 10]; st.armR = [head[1][0] - def.shoulders[1][0] + 12, head[1][1] - def.shoulders[1][1] + 10]; st.lean = -0.15; st.hold = {}; break; }
      case 'kneel': { const kn = clamp01(u / 0.4); st.bob = legLen * 0.4 * kn; st.lean = 0.25 * kn; st.legL = [-legLen * 0.3 * kn, 0]; st.legR = [legLen * 0.32 * kn, -6 * kn]; break; }
      case 'fall': { const kk = clamp01(u / (cur.duration ?? 1)), fl = Math.sin(t * 22); const [ex, ey] = cur.land_pos ?? [x, y];
        st.x = lerp(x, ex, kk); st.y = lerp(y, ey, kk) + Math.sin(kk * Math.PI) * (cur.arc ?? 1.6); st.spin = kk < 1 ? -kk * 7.5 : 2.5;
        st.armL = { angle: fl * 1.4, reach: 0.9 }; st.armR = { angle: -fl * 1.6 + 1, reach: 0.9 }; st.legL = { angle: kk < 1 ? fl * 1.5 + 1 : -2.6 + 0.5 * Math.sin(t * 10), reach: 0.95 }; st.legR = { angle: kk < 1 ? -fl * 1.3 + 2 : -2.1 - 0.5 * Math.sin(t * 10), reach: 0.95 }; break; }
      case 'hop': { const k = clamp01(u / (cur.duration ?? 0.45)), up = Math.sin(Math.PI * k); st.y += up * (cur.height ?? 0.35); st.armL = [-L * 0.45, -L * 0.9]; st.armR = [L * 0.45, -L * 0.92];
        st.legL = [-8, -legLen * 0.2 * up]; st.legR = [10, -legLen * 0.2 * up]; st.squash = k < 1 ? 1 + 0.06 * up : 1 - 0.1 * decay(t, s0 + (cur.duration ?? 0.45), 10); break; }
      case 'drop': { const d = cur.duration ?? 0.3, k = clamp01(u / d); st.x = lerp(from[0], to[0], k); st.y = lerp(from[1], to[1], k * k); st.lean = (cur.tilt ?? 0) * (1 - k); // gravity, then a squash on impact
        if (u >= d) st.squash = 1 - 0.12 * decay(t, s0 + d, 9); break; }
      case 'rub_hands': { const dx = (def.shoulders[1][0] - def.shoulders[0][0]) / 2, c = t * 10; st.armL = [dx - 4 + 5 * Math.cos(c), L * 0.4 + 5 * Math.sin(c)]; st.armR = [-dx + 4 - 5 * Math.cos(c), L * 0.4 - 5 * Math.sin(c)]; st.bob = -1.5 * Math.abs(Math.sin(c)); break; }
      case 'pinch_nose': case 'fan_face': { const e = def.face?.eyes ?? [def.shoulders[0], def.shoulders[1]], nx = (e[0][0] + e[e.length - 1][0]) / 2, ny = (e[0][1] + e[e.length - 1][1]) / 2 + 22; // on the nose, below the eyes
        st.armR = [nx - def.shoulders[1][0] + 12, ny - def.shoulders[1][1]]; st.lean = -0.12 * clamp01(u / 0.3);
        if (act === 'fan_face') st.armL = [nx - def.shoulders[0][0] - 26 + 14 * Math.sin(t * 22), ny - def.shoulders[0][1] + 10]; break; }
      case 'point_down': { const k = clamp01((u - 0.08) / 0.1); st.armR = { angle: lerp(-0.6, Math.PI / 2 - 0.3, ease(k)), reach: 0.98 }; st.lean = 0.06 * k; break; }
      case 'nod': st.lean = 0.07 * Math.sin(t * 4.5 + seed) ** 2; st.bob = 2 * Math.sin(t * 4.5 + seed) ** 2; break;
      case 'shake_head': st.body = [3 * Math.sin(t * 11), 0]; break;
      default: { const sway = Math.sin(t * 1.1 + seed); st.armL = [-8 - 3 * sway, L * 0.85]; st.armR = [8 + 3 * sway, L * 0.85]; } // idle: weight shift, arms settle
    }
    // talking: true (whole shot), a number (intensity), or [[at, seconds], ...]
    let talk = 0;
    if (cur.talk === true) talk = 0.85; else if (typeof cur.talk === 'number') talk = cur.talk;
    else if (Array.isArray(cur.talk)) for (const [ta, d] of cur.talk) { const t0 = at(shot, ta, delay); if (t >= t0 && t < t0 + (d ?? 0.6)) talk = 1; }
    if (act === 'talk' && cur.talk === undefined) talk = 0.85;
    const lookX = target ? Math.sign(target.x - x) * st.facing : moving ? 0.4 : 0;
    st.face = { expr: cur.expression ?? DEFAULT_EXPR[act] ?? 'neutral', talk, look: [lookX, cur.look_up ?? 0], seed };
    // the character's own recorded line: the mouth follows its loudness, and idle hands gesture on the stresses
    const si = SHOTS.indexOf(shot);
    for (const v of VOICES) { if (v.id !== a.id || v.shot !== si) continue; const t0 = at(shot, v.at), k2 = (t - t0) * v.rate;
      if (k2 >= 0 && k2 < v.env.length) { const o = v.env[Math.floor(k2)]; st.face.open = o; st.face.talk = 1;
        if (!moving && (act === 'idle' || act === 'talk')) { st.armR = [L * 0.5 + L * 0.2 * o, -L * 0.1 - L * 0.25 * o]; st.bob -= 4 * o; } } }
    if (cur.lean !== undefined) st.lean = (st.lean ?? 0) + cur.lean; // e.g. slumping over a chest
    if (act === 'shake_head' && st.face) st.face.look = [Math.sin(t * 11), 0];
    if (ch.pop_in) { const k = clamp01((t - at(shot, ch.enter_at ?? 0)) / 0.3); st.scale = k < 0.5 ? lerp(0.6, 1.15, ease(k * 2)) : lerp(1.15, 1, ease(k * 2 - 1)); } // springs in: 0.6 -> 1.15 -> 1
    if (cur.face === false) st.face = false;
    return st;
  }

  // ---------- camera ----------
  function placeCamera(shot, t, p, kick) {
    const c = shot.camera ?? {}, amt = c.amount ?? 0.7;
    let x = c.x ?? 0, y = c.y ?? -1.3, z = c.z ?? 8.5, tilt = c.roll ?? 0; // roll: a Dutch angle (rad)
    const m = c.motion ?? 'push_in';
    if (m === 'push_in') z -= amt * ease(p); else if (m === 'pull_out') z += amt * ease(p);
    else if (m === 'truck_left') x -= amt * ease(p); else if (m === 'truck_right') x += amt * ease(p);
    else if (m === 'whip_pan') { const w = 1 - ease(clamp01((t - shot.from) / 0.28)); x += (c.from_side ?? 1) * 2.2 * w; tilt = 0.06 * w; }
    let sh = 0.012; for (const s of c.shake ?? []) sh += (s.intensity ?? 0.06) * decay(t, at(shot, s.at), s.decay ?? 5);
    let fov = 53.13; for (const zp of c.zoom_punch ?? []) fov -= 4 * decay(t, at(shot, zp), 4) * (t >= at(shot, zp) ? 1 : 0);
    if (m === 'impact_shake') sh += 0.05;
    camera.fov = fov; camera.updateProjectionMatrix();
    camera.position.set(x + Math.sin(t * 0.9) * 0.025 + shake(t, sh + kick), y + Math.sin(t * 1.3) * 0.015, z); camera.lookAt(camera.position.x, camera.position.y, z - 10); camera.rotation.z = tilt;
    return [c.x ?? 0, c.y ?? -1.3, c.z ?? 8.5];
  }

  // ---------- one frame ----------
  function renderAtTime(t) {
    setPuppetTime(t);
    const i = shotAt(t), shot = SHOTS[i], p = clamp01((t - shot.from) / (shot.to - shot.from));
    scene.traverse((o) => { if (o.isMesh && o !== living.mesh) o.visible = false; });
    flashEl.style.opacity = 0;
    const sc = SC[shot.scene_id] ?? {};
    if (sc.map) living.use({ ...sc, map: sc.map, depth: sc.depthTex }); else living.mesh.visible = false;
    scene.background = new THREE.Color(sc.color ?? T.background ?? '#0b0f1a');
    let kick = 0; (shot.fx ?? []).forEach((f, j) => { kick += effect(f, t, at(shot, f.at), j); });
    const base = placeCamera(shot, t, p, kick);
    if (sc.map) living.update(t, camera, base);
    const others = {}; for (const k in POSES) delete POSES[k];
    (shot.characters ?? []).forEach((ch) => { if (ACTORS[ch.id]) others[ch.id] = { x: (ch.to_pos ?? ch.from_pos ?? [0])[0] }; });
    (shot.characters ?? []).forEach((ch) => {
      const a = ACTORS[ch.id]; if (!a) { console.warn(`Unknown cast id ${ch.id}`); return; }
      if (t < at(shot, ch.enter_at ?? 0) - 1e-6 || (ch.exit_at !== undefined && t > at(shot, ch.exit_at))) return;
      const st = actorState(a, ch, shot, t, others);
      if (a.def.hat) { // secondary motion: the hat lags the body (sampled a few frames back) and overshoots a little
        const d = 0.05, S = [1, 2, 3].map((k) => actorState(a, ch, shot, t - k * d, others));
        const ax = ((st.x - 2 * S[0].x + S[1].x) / (d * d)) * 0.5 + ((S[0].x - 2 * S[1].x + S[2].x) / (d * d)) * 0.3; // world units / s^2
        const ab = (st.bob - 2 * S[0].bob + S[1].bob) / (d * d); // px / s^2
        // gains: a walk's start/stop (~2 u/s^2) tips the hat ~0.1 rad; a dance bounce (~330 px/s^2) ~0.08 rad
        st.hatTilt = Math.max(-0.3, Math.min(0.3, -0.05 * ax * st.facing + 1.2 * ((S[1].lean ?? 0) - (st.lean ?? 0)) + 0.00025 * ab * st.facing));
        const pop = ['shock', 'scared'].includes(st.face?.expr) ? decay(t, Math.max(...[ch, ...(ch.beats ?? [])].filter((b) => ['shock', 'scared'].includes(b.expression) || ['flinch', 'panic', 'fall'].includes(b.action)).map((b) => at(shot, b.at, ch.reaction_delay ?? 0)).filter((x) => x <= t), -1e9), 7) : 0;
        st.hatLift = Math.max(0, Math.min(12, -0.006 * ab)) + 16 * pop; // jolts on hard landings; pops off the head on a shock
        // hat_pop: a beat launches the hat (height px), spinning; it lands back crooked by hat_tilt (rad) and stays that way
        const hp = [ch, ...(ch.beats ?? [])].filter((b) => b.hat_pop).map((b) => ({ t0: at(shot, b.at, ch.reaction_delay ?? 0), h: b.hat_pop, tilt: b.hat_tilt ?? 0, d: b.hat_time ?? 0.6 })).filter((b) => b.t0 <= t).at(-1);
        if (hp) { const k = (t - hp.t0) / hp.d; if (k < 1) { st.hatLift += hp.h * 4 * k * (1 - k); st.hatTilt += 0.9 * k; } else st.hatTilt += hp.tilt * (1 + 0.15 * decay(t, hp.t0 + hp.d, 8) * Math.sin((t - hp.t0 - hp.d) * 30)); }
      }
      st.tint = ch.tint ?? lightFor(sc, t, a.seed, st.x);
      a.pup.pose(st); others[ch.id] = { x: st.x }; POSES[ch.id] = { st, a };
      if (ch.shadow !== false) a.shadow(st.x, st.y + 0.02, st.z, 0.65, sc.light === 'night' ? 0.7 : 0.5);
    });
    if (CROWDS[shot.scene_id] && shot.crowd !== false) for (const m of CROWDS[shot.scene_id]) { // extras react a moment apart
      const a = ACTORS[m.id], ch = { ...m, ...(shot.crowd ?? {}), reaction_delay: (shot.crowd?.reaction_delay ?? 0.35) * hash(m.k * 7.7) };
      if (ch.action === 'walk' || ch.action === 'run') ch.to_pos = [m.from_pos[0] + (shot.crowd?.dx ?? 0), m.from_pos[1]];
      const st = actorState(a, ch, shot, t, others); st.tint = new THREE.Color(ch.tint ?? lightFor(sc, t, a.seed, st.x)).multiplyScalar(0.88);
      a.pup.pose(st); if (ch.shadow !== false) a.shadow(st.x, st.y + 0.02, st.z, 0.55, 0.4);
    }
    LABELS[i].forEach((l) => { const t0 = at(shot, l.at), until = l.until !== undefined ? at(shot, l.until) : shot.to; if (t < t0 || t > until) return;
      const kk = clamp01((t - t0) / 0.22), s = kk < 1 ? 0.3 + 0.85 * Math.sin(kk * Math.PI * 0.62) / Math.sin(Math.PI * 0.62) : 1;
      let [lx, ly] = l.pos ?? [0, 0.3], lz = l.hud ? HUD_Z : (l.z ?? 1.3);
      if (l.attach && POSES[l.attach]) { const [ax, ay, az] = anchor(POSES[l.attach], l.anchor ?? 'head'); [lx, ly] = [ax + (l.pos?.[0] ?? 0), ay + (l.pos?.[1] ?? 0)]; lz = l.z ?? az + 0.05; }
      if (l.from) { const k2 = clamp01((t - t0) / (l.dur ?? 0.45)), b = k2 < 0.7 ? (k2 / 0.7) ** 2 : 1 - 0.12 * Math.sin((k2 - 0.7) / 0.3 * Math.PI); lx += l.from[0] * (1 - b); ly += l.from[1] * (1 - b); } // drops (or slides) in under gravity, then a small bounce
      if (l.bob) ly += Math.sin(t * 3.2) * l.bob;
      show(l.m, lx, ly, lz, { s: l.from ? 1 : s, rot: l.rot ?? 0 }); });
    if (mascot && shot.mascot_expression && mascotTex[shot.mascot_expression] && (MS.place ?? 'corner-left') !== 'hidden') {
      if (mascot.material.map !== mascotTex[shot.mascot_expression]) { mascot.material.map = mascotTex[shot.mascot_expression]; mascot.userData.aspect = mascot.material.map.image.width / mascot.material.map.image.height; }
      const kk = clamp01((t - shot.from) / 0.22), s = kk < 1 ? 0.7 + 0.42 * Math.sin(kk * Math.PI * 0.75) / Math.sin(Math.PI * 0.75) : 1; // 0.7 -> 1.12 -> 1.0 spring
      const [mx, my] = PLACES[shot.mascot_place ?? MS.place ?? 'corner-left'] ?? PLACES['corner-left'];
      show(mascot, mx, my + Math.sin(t * 2.4) * 0.015, HUD_Z, { h: shot.mascot_place === 'center' ? 2.2 : MS.height ?? 1.12, s, rot: Math.sin(t * 1.7) * 0.03 });
    }
    caption(t);
    renderer.render(scene, camera);
  }

  window.__WOBBLEROOM = { renderAtTime, totalDuration: timing.length, fps: T.fps ?? 30 };
  // preview: a scrubber with play/pause in a normal browser; hidden on export (?export=true, or a driven browser)
  const exporting = navigator.webdriver || new URLSearchParams(location.search).has('export');
  let clock = () => performance.now() / 1000; // render_video.mjs drives this clock
  if (!exporting) {
    const bar = Object.assign(document.createElement('div'), { style: 'position:fixed;left:0;right:0;bottom:0;display:flex;gap:8px;align-items:center;padding:8px;background:rgba(0,0,0,.6);font:14px sans-serif;color:#fff;z-index:9' });
    const btn = Object.assign(document.createElement('button'), { textContent: 'Pause' }), range = Object.assign(document.createElement('input'), { type: 'range', min: 0, max: timing.length, step: 1 / 30, style: 'flex:1' }), label = document.createElement('span');
    bar.append(btn, range, label); document.body.append(bar);
    let playing = true, t0 = performance.now() / 1000, held = 0;
    btn.onclick = () => { playing = !playing; btn.textContent = playing ? 'Pause' : 'Play'; if (playing) t0 = performance.now() / 1000 - held; };
    range.oninput = () => { held = +range.value; t0 = performance.now() / 1000 - held; };
    clock = () => { if (playing) held = (performance.now() / 1000 - t0) % timing.length; range.value = held; label.textContent = `${held.toFixed(2)} / ${timing.length.toFixed(1)} s  shot ${shotAt(held) + 1}`; return held; };
  }
  const loop = () => { renderAtTime(clock()); requestAnimationFrame(loop); };
  loop();
  window.__ready = true;
  return window.__WOBBLEROOM;
}
