// 2D puppets for stick-figure art: the artist's body (head, hat, coat) stays as drawn; arms and legs are live
// two-bone limbs drawn in the same ink, so figures can walk with planted feet, reach, drink, punch and react.
// Coordinates inside a puppet are the original sprite's pixels (measured with tools/measure_rig.py).
import * as THREE from 'three';

const TAU = Math.PI * 2;
export const ease = (x) => x * x * (3 - 2 * x);
const clamp = (x, a, b) => Math.min(b, Math.max(a, x));

/** Two-bone IK: root -> target with segment lengths a, b; bend = +1 / -1 picks the elbow side. Returns [elbow, hand]. */
export function ik(root, target, a, b, bend = 1) {
  const dx = target[0] - root[0], dy = target[1] - root[1];
  const d = clamp(Math.hypot(dx, dy), Math.abs(a - b) + 0.01, a + b - 0.01);
  const phi = Math.atan2(dy, dx), alpha = Math.acos(clamp((a * a + d * d - b * b) / (2 * a * d), -1, 1));
  const elbow = [root[0] + Math.cos(phi + bend * alpha) * a, root[1] + Math.sin(phi + bend * alpha) * a];
  return [elbow, [root[0] + Math.cos(phi) * d, root[1] + Math.sin(phi) * d]];
}

/**
 * Walk/run cycle driven by distance, not time, so stance feet stay planted: the body moves, the planted foot doesn't.
 * Returns foot targets (sprite px, relative to the hips' rest position), body bob (px) and an arm swing (-1..1).
 */
// Size stride and lift from the leg (stride ~1.1 x leg, lift ~0.3 x leg) so the leg reaches full extension at each end
// of the step and the thigh swings from the hip; a stride longer than the leg makes the solver clamp and only the shin moves.
export function gait(dist, { leg = 60, stride = leg * 1.1, lift = leg * 0.3, bob = leg * 0.08, run = false } = {}) {
  const feet = [0, 0.5].map((off) => {
    const c = dist / stride + off, n = Math.floor(c), f = c - n, stance = run ? 0.4 : 0.55;
    const plant = (n - off) * stride - dist + stride * 0.5; // where this foot is planted, relative to the body now
    if (f < stance) return [plant, 0];
    const u = (f - stance) / (1 - stance);
    return [plant + stride * ease(u), -lift * Math.sin(Math.PI * u)];
  });
  const c = dist / stride;
  // impact: 1 at the moment a foot plants, fading fast (drives squash and stretch on contact)
  const impact = Math.max(...[0, 0.5].map((off) => { const f = (dist / stride + off) % 1; return Math.exp(-f * 14); }));
  return { feet, bob: -bob * Math.abs(Math.cos(Math.PI * 2 * c)), swing: Math.sin(TAU * c), phase: c, impact };
}

