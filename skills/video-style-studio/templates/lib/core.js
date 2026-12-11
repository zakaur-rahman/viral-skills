// Shared scene helpers: maths, seeded randomness, narration timing, camera moves, word captions, particles.
// Copied into each project as lib/ (see SKILL.md step 3). Everything here is a pure function of time t.
import * as THREE from 'three';

export const ease = (x) => x * x * (3 - 2 * x);
export const clamp01 = (x) => Math.min(1, Math.max(0, x));
export const lerp = (a, b, k) => a + (b - a) * k;
export const lerp3 = (a, b, k) => [0, 1, 2].map((j) => lerp(a[j], b[j], k));
/** 0 -> 1 eased over `len` seconds starting at time `at` (e.g. a word's start). */
export const after = (t, at, len) => ease(clamp01((t - at) / len));
/** Mouth flap for talking characters. */
export const talk = (t) => 0.5 + 0.5 * Math.sin(t * 22);
/** Deterministic camera shake offset. */
export const shake = (t, a) => Math.sin(t * 47) * a + Math.sin(t * 31) * a * 0.6;
/** Seeded random generator: Math.random() would make every render different. */
export const seeded = (seed = 1) => () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;

export function canvasTex(w, h, draw) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  return t;
}

// ---------- narration timing ----------
const norm = (w) => w.toLowerCase().replace(/[^\p{L}\p{N}']/gu, '');
/**
 * Loads timings.json from narrate.mjs. Without it (no narration), uses `fallback` shots ({ from, to, text }),
 * whose words are spread evenly so captions still work. `length` = video length (last shot holds until then);
 * pass a function to derive it from the narration, e.g. (total) => total + 1 for a 1 s end hold.
 */
export async function loadTimings(fallback = [], length) {
  const res = await fetch('timings.json').catch(() => null);
  const data = res?.ok ? await res.json() : { shots: fallback, total: fallback.at(-1)?.to ?? 0 };
  for (const s of data.shots) if (!s.words?.length) { // spread words evenly over the shot
    const ws = (s.text || '').split(/\s+/).filter(Boolean), d = (s.to - s.from) / Math.max(1, ws.length);
    s.words = ws.map((w, i) => ({ w, from: s.from + i * d, to: s.from + (i + 1) * d }));
  }
  const { shots, total } = data, end = typeof length === 'function' ? length(total) : length ?? total;
  return {
    shots, total, length: end,
    /** Start time of the first word in shot i (0-based) that starts with `word`; falls back to the shot start. */
    wordTime: (i, word) => (shots[i].words.find((x) => [x.w, ...String(x.w).split(/\s+/)].some((p) => norm(p).startsWith(norm(word)))) ?? { from: shots[i].from }).from,
    /** Current shot index and its 0-1 progress. The last shot holds until the video length. */
    shotAt(t) {
      let i = shots.findIndex((s) => t < s.to); if (i === -1) i = shots.length - 1;
      const s = shots[i], to = i === shots.length - 1 ? Math.max(s.to, end) : s.to;
      return { i, p: clamp01((t - s.from) / (to - s.from)) };
    },
  };
}

// ---------- camera ----------
export function cameraRig(camera) {
  /** Place the camera: position, target, vertical fov. */
  const look = (px, py, pz, tx, ty, tz, fov = 50) => { camera.position.set(px, py, pz); camera.lookAt(tx, ty, tz); camera.fov = fov; camera.updateProjectionMatrix(); };
  /** Chained moves: keys = [[pos, target], [pos2, target2, weight2], ...]; each weight (0-1) blends toward that key. */
  const moveCam = (keys, fov = 50) => {
    let pos = keys[0][0], tgt = keys[0][1];
    for (const [p2, t2, k] of keys.slice(1)) { pos = lerp3(pos, p2, k); tgt = lerp3(tgt, t2, k); }
    look(...pos, ...tgt, fov);
  };
  return { look, moveCam };
}

// ---------- captions ----------
/**
 * Spoken-word captions, popping in. Returns update(t). Style the element in CSS.
 * group = 1: one word at a time (fast Shorts). group = 3: short phrases of up to 3 words / maxChars characters,
 * breaking after punctuation (explainer style). strip = true hides trailing punctuation.
 */
// highlight: { word: colour } paints those words (matched without case or punctuation), e.g. { drunk: '#ffd400' }.
export function wordCaptions(el, shots, { linger = 0.35, pop = 0.08, popScale = 0.18, group = 1, maxChars = 18, strip = false, highlight = null } = {}) {
  const chunks = [];
  for (const s of shots) {
    let cur = null;
    for (const w of s.words) {
      // Break on size, punctuation, or a pause in the speech (TTS word timings often drop punctuation).
      const full = cur && (cur.words.length >= group || /[.,!?;:]$/.test(cur.words.at(-1).w) || `${cur.text} ${w.w}`.length > maxChars || w.from - cur.words.at(-1).to > 0.12);
      if (!cur || full) { cur = { words: [], text: '' }; chunks.push(cur); }
      cur.words.push(w); cur.text = cur.words.map((x) => x.w).join(' ');
    }
  }
  for (const c of chunks) { c.from = c.words[0].from; c.to = c.words.at(-1).to; if (strip) c.text = c.text.replace(/[.,;:]+$/, ''); }
  return (t) => {
    let cur = null;
    for (const c of chunks) if (t >= c.from - 0.02) cur = c;
    const shown = cur && t <= cur.to + linger ? cur : null;
    if (!highlight) { if (el.textContent !== (shown?.text ?? '')) el.textContent = shown?.text ?? ''; }
    else if (el.dataset.chunk !== String(shown?.from ?? '')) {
      el.dataset.chunk = String(shown?.from ?? '');
      const esc = (s) => s.replace(/[&<>"]/g, (c) => `&#${c.charCodeAt(0)};`);
      const words = shown ? shown.text.split(' ') : [];
      el.innerHTML = words.map((w) => { const c = highlight[w.toLowerCase().replace(/[^\p{L}\p{N}]/gu, '')]; return c ? `<span style="color:${c}">${esc(w)}</span>` : esc(w); }).join(' ');
    }
    const k = shown ? clamp01((t - shown.from) / pop) : 1;
    el.style.transform = `scale(${1 + popScale - popScale * ease(k)})`;
  };
}

// ---------- particles ----------
/**
 * Instanced particles (grains, crumbs, sparks, bubbles). update(fn) calls fn(dummy, seed[5], i) per instance;
 * set dummy.position / rotation / scale. Pass `random` to share the scene's seeded stream, or `seed` for its own.
 * Frustum culling is off: three.js caches the bounds from the first frame
 * and would silently skip particles that later move elsewhere.
 */
export function particles(parent, { count, geometry, material, seed = 1, random = seeded(seed) }) {
  const mesh = new THREE.InstancedMesh(geometry, material, count);
  mesh.frustumCulled = false;
  parent.add(mesh);
  const r = random, seeds = Array.from({ length: count }, () => [r(), r(), r(), r(), r()]);
  const d = new THREE.Object3D();
  return {
    mesh, seeds,
    update(fn) {
      for (let i = 0; i < count; i++) { d.position.set(0, 0, 0); d.rotation.set(0, 0, 0); d.scale.setScalar(1); fn(d, seeds[i], i); d.updateMatrix(); mesh.setMatrixAt(i, d.matrix); }
      mesh.instanceMatrix.needsUpdate = true;
    },
  };
}