// ---------- faces: live eyes, brows and mouth drawn over a blanked face (tools/face_rig.py) ----------
// expr -> lid (0 open .. 1 shut), pupil size, brows [inner raise, outer raise] in px (+ = up), mouth kind and opening
const EXPR = {
  neutral: { lid: 0.12, pupil: 0.46, brow: [0, 0], mouth: 'line', open: 0 },
  happy: { lid: 0, arcs: true, brow: [3, 3], mouth: 'smile', open: 0.45 },
  laugh: { lid: 0, arcs: true, brow: [5, 4], mouth: 'smile', open: 0.85 },
  angry: { lid: 0.42, angled: true, pupil: 0.5, brow: [-9, 5], mouth: 'grit', open: 0.35 },
  shout: { lid: 0.3, angled: true, pupil: 0.45, brow: [-9, 5], mouth: 'open', open: 0.9 },
  shock: { lid: 0, pupil: 0.28, brow: [9, 8], mouth: 'open', open: 0.6 },
  scared: { lid: 0, pupil: 0.3, brow: [9, -2], mouth: 'wavy', open: 0.25 },
  pain: { squeeze: true, brow: [8, -3], mouth: 'grit', open: 0.4 },
  confused: { lid: 0.1, pupil: 0.42, brow: [8, 8], browR: [-4, -2], mouth: 'wavy', open: 0 },
  smug: { lid: 0.5, pupil: 0.5, brow: [-2, 4], browR: [6, 6], mouth: 'smirk', open: 0 },
  drunk: { lid: 0.55, pupil: 0.5, brow: [4, 0], mouth: 'smile', open: 0.3 },
  sad: { lid: 0.35, pupil: 0.48, brow: [7, -5], mouth: 'frown', open: 0 },
};
let NOW = 0;
/** The scene's clock, for blinks and talking (call once per frame). */
export const setPuppetTime = (t) => { NOW = t; };
function drawFace(g, f, F, t, ink) {
  const seed = F.seed ?? f.seed ?? 0, e = EXPR[F.expr ?? 'neutral'] ?? EXPR.neutral, blinkP = 2.6 + (seed % 5) * 0.55;
  const blink = F.blink ?? (((t + seed * 1.7) % blinkP) < 0.13); // automatic blinks, a different rhythm for each figure
  const [lx, ly] = F.look ?? [0, 0];
  g.save(); g.lineCap = g.lineJoin = 'round'; g.strokeStyle = g.fillStyle = '#141414';
  if (!f.keepEyes) f.eyes.forEach(([x, y, r], i) => {
    const side = i === 0 ? -1 : 1, lw = Math.max(3, ink * 0.55);
    g.lineWidth = lw;
    if (blink || e.squeeze) { // closed: a lid line, or squeezed >< for pain
      g.beginPath(); if (e.squeeze) { const d = -side; g.moveTo(x - d * r * 0.8, y - r * 0.5); g.lineTo(x + d * r * 0.6, y); g.lineTo(x - d * r * 0.8, y + r * 0.5); } // > on the left eye, < on the right
      else { g.moveTo(x - r * 0.85, y); g.quadraticCurveTo(x, y + r * 0.35, x + r * 0.85, y); } g.stroke();
    } else if (e.arcs) { g.beginPath(); g.moveTo(x - r * 0.8, y + r * 0.2); g.quadraticCurveTo(x, y - r * 0.75, x + r * 0.8, y + r * 0.2); g.stroke(); }
    else {
      g.fillStyle = '#ffffff'; g.beginPath(); g.ellipse(x, y, r * 0.86, r, 0, 0, Math.PI * 2); g.fill(); g.stroke();
      const pr = r * (e.pupil ?? 0.45); g.fillStyle = '#141414';
      g.beginPath(); g.arc(x + lx * r * 0.42, y + ly * r * 0.35 + r * 0.08, pr, 0, Math.PI * 2); g.fill();
      g.fillStyle = '#ffffff'; g.beginPath(); g.arc(x + lx * r * 0.42 - pr * 0.35, y + ly * r * 0.35 - pr * 0.3, pr * 0.3, 0, Math.PI * 2); g.fill();
      if (e.lid > 0.02) { // upper lid in skin colour, straight or angled down toward the nose (angry)
        g.fillStyle = f.skin; g.beginPath(); const top = y - r * 1.05, cut = y - r + 2 * r * e.lid;
        g.moveTo(x - r, top); g.lineTo(x + r, top); g.lineTo(x + r, cut + (e.angled ? -side * r * 0.35 : 0)); g.lineTo(x - r, cut + (e.angled ? side * r * 0.35 : 0)); g.closePath(); g.fill();
        g.beginPath(); g.moveTo(x - r * 0.86, cut + (e.angled ? side * r * 0.35 : 0)); g.lineTo(x + r * 0.86, cut + (e.angled ? -side * r * 0.35 : 0)); g.stroke();
      }
    }
    if (f.lashes && !blink && !e.squeeze) { g.lineWidth = Math.max(2, ink * 0.4); for (const k of [0, 1]) { const a = -Math.PI / 2 + side * (0.6 + k * 0.45); g.beginPath(); g.moveTo(x + Math.cos(a) * r * 0.9, y + Math.sin(a) * r); g.lineTo(x + Math.cos(a) * r * 1.35, y + Math.sin(a) * r * 1.3); g.stroke(); } }
    // brows: [inner, outer] raise; inner end is toward the nose
    const [bi, bo] = (i === 1 && e.browR) ? e.browR : e.brow, by = y - r * 1.45, inner = x - side * r * 0.9, outer = x + side * r * 0.9;
    g.lineWidth = ink * 1.1; g.beginPath(); g.moveTo(inner, by - bi); g.lineTo(outer, by - bo); g.stroke();
  });
  // mouth: talking opens it (a flap with a little jitter), otherwise the expression's shape
  if (f.mouth) {
    const [mx, my, mw] = f.mouth, w = mw * 0.5, talk = F.talk ?? 0;
    // F.open (0..1, from a voice's loudness) drives the mouth directly; otherwise talk flaps it generically
    const flap = F.open !== undefined ? F.open : talk * (0.45 + 0.55 * Math.abs(Math.sin(t * 17 + Math.sin(t * 5.3) * 1.5)));
    const speaking = talk > 0.05 || F.open !== undefined;
    const open = Math.max(e.open, flap) * (F.mouthScale ?? 1), kind = speaking && flap > 0.05 ? (e.mouth === 'grit' || e.mouth === 'smile' ? e.mouth : 'open') : e.mouth;
    g.lineWidth = Math.max(3, ink * 0.55); g.strokeStyle = '#141414';
    if (kind === 'frown') { g.beginPath(); g.moveTo(mx - w * 0.55, my + 4); g.quadraticCurveTo(mx, my - 9, mx + w * 0.55, my + 4); g.stroke(); }
    else if (kind === 'line' || (kind === 'smirk' && open < 0.05)) { g.beginPath(); g.moveTo(mx - w * 0.55, my); g.quadraticCurveTo(mx, my + (kind === 'smirk' ? -2 : 2), mx + w * 0.55, my - (kind === 'smirk' ? 6 : 0)); g.stroke(); }
    else if (kind === 'wavy') { g.beginPath(); g.moveTo(mx - w * 0.6, my); for (let k = 1; k <= 4; k++) g.quadraticCurveTo(mx - w * 0.6 + (k - 0.5) * w * 0.3, my + (k % 2 ? -4 : 4), mx - w * 0.6 + k * w * 0.3, my); g.stroke(); }
    else { // open shapes: smile (D), open (O), grit (teeth)
      const h = Math.max(3, w * 1.1 * open), top = kind === 'smile' ? my - h * 0.15 : my - h * 0.5;
      g.fillStyle = '#6e1616'; g.beginPath();
      if (kind === 'smile') { g.moveTo(mx - w, top); g.quadraticCurveTo(mx, top - 4, mx + w, top); g.quadraticCurveTo(mx + w * 0.8, top + h * 1.4, mx, top + h * 1.3); g.quadraticCurveTo(mx - w * 0.8, top + h * 1.4, mx - w, top); }
      else g.ellipse(mx, my, w * (kind === 'grit' ? 0.85 : 0.6 + 0.2 * open), h * 0.55, 0, 0, Math.PI * 2);
      g.fill(); g.stroke();
      if (kind === 'grit') { g.fillStyle = '#ffffff'; g.fillRect(mx - w * 0.72, my - h * 0.32, w * 1.44, h * 0.64); g.beginPath(); g.moveTo(mx - w * 0.72, my); g.lineTo(mx + w * 0.72, my); g.stroke(); }
      else if (h > 8) { g.fillStyle = '#e8737f'; g.beginPath(); g.ellipse(mx, top + h * (kind === 'smile' ? 1.0 : 0.85), w * 0.35, h * 0.2, 0, 0, Math.PI * 2); g.fill(); }
    }
  }
  if (f.overlay) g.drawImage(f.overlay, 0, 0, f.overlay.lw ?? f.overlay.width, f.overlay.lh ?? f.overlay.height); // e.g. a moustache over the live mouth
  g.restore();
}

/**
 * def: { body: Image, size: [w, h], ink, shoulders: [[x,y],[x,y]], hips: [[x,y],[x,y]], arm: len, leg: len,
 *        footY: sprite y of the ground, hands: 'dot' | 'mitt', props: { name: { img, grip: [x,y], rest: angle } } }
 * height: world units for the sprite's full height. Returns { mesh, pose(state) }.
 */
export function createPuppet(scene, def, height) {
  const M = 160, [w, h] = def.size, cw = w + M * 2, ch = h + M * 2;
  const R = Math.max(1, (def.body.width ?? w) / w); // art drawn at 2x (procgen) gets a 2x canvas too
  const cv = document.createElement('canvas'); cv.width = cw * R; cv.height = ch * R;
  const g = cv.getContext('2d');
  const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace;
  const unit = height / h; // world units per sprite px
  const mat = new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false, toneMapped: false });
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(cw * unit, ch * unit), mat);
  mesh.visible = false; scene.add(mesh);
  const ink = def.ink ?? 7, hipC = [(def.hips[0][0] + def.hips[1][0]) / 2, (def.hips[0][1] + def.hips[1][1]) / 2];

  function limb(root, target, len, bend, hand) {
    const [el, end] = ik(root, target, len * 0.5, len * 0.5, bend);
    g.beginPath(); g.moveTo(...root); g.lineTo(...el); g.lineTo(...end); g.stroke();
    if (hand === 'dot') { g.beginPath(); g.arc(end[0], end[1], ink * 1.25, 0, TAU); g.fill(); }
    else if (hand === 'glove') { g.save(); g.fillStyle = '#ffffff'; g.lineWidth = ink * 0.6; g.beginPath(); g.arc(end[0], end[1], ink * 2, 0, TAU); g.fill(); g.stroke(); g.restore(); }
    return { el, end, angle: Math.atan2(end[1] - el[1], end[0] - el[0]) };
  }
  function shoe(p, dir, tilt = 0) { g.save(); g.translate(p[0] + dir * ink * 1.2, p[1] - ink * 0.6); g.rotate(tilt); g.beginPath(); g.ellipse(0, 0, ink * 2.6, ink * 1.35, 0, 0, TAU); g.fill(); g.restore(); }
  function prop(name, at, angle) {
    const p = def.props?.[name]; if (!p) return;
    g.save(); g.translate(...at); g.rotate(angle - p.rest); g.translate(-p.grip[0], -p.grip[1]); g.drawImage(p.img, 0, 0, p.img.lw ?? p.img.width, p.img.lh ?? p.img.height); g.restore();
  }

  /**
   * state: { x, y (world ground point under the hips), z, facing: 1 | -1, lean (rad, whole figure about the hips),
   *   bob (px), body: [dx, dy] (px), armL/armR/legL/legR: target [x, y] in sprite px relative to that joint's rest
   *   position, or { angle, reach } (reach 0..1 of the limb), hold: { armR: 'mug' }, holdTilt, tint, alpha, squash, spin,
   *   t (time, for blinks and talking), face: { expr, talk 0..1, look [x, y] -1..1, blink } or false for the drawn face,
   *   hatTilt (rad), hatLift (px): the hat layer, when the rig has def.hat = { line, pivot } }
   */
  function pose(s) {
    g.setTransform(R, 0, 0, R, 0, 0); g.clearRect(0, 0, cw, ch);
    g.translate(M, M);
    const lean = s.lean ?? 0, bob = s.bob ?? 0, [bdx, bdy] = s.body ?? [0, 0];
    const sq = s.squash ?? 1;
    // the whole upper body (art + shoulders) moves together: bob, offset, lean about the hips, squash on landings
    const up = (p) => {
      const x = p[0] - hipC[0], y = p[1] - hipC[1], c = Math.cos(lean), sn = Math.sin(lean);
      return [hipC[0] + (x * c - y * sn) * (2 - sq) + bdx, hipC[1] + (x * sn + y * c) * sq + bob + bdy];
    };
    g.strokeStyle = g.fillStyle = '#141414'; g.lineWidth = ink; g.lineCap = g.lineJoin = 'round';
    const target = (rest, t, len, dir) => Array.isArray(t) ? [rest[0] + t[0], rest[1] + t[1]]
      : [rest[0] + Math.cos(t?.angle ?? dir) * len * (t?.reach ?? 0.98), rest[1] + Math.sin(t?.angle ?? dir) * len * (t?.reach ?? 0.98)];
    // legs: hips follow the body bob; feet go to their targets (ground = footY)
    const hips = def.hips.map((p) => [p[0] + bdx * 0.6, p[1] + bob + bdy * 0.6]);
    // array target: offset from the resting foot; { angle, reach }: aimed from the hip (tumbles, kicks)
    const foot = (i, t) => Array.isArray(t) ? target([def.hips[i][0], def.footY], t, def.leg, Math.PI / 2) : target(hips[i], t, def.leg, Math.PI / 2);
    // two legs, or four (quadrupeds: legL2/legR2 are the back pair, drawn first); knees bend forward (-1), or
    // backward (+1) for birds, whose visible "knee" is the ankle. Feet: shoe (default), hoof, paw, claw or none.
    const legKeys = !def.leg ? [] : def.hips.length > 2 ? [[2, 'legL2'], [3, 'legR2'], [0, 'legL'], [1, 'legR']] : [[0, 'legL'], [1, 'legR']]; // objects have none
    for (const [i, key] of legKeys) {
      const ft = foot(i, s[key] ?? [0, 0]);
      if (def.legWidth) g.lineWidth = def.legWidth;
      if (def.legColor) g.strokeStyle = def.legColor;
      const L = limb(hips[i], ft, def.leg, def.legBend ?? -1, null);
      g.lineWidth = ink; g.strokeStyle = g.fillStyle = '#141414';
      const f = def.foot ?? 'shoe';
      if (f === 'shoe') shoe(L.end, s.facing ?? 1, s[key]?.toe ?? 0);
      else if (f === 'hoof' || f === 'paw') { g.beginPath(); g.ellipse(L.end[0] + 2, L.end[1] - ink * 0.5, ink * (f === 'hoof' ? 1.3 : 1.6), ink * 0.9, 0, 0, TAU); g.fill(); }
      else if (f === 'claw') { g.lineWidth = ink * 0.6; g.beginPath(); for (const a of [-0.5, 0, 0.5]) { g.moveTo(...L.end); g.lineTo(L.end[0] + Math.cos(a) * ink * 2.6, L.end[1] + Math.sin(a) * ink * 0.8); } g.moveTo(...L.end); g.lineTo(L.end[0] - ink * 1.6, L.end[1]); g.stroke(); g.lineWidth = ink; }
    }
    // back arm, body art, front arm (so a raised front hand overlaps the face, like the original drawings)
    const arm = (i, key) => {
      if (!def.arm) return; // arms drawn into the body art (e.g. hands cupped at the mouth)
      const sh = up(def.shoulders[i]);
      const rest = def.shoulders[i];
      const t = s[key] ?? { angle: Math.PI / 2 + (i === 0 ? 0.25 : -0.25), reach: 0.95 };
      const tgt = Array.isArray(t) ? [sh[0] + t[0], sh[1] + t[1]] : target(sh, t, def.arm, 0);
      const A = limb(sh, tgt, def.arm, i === 0 ? -1 : 1, s.hold?.[key] ? null : def.hands ?? 'dot');
      if (s.hold?.[key]) prop(s.hold[key], A.end, A.angle + (s.holdTilt ?? 0));
      return rest;
    };
    arm(0, 'armL');
    g.save();
    g.translate(hipC[0] + bdx, hipC[1] + bob + bdy); g.rotate(lean); g.scale(2 - sq, sq); g.translate(-hipC[0], -hipC[1]);
    const face = def.face && s.face !== false, art = face ? def.face.blank : def.body, hat = def.hat;
    if (hat) { g.save(); g.beginPath(); g.rect(-M, hat.line, w + M * 2, h + M); g.clip(); g.drawImage(art, 0, 0, w, h); g.restore(); } // body below the hat line
    else g.drawImage(art, 0, 0, w, h);
    if (face) drawFace(g, def.face, s.face ?? {}, s.t ?? NOW, ink);
    if (hat) { // the hat: its own layer, tilting about the brim and lifting (secondary motion, the shock pop)
      g.save(); g.translate(hat.pivot[0], hat.pivot[1] - (s.hatLift ?? 0)); g.rotate(s.hatTilt ?? 0); g.translate(-hat.pivot[0], -hat.pivot[1]);
      g.beginPath(); g.rect(-M, -M, w + M * 2, hat.line + M + 1); g.clip(); g.drawImage(art, 0, 0, w, h); g.restore();
    }
    g.restore();
    arm(1, 'armR');
    tex.needsUpdate = true;
    // place the plane so the hips' rest point lands on (x, y) in the world
    mesh.visible = true;
    const fx = s.facing ?? 1;
    const k = s.scale ?? 1; // scale about the feet (pop-ins)
    mesh.scale.set(fx * k, k, 1); mesh.rotation.z = s.spin ?? 0; // spin: whole-figure tumbles
    mesh.position.set(s.x - fx * ((M + hipC[0]) - cw / 2) * unit * k, s.y + ((M + def.footY) - ch / 2) * unit * k, s.z ?? 1);
    mat.color.set(s.tint ?? '#ffffff'); mat.opacity = s.alpha ?? 1;
  }
  return { mesh, pose, unit, def };
}

/** Soft contact shadow: a dark ellipse on the ground under a figure. */
export function contactShadow(scene) {
  const c = document.createElement('canvas'); c.width = 128; c.height = 64; const g = c.getContext('2d');
  const gr = g.createRadialGradient(64, 32, 4, 64, 32, 62); gr.addColorStop(0, 'rgba(0,0,0,.55)'); gr.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = gr; g.fillRect(0, 0, 128, 64);
  const t = new THREE.CanvasTexture(c);
  const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 0.32), new THREE.MeshBasicMaterial({ map: t, transparent: true, depthWrite: false }));
  m.visible = false; scene.add(m);
  return (x, y, z, width, alpha = 1) => { m.visible = true; m.position.set(x, y, z - 0.01); m.scale.set(width, width, 1); m.material.opacity = alpha; };
}
