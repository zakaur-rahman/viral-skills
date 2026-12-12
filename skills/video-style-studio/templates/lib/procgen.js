// Procedural cast: characters, animals, the host mascot and props drawn in code (no image files), returned as
// puppet rigs for lib/puppet.js and lib/stage.js. Style: round heads, bean bodies, stick limbs, thick ink outlines.
// makeCharacter(spec) -> rig def (body canvas, joints, face, hat, props). Specs are documented in references/stage.md.
const INK = '#141414', LW = 7;
// drawn at 2x so close-ups stay sharp; code draws in 1x units (the context is pre-scaled), lw/lh carry the 1x size
const RES = 2, cv = (w, h) => { const c = document.createElement('canvas'); c.width = w * RES; c.height = h * RES; c.lw = w; c.lh = h; c.getContext('2d').scale(RES, RES); return c; };
const shade = (hex, k) => { if (!/^#[0-9a-f]{6}$/i.test(hex)) return hex; const n = parseInt(hex.slice(1), 16), f = (v) => Math.max(0, Math.min(255, Math.round(v * k))); return `rgb(${f(n >> 16)},${f((n >> 8) & 255)},${f(n & 255)})`; };
const TAU = Math.PI * 2;
// fill the current path, shade its right side (light from the upper left, like the hand-drawn cast), then ink it
function paint(g, fill, x0, x1, flat = false) {
  g.fillStyle = fill; g.fill();
  if (!flat && x1 - x0 > 14) { g.save(); g.clip(); const gr = g.createLinearGradient(x0 + (x1 - x0) * 0.45, 0, x1, 0);
    gr.addColorStop(0, 'rgba(30,20,60,0)'); gr.addColorStop(1, 'rgba(30,20,60,.26)'); g.fillStyle = gr; g.fillRect(x0 - 4, -2000, x1 - x0 + 8, 6000); g.restore(); }
  g.stroke();
}
function path(g, fill, pts, close = true) { g.beginPath(); pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); if (close) g.closePath(); const xs = pts.map((p) => p[0]); paint(g, fill, Math.min(...xs), Math.max(...xs)); }
function ell(g, fill, x, y, rx, ry, rot = 0) { g.beginPath(); g.ellipse(x, y, rx, ry, rot, 0, TAU); const e = Math.max(rx, ry) * Math.abs(Math.sin(rot)) + rx * Math.abs(Math.cos(rot)); paint(g, fill, x - e, x + e); }

/**
 * Shape language: draw anything from a list of shapes, for objects the presets don't have (a ship, a machine, a sign).
 * Shapes are in px inside a box; for objects and set pieces the ground is the box's bottom edge.
 * { rect: [x, y, w, h], round }, { circle: [x, y, r] }, { ellipse: [x, y, rx, ry, rot] }, { poly: [[x, y], ...] },
 * { line: [[x, y], ...] } (stroke only), { text: "...", at: [x, y], size }; options: fill, stroke ("none" for no ink), width.
 */
export function drawShapes(g, shapes, col = (c) => c, flat = false) {
  g.lineJoin = g.lineCap = 'round';
  for (const sh of shapes ?? []) {
    g.save(); g.beginPath(); g.lineWidth = sh.width ?? LW; g.strokeStyle = col(sh.stroke && sh.stroke !== 'none' ? sh.stroke : INK);
    if (sh.text !== undefined) { g.font = `700 ${sh.size ?? 40}px Fredoka, Arial`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = col(sh.fill ?? INK); g.fillText(String(sh.text), ...(sh.at ?? [0, 0])); g.restore(); continue; }
    let x0 = 0, x1 = 0;
    if (sh.rect) { const [x, y, w, h] = sh.rect; if (sh.round) g.roundRect(x, y, w, h, sh.round); else g.rect(x, y, w, h); [x0, x1] = [x, x + w]; }
    else if (sh.circle) { const [x, y, r] = sh.circle; g.arc(x, y, r, 0, TAU); [x0, x1] = [x - r, x + r]; }
    else if (sh.ellipse) { const [x, y, rx, ry, rot = 0] = sh.ellipse; g.ellipse(x, y, rx, ry, rot, 0, TAU); [x0, x1] = [x - rx, x + rx]; }
    else if (sh.poly || sh.line) { const pts = sh.poly ?? sh.line; pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); if (sh.poly) g.closePath(); x0 = Math.min(...pts.map((p) => p[0])); x1 = Math.max(...pts.map((p) => p[0])); }
    const fill = sh.line ? 'none' : sh.fill ?? '#cccccc';
    if (fill !== 'none') { g.fillStyle = col(fill); g.fill(); if (!flat && !sh.flat && x1 - x0 > 14) { g.save(); g.clip(); const gr = g.createLinearGradient(x0 + (x1 - x0) * 0.45, 0, x1, 0); gr.addColorStop(0, 'rgba(30,20,60,0)'); gr.addColorStop(1, 'rgba(30,20,60,.24)'); g.fillStyle = gr; g.fillRect(x0 - 4, -4000, x1 - x0 + 8, 8000); g.restore(); } }
    if (sh.stroke !== 'none') g.stroke();
    g.restore();
  }
}
const SKINS = { light: '#f8c4a0', tan: '#e0a479', brown: '#a86b45', dark: '#6e4429', pale: '#fbd9c2' };

// ---------- hats: drawn around the head (hx, hy, r); everything above the hat line becomes the hat layer ----------
const HATS = {
  tricorn: (g, x, y, r, c = '#232a44') => { path(g, c, [[x - r * 1.45, y - r * 0.55], [x, y - r * 1.45], [x + r * 1.45, y - r * 0.55], [x + r * 0.6, y - r * 0.82], [x - r * 0.6, y - r * 0.82]]); g.strokeStyle = '#d8d8d8'; g.lineWidth = 5; g.beginPath(); g.moveTo(x - r * 1.3, y - r * 0.6); g.lineTo(x, y - r * 1.32); g.lineTo(x + r * 1.3, y - r * 0.6); g.stroke(); },
  bicorne: (g, x, y, r, c = '#1d2438') => { g.beginPath(); g.moveTo(x - r * 1.7, y - r * 0.55); g.quadraticCurveTo(x, y - r * 2.1, x + r * 1.7, y - r * 0.55); g.quadraticCurveTo(x, y - r * 0.85, x - r * 1.7, y - r * 0.55); g.fillStyle = c; g.fill(); g.stroke(); ell(g, '#e8c04a', x + r * 0.15, y - r * 1.1, r * 0.16, r * 0.16); },
  shako: (g, x, y, r, c = '#1e2233') => { path(g, c, [[x - r * 0.85, y - r * 0.6], [x - r * 0.75, y - r * 2.1], [x + r * 0.75, y - r * 2.1], [x + r * 0.85, y - r * 0.6]]); ell(g, '#e8c04a', x, y - r * 1.35, r * 0.24, r * 0.3); ell(g, '#111', x + r * 0.15, y - r * 0.6, r * 1.05, r * 0.16); },
  kepi: (g, x, y, r, c = '#2c3e6b') => { path(g, c, [[x - r * 0.95, y - r * 0.55], [x - r * 0.8, y - r * 1.4], [x + r * 0.85, y - r * 1.3], [x + r * 0.95, y - r * 0.55]]); ell(g, '#111', x + r * 0.45, y - r * 0.55, r * 0.75, r * 0.14); },
  top: (g, x, y, r, c = '#16161a') => { ell(g, c, x, y - r * 0.68, r * 1.35, r * 0.22); path(g, c, [[x - r * 0.75, y - r * 0.7], [x - r * 0.72, y - r * 2.2], [x + r * 0.72, y - r * 2.2], [x + r * 0.75, y - r * 0.7]]); g.fillStyle = '#7a1420'; g.fillRect(x - r * 0.74, y - r * 1.05, r * 1.48, r * 0.24); },
  crown: (g, x, y, r) => { path(g, '#f2c230', [[x - r * 0.85, y - r * 0.62], [x - r * 0.95, y - r * 1.55], [x - r * 0.45, y - r * 1.1], [x, y - r * 1.75], [x + r * 0.45, y - r * 1.1], [x + r * 0.95, y - r * 1.55], [x + r * 0.85, y - r * 0.62]]); for (const [dx, col] of [[-0.45, '#d0263b'], [0, '#2a7bd6'], [0.45, '#2fae5f']]) ell(g, col, x + r * dx, y - r * 0.85, r * 0.12, r * 0.12); },
  turban: (g, x, y, r, c = '#e0483e') => { ell(g, c, x, y - r * 0.95, r * 1.08, r * 0.78); g.strokeStyle = shade(c, 0.6); g.lineWidth = 6; for (const k of [-0.5, 0, 0.5]) { g.beginPath(); g.ellipse(x, y - r * 0.95 + k * r * 0.4, r * 1.0, r * 0.24, -0.15, Math.PI * 0.05, Math.PI * 0.95); g.stroke(); } g.strokeStyle = INK; g.lineWidth = LW; ell(g, '#2a7bd6', x, y - r * 1.05, r * 0.15, r * 0.19); },
  roman_helmet: (g, x, y, r, c = '#b8863b', plume = '#d8402f') => { // crest first (behind), then the bowl, brim and cheek guards
    g.beginPath(); g.moveTo(x - r * 0.7, y - r * 1.25); g.bezierCurveTo(x - r * 0.9, y - r * 2.6, x + r * 0.8, y - r * 2.7, x + r * 0.75, y - r * 1.25); g.closePath(); g.fillStyle = plume; g.fill(); g.stroke();
    g.strokeStyle = shade(plume, 0.65); g.lineWidth = 4; for (let k = -3; k <= 3; k++) { g.beginPath(); g.moveTo(x + k * r * 0.18, y - r * 1.35); g.lineTo(x + k * r * 0.22, y - r * 2.2 + Math.abs(k) * r * 0.08); g.stroke(); } g.strokeStyle = INK; g.lineWidth = LW;
    g.beginPath(); g.arc(x, y - r * 0.5, r * 1.05, Math.PI * 1.02, Math.PI * 1.98); g.closePath(); g.fillStyle = c; g.fill(); g.stroke();
    path(g, shade(c, 0.8), [[x - r * 1.12, y - r * 0.52], [x + r * 1.12, y - r * 0.52], [x + r * 1.05, y - r * 0.32], [x - r * 1.05, y - r * 0.32]]);
    for (const d of [-1, 1]) path(g, shade(c, 0.9), [[x + d * r * 0.92, y - r * 0.4], [x + d * r * 1.08, y - r * 0.4], [x + d * r * 1.0, y + r * 0.2], [x + d * r * 0.86, y + r * 0.1]]);
    ell(g, shade(c, 1.15), x - r * 0.95, y - r * 0.42, r * 0.12, r * 0.12); },
  viking: (g, x, y, r, c = '#8d939c') => { for (const d of [-1, 1]) { g.beginPath(); g.moveTo(x + d * r * 0.8, y - r * 0.9); g.quadraticCurveTo(x + d * r * 1.6, y - r * 1.0, x + d * r * 1.5, y - r * 2.0); g.quadraticCurveTo(x + d * r * 1.15, y - r * 1.2, x + d * r * 0.6, y - r * 1.2); g.fillStyle = '#f1e6c8'; g.fill(); g.stroke(); } g.beginPath(); g.arc(x, y - r * 0.55, r * 1.0, Math.PI, 0); g.closePath(); g.fillStyle = c; g.fill(); g.stroke(); },
  fez: (g, x, y, r, c = '#c62a2a') => { path(g, c, [[x - r * 0.62, y - r * 0.75], [x - r * 0.45, y - r * 1.65], [x + r * 0.45, y - r * 1.65], [x + r * 0.62, y - r * 0.75]]); g.beginPath(); g.moveTo(x, y - r * 1.65); g.quadraticCurveTo(x + r * 0.7, y - r * 1.6, x + r * 0.65, y - r * 1.0); g.stroke(); },
  cap: (g, x, y, r, c = '#6b5a45') => { g.beginPath(); g.arc(x, y - r * 0.55, r * 0.98, Math.PI, 0); g.closePath(); g.fillStyle = c; g.fill(); g.stroke(); ell(g, shade(c, 0.8), x + r * 0.55, y - r * 0.55, r * 0.65, r * 0.15); },
  straw: (g, x, y, r) => { ell(g, '#e2c172', x, y - r * 0.6, r * 1.75, r * 0.3); path(g, '#e2c172', [[x - r * 0.8, y - r * 0.65], [x - r * 0.72, y - r * 1.55], [x + r * 0.72, y - r * 1.55], [x + r * 0.8, y - r * 0.65]]); g.fillStyle = '#b0402a'; g.fillRect(x - r * 0.78, y - r * 0.95, r * 1.56, r * 0.22); },
  pickelhaube: (g, x, y, r) => { g.beginPath(); g.arc(x, y - r * 0.55, r * 0.98, Math.PI, 0); g.closePath(); g.fillStyle = '#1b1b1b'; g.fill(); g.stroke(); path(g, '#e8c04a', [[x - r * 0.18, y - r * 1.45], [x, y - r * 2.1], [x + r * 0.18, y - r * 1.45]]); ell(g, '#e8c04a', x, y - r * 1.0, r * 0.28, r * 0.22); },
  bowler: (g, x, y, r) => { ell(g, '#16161a', x, y - r * 0.62, r * 1.25, r * 0.2); g.beginPath(); g.arc(x, y - r * 0.7, r * 0.82, Math.PI, 0); g.closePath(); g.fillStyle = '#16161a'; g.fill(); g.stroke(); },
  hood: (g, x, y, r, c = '#6b4a35') => { g.beginPath(); g.arc(x, y - r * 0.1, r * 1.22, Math.PI * 0.92, Math.PI * 2.08); g.lineTo(x + r * 1.05, y + r * 0.6); g.lineTo(x - r * 1.05, y + r * 0.6); g.closePath(); g.fillStyle = c; g.fill(); g.stroke(); },
  laurel: (g, x, y, r, c = '#f5c518') => { for (const d of [-1, 1]) for (let k = 0; k < 7; k++) { const a = -Math.PI / 2 + d * (0.12 + k * 0.22); ell(g, k % 2 ? c : shade(c, 0.85), x + Math.cos(a) * r * 1.06, y - r * 0.05 + Math.sin(a) * r * 1.02, r * 0.3, r * 0.14, a + d * 1.2); } ell(g, '#d0263b', x, y - r * 1.12, r * 0.12, r * 0.12); },
  headband: (g, x, y, r, c = '#d0263b') => { g.fillStyle = c; g.beginPath(); g.rect(x - r * 0.98, y - r * 0.72, r * 1.96, r * 0.26); g.fill(); g.stroke(); },
};
const HAIR = {
  short: (g, x, y, r, c) => { g.beginPath(); g.arc(x, y - r * 0.05, r * 1.02, Math.PI * 1.05, Math.PI * 1.95); g.quadraticCurveTo(x + r * 0.3, y - r * 0.5, x - r * 0.95, y - r * 0.3); g.closePath(); g.fillStyle = c; g.fill(); g.stroke(); },
  long: (g, x, y, r, c) => { g.beginPath(); g.arc(x, y, r * 1.08, Math.PI * 0.9, Math.PI * 2.1); g.lineTo(x + r * 1.05, y + r * 0.9); g.lineTo(x + r * 0.75, y + r * 0.9); g.lineTo(x + r * 0.8, y - r * 0.3); g.lineTo(x - r * 0.8, y - r * 0.3); g.lineTo(x - r * 0.75, y + r * 0.9); g.lineTo(x - r * 1.05, y + r * 0.9); g.closePath(); g.fillStyle = c; g.fill(); g.stroke(); },
  tufts: (g, x, y, r, c) => { for (const d of [-1, 1]) path(g, c, [[x + d * r * 0.95, y - r * 0.25], [x + d * r * 1.15, y + r * 0.05], [x + d * r * 0.98, y + r * 0.35]]); },
  spiky: (g, x, y, r, c) => { const pts = [[x - r * 0.98, y - r * 0.1]]; for (let k = 0; k <= 6; k++) { const a = Math.PI * (1.05 + k * 0.15); pts.push([x + Math.cos(a) * r * 1.35, y + Math.sin(a) * r * 1.35 - r * 0.05], [x + Math.cos(a + 0.075) * r * 0.95, y + Math.sin(a + 0.075) * r * 0.95]); } pts.push([x + r * 0.98, y - r * 0.1]); path(g, c, pts); },
  curly: (g, x, y, r, c) => { for (let k = 0; k <= 8; k++) { const a = Math.PI * (1.0 + k * 0.125); ell(g, c, x + Math.cos(a) * r * 0.95, y + Math.sin(a) * r * 0.95, r * 0.3, r * 0.3); } },
  mohawk: (g, x, y, r, c) => path(g, c, [[x - r * 0.18, y - r * 0.92], [x - r * 0.1, y - r * 1.55], [x + r * 0.05, y - r * 1.3], [x + r * 0.15, y - r * 1.6], [x + r * 0.22, y - r * 0.9]]),
};
// hair drawn behind the head
const HAIR_BACK = {
  long: (g, x, y, r, c) => path(g, c, [[x - r * 1.08, y - r * 0.2], [x - r * 1.12, y + r * 1.0], [x + r * 1.12, y + r * 1.0], [x + r * 1.08, y - r * 0.2]]),
  bun: (g, x, y, r, c) => ell(g, c, x - r * 0.15, y - r * 1.05, r * 0.42, r * 0.38),
  ponytail: (g, x, y, r, c) => path(g, c, [[x - r * 0.8, y - r * 0.6], [x - r * 1.5, y + r * 0.2], [x - r * 1.3, y + r * 0.9], [x - r * 0.95, y + r * 0.1]]),
};

// ---------- outfits on the bean body (torso centre cx, cy; half sizes rx, ry) ----------
function outfit(g, o, s, cx, cy, rx, ry) {
  const c = s.color ?? '#3f6fb5', trim = s.trim ?? '#e8c04a';
  if (s.cape) { path(g, s.capeColor ?? '#a52a2a', [[cx - rx * 0.9, cy - ry * 0.75], [cx + rx * 0.9, cy - ry * 0.75], [cx + rx * 1.5, cy + ry * 1.45], [cx - rx * 1.5, cy + ry * 1.45]]); }
  const long = { coat: 1.45, uniform: 1.35, robe: 2.0, dress: 1.9 }[o];
  if (long) path(g, o === 'uniform' ? c : c, [[cx - rx * 0.95, cy - ry * 0.55], [cx + rx * 0.95, cy - ry * 0.55], [cx + rx * (o === 'dress' ? 1.45 : 1.05), cy + ry * long], [cx - rx * (o === 'dress' ? 1.45 : 1.05), cy + ry * long]]);
  ell(g, o === 'toga' ? '#f4f1e8' : o === 'armor' ? '#9aa3ad' : o === 'tshirt' ? c : c, cx, cy, rx, ry);
  g.fillStyle = 'rgba(255,255,255,.16)'; g.beginPath(); g.ellipse(cx - rx * 0.35, cy - ry * 0.2, rx * 0.3, ry * 0.55, -0.2, 0, Math.PI * 2); g.fill();
  if (o === 'uniform') { g.strokeStyle = '#f2f2f2'; g.lineWidth = 11; g.beginPath(); g.moveTo(cx - rx * 0.8, cy - ry * 0.6); g.lineTo(cx + rx * 0.75, cy + ry * 0.75); g.moveTo(cx + rx * 0.8, cy - ry * 0.6); g.lineTo(cx - rx * 0.75, cy + ry * 0.75); g.stroke(); g.strokeStyle = INK; g.lineWidth = LW; }
  if (o === 'coat' || o === 'uniform' || o === 'vest') { g.fillStyle = trim; for (const k of [-0.35, 0, 0.35]) { g.beginPath(); g.arc(cx, cy + ry * k, 5, 0, Math.PI * 2); g.fill(); } }
  if (o === 'vest') { path(g, s.trim ?? '#7a4a2a', [[cx - rx * 0.95, cy - ry * 0.5], [cx - rx * 0.2, cy - ry * 0.6], [cx - rx * 0.25, cy + ry * 0.8], [cx - rx * 0.9, cy + ry * 0.55]]); path(g, s.trim ?? '#7a4a2a', [[cx + rx * 0.95, cy - ry * 0.5], [cx + rx * 0.2, cy - ry * 0.6], [cx + rx * 0.25, cy + ry * 0.8], [cx + rx * 0.9, cy + ry * 0.55]]); }
  if (o === 'toga') { g.strokeStyle = s.color ?? '#b02a3a'; g.lineWidth = 16; g.beginPath(); g.moveTo(cx - rx * 0.7, cy - ry * 0.75); g.lineTo(cx + rx * 0.8, cy + ry * 0.6); g.stroke(); g.strokeStyle = INK; g.lineWidth = LW; }
  if (o === 'armor') { g.lineWidth = 4; for (const k of [-0.3, 0.1, 0.5]) { g.beginPath(); g.moveTo(cx - rx * 0.85, cy + ry * k); g.quadraticCurveTo(cx, cy + ry * (k + 0.15), cx + rx * 0.85, cy + ry * k); g.stroke(); } g.lineWidth = LW; }
  if (o === 'tshirt') { for (const d of [-1, 1]) path(g, c, [[cx + d * rx * 0.75, cy - ry * 0.75], [cx + d * rx * 1.35, cy - ry * 0.45], [cx + d * rx * 1.15, cy - ry * 0.1], [cx + d * rx * 0.85, cy - ry * 0.3]]); path(g, s.pants ?? '#f07a5a', [[cx - rx * 0.85, cy + ry * 0.55], [cx + rx * 0.85, cy + ry * 0.55], [cx + rx * 0.8, cy + ry * 1.12], [cx + rx * 0.08, cy + ry * 1.12], [cx, cy + ry * 0.85], [cx - rx * 0.08, cy + ry * 1.12], [cx - rx * 0.8, cy + ry * 1.12]]); }
  if (s.belt) { g.fillStyle = '#4a3020'; g.fillRect(cx - rx * 0.95, cy + ry * 0.35, rx * 1.9, 12); g.strokeRect(cx - rx * 0.95, cy + ry * 0.35, rx * 1.9, 12); }
  if (s.medals) for (const [k, col] of [[0.25, '#e8c04a'], [0.45, '#c0c0c0']]) { g.fillStyle = '#b0302a'; g.fillRect(cx + rx * k, cy - ry * 0.4, 10, 14); g.fillStyle = col; g.beginPath(); g.arc(cx + rx * k + 5, cy - ry * 0.4 + 20, 7, 0, Math.PI * 2); g.fill(); g.stroke(); }
  if (s.badge) { g.fillStyle = s.badge; g.beginPath(); g.arc(cx + rx * 0.45, cy - ry * 0.3, 9, 0, Math.PI * 2); g.fill(); g.stroke(); }
}

// ---------- humans and the host ----------
// builds: torso half width / half height, head radius, torso centre y (the ground is y 352)
const BUILDS = { average: [44, 56, 46, 212], thin: [35, 58, 44, 210], stout: [58, 56, 47, 216], tall: [41, 64, 44, 200], big: [62, 66, 49, 206], kid: [37, 42, 52, 240] };
function human(s) {
  const W = 300, H = 380, mascot = s.kind === 'mascot', o = s.outfit ?? (mascot ? 'tshirt' : 'shirt');
  const [rx, ry, r, cy] = mascot ? [44, 50, 54, 222] : BUILDS[s.build] ?? BUILDS.average;
  const hx = 150, cx = 150, hy = mascot ? 108 : Math.round(cy - ry - r * 0.95);
  const c = cv(W, H), g = c.getContext('2d'); g.lineJoin = g.lineCap = 'round'; g.strokeStyle = INK; g.lineWidth = LW;
  const skin = SKINS[s.skin] ?? s.skin ?? (mascot ? '#f6c48f' : SKINS.light), hairC = s.hairColor ?? (mascot ? '#6b4226' : '#4a3020');
  outfit(g, o, { ...s, color: s.color ?? (mascot ? '#2fa7a0' : undefined) }, cx, cy, rx, ry);
  // collar at the neck
  if (['shirt', 'coat', 'vest'].includes(o)) path(g, s.collar ?? '#f4f1e8', [[cx - r * 0.42, cy - ry * 0.95], [cx, cy - ry * 0.55], [cx + r * 0.42, cy - ry * 0.95]]);
  if (o === 'uniform') path(g, s.trim ?? '#c83a2a', [[cx - r * 0.45, cy - ry * 1.0], [cx + r * 0.45, cy - ry * 1.0], [cx + r * 0.4, cy - ry * 0.78], [cx - r * 0.4, cy - ry * 0.78]]);
  if (o === 'uniform' && s.epaulettes !== false) for (const d of [-1, 1]) ell(g, '#e8c04a', cx + d * rx * 0.86, cy - ry * 0.78, 15, 8, d * 0.25);
  const hair = s.hair ?? (mascot ? null : 'short');
  if (HAIR_BACK[hair] && hair !== 'bald') HAIR_BACK[hair](g, hx, hy, r, hairC);
  for (const d of [-1, 1]) ell(g, skin, hx + d * r * 0.97, hy + r * 0.1, r * 0.17, r * 0.24); // ears
  ell(g, skin, hx, hy, r, r); // head
  const front = ['long', 'bun', 'ponytail'].includes(hair) ? 'short' : hair; // the fringe on top of the head
  if (HAIR[front] && !(s.hat && ['short', 'spiky', 'mohawk'].includes(front))) HAIR[front](g, hx, hy, r, hairC);
  if (s.hat && hair && hair !== 'bald') for (const d of [-1, 1]) path(g, hairC, [[hx + d * r * 0.92, hy - r * 0.45], [hx + d * r * 1.02, hy + r * 0.05], [hx + d * r * 0.8, hy - r * 0.1]]); // sideburns under a hat
  if (mascot) HAIR.tufts(g, hx, hy, r, hairC);
  g.fillStyle = 'rgba(240,120,110,.35)'; for (const d of [-1, 1]) { g.beginPath(); g.ellipse(hx + d * r * 0.55, hy + r * 0.38, r * 0.16, r * 0.1, 0, 0, TAU); g.fill(); } // cheeks
  if (s.beard) { g.beginPath(); g.moveTo(hx - r * 0.85, hy + r * 0.2); g.quadraticCurveTo(hx, hy + r * (s.beard === 'goatee' ? 1.25 : 1.55), hx + r * 0.85, hy + r * 0.2); g.quadraticCurveTo(hx, hy + r * 0.75, hx - r * 0.85, hy + r * 0.2); paint(g, hairC, hx - r * 0.85, hx + r * 0.85); }
  const nose = s.nose ?? (mascot || s.build === 'kid' ? 'none' : 'button');
  if (nose === 'button' || nose === 'big') { g.lineWidth = 4; ell(g, shade(skin, 0.9), hx + r * 0.06, hy + r * 0.3, r * (nose === 'big' ? 0.22 : 0.12), r * (nose === 'big' ? 0.17 : 0.09)); g.lineWidth = LW; }
  else if (nose === 'long') { g.lineWidth = 4; g.beginPath(); g.moveTo(hx + r * 0.02, hy + r * 0.08); g.quadraticCurveTo(hx + r * 0.38, hy + r * 0.42, hx + r * 0.02, hy + r * 0.4); g.stroke(); g.lineWidth = LW; }
  const hat = mascot ? 'roman_helmet' : s.hat;
  if (hat && HATS[hat]) HATS[hat](g, hx, hy, r, s.hatColor, s.plume);
  // over the live face: moustache, glasses
  let overlay = null;
  if (s.mustache || s.glasses) { overlay = cv(W, H); const v = overlay.getContext('2d'); v.lineJoin = v.lineCap = 'round'; v.strokeStyle = INK;
    if (s.mustache) { v.lineWidth = 5; v.fillStyle = hairC; for (const d of [-1, 1]) { v.beginPath(); v.moveTo(hx, hy + r * 0.38); v.quadraticCurveTo(hx + d * r * 0.4, hy + r * 0.22, hx + d * r * (s.mustache === 'curly' ? 0.85 : 0.6), hy + r * (s.mustache === 'curly' ? 0.2 : 0.5)); v.quadraticCurveTo(hx + d * r * 0.4, hy + r * 0.58, hx, hy + r * 0.48); v.fill(); v.stroke(); } }
    if (s.glasses) { v.lineWidth = 4; for (const d of [-1, 1]) { v.beginPath(); v.arc(hx + d * r * 0.36, hy - r * 0.04, r * 0.3, 0, TAU); v.stroke(); } v.beginPath(); v.moveTo(hx - r * 0.06, hy - r * 0.06); v.lineTo(hx + r * 0.06, hy - r * 0.06); v.stroke(); } }
  const eyeR = mascot ? 16 : s.build === 'kid' ? 14 : 12.5, hip = cy + ry * 0.82;
  return {
    size: [W, H], ink: LW, body: c, shoulders: [[cx - rx * 0.86, cy - ry * 0.75], [cx + rx * 0.86, cy - ry * 0.75]], hips: [[cx - 12, hip], [cx + 12, hip]],
    arm: mascot ? 70 : Math.round(Math.min(90, Math.max(58, ry * 1.38))), leg: Math.round((352 - hip) * 1.12), footY: 352, hands: s.gloves ? 'glove' : 'dot',
    face: { blank: c, skin, eyes: [[hx - r * 0.36, hy - r * 0.02, eyeR], [hx + r * 0.36, hy - r * 0.06, eyeR * 0.96]], mouth: [hx + 2, hy + r * 0.62, mascot ? 40 : 30], overlay, lashes: s.lashes ?? o === 'dress' },
    hat: hat && HATS[hat] ? { line: Math.round(hy - r * 0.5 + (hat === 'turban' ? 0 : 4)), pivot: [hx, Math.round(hy - r * 0.5)] } : undefined,
    mouth: [hx + 2, hy + r * 0.62],
  };
}

// ---------- objects: anything drawn with the shape language, moved and acted like a character (a ship, a cart, a talking cannon) ----------
function object(s) {
  const [w, h] = s.size ?? [300, 200], c = cv(w, h + 6), g = c.getContext('2d'); drawShapes(g, s.shapes);
  const def = { size: [w, h + 6], ink: LW, body: c, shoulders: [[w / 2, h / 2], [w / 2, h / 2]], hips: [[w / 2, h], [w / 2, h]], arm: 0, leg: 0, footY: h, mouth: s.mouth };
  if (s.eyes) def.face = { blank: c, skin: s.skin ?? '#cccccc', eyes: s.eyes, mouth: s.mouth ?? null };
  return def;
}

// ---------- animals: birds (two legs, knees backward) and four-legged animals ----------
const ANIMALS = {
  emu: { kind: 'bird', body: '#5e4632', neck: '#7f93a8', legs: '#7a6655', scale: 1.0 },
  ostrich: { kind: 'bird', body: '#2a2622', neck: '#e9b8a0', legs: '#e9b8a0' },
  chicken: { kind: 'bird', body: '#f4f1e8', neck: '#f4f1e8', legs: '#e8a52a', comb: true, short: true },
  horse: { kind: 'quad', body: '#9a6a3e', mane: '#3a2618', foot: 'hoof', long: true },
  cow: { kind: 'quad', body: '#f4f1e8', spots: '#2a2622', foot: 'hoof' },
  pig: { kind: 'quad', body: '#f4a7b5', foot: 'hoof', short: true, snout: true },
  dog: { kind: 'quad', body: '#c48a4a', foot: 'paw', ears: true },
  cat: { kind: 'quad', body: '#8a8f99', foot: 'paw', ears: true, short: true, tail: 'up' },
};
function bird(s, a) {
  const W = 300, H = 380, c = cv(W, H), g = c.getContext('2d'); g.lineJoin = g.lineCap = 'round'; g.strokeStyle = INK; g.lineWidth = LW;
  const by = a.short ? 250 : 200, hx = a.short ? 200 : 222, hy = a.short ? 175 : 70;
  // neck behind the body, then the shaggy body, then the head with beak
  g.lineWidth = a.short ? 30 : 22; g.strokeStyle = INK; g.beginPath(); g.moveTo(190, by - 20); g.quadraticCurveTo(235, (by + hy) / 2, hx, hy); g.stroke();
  g.lineWidth = a.short ? 22 : 14; g.strokeStyle = s.color2 ?? a.neck; g.stroke(); g.strokeStyle = INK; g.lineWidth = LW;
  ell(g, s.color ?? a.body, 150, by, a.short ? 62 : 74, a.short ? 48 : 52, -0.1);
  g.strokeStyle = shade(s.color ?? a.body, 0.65); g.lineWidth = 4; for (let k = 0; k < 14; k++) { const x = 95 + (k % 7) * 18, y = by - 25 + Math.floor(k / 7) * 26; g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + 6, y + 12, x - 4, y + 22); g.stroke(); } g.strokeStyle = INK; g.lineWidth = LW;
  ell(g, s.color2 ?? a.neck, hx, hy, 20, 18);
  path(g, '#e8b050', [[hx + 16, hy - 4], [hx + 42, hy + 2], [hx + 16, hy + 9]]);
  if (a.comb) path(g, '#d0263b', [[hx - 14, hy - 14], [hx - 8, hy - 30], [hx, hy - 18], [hx + 6, hy - 32], [hx + 12, hy - 16]]);
  const hip = by + (a.short ? 30 : 32);
  return { size: [W, H], ink: LW, body: c, shoulders: [[150, by], [150, by]], hips: [[140, hip], [160, hip]], arm: 0, leg: Math.round((352 - hip) * 1.1), footY: 352,
    legBend: 1, foot: 'claw', legWidth: 9, legColor: s.legColor ?? a.legs,
    face: { blank: c, skin: s.color2 ?? a.neck, eyes: [[hx + 4, hy - 4, 8]], mouth: null }, mouth: [hx + 30, hy + 3] };
}
function quad(s, a) {
  const W = 420, H = 340, c = cv(W, H), g = c.getContext('2d'); g.lineJoin = g.lineCap = 'round'; g.strokeStyle = INK; g.lineWidth = LW;
  const col = s.color ?? a.body, by = a.short ? 190 : 168, rx = a.short ? 95 : 120, hx = a.long ? 345 : 320, hy = a.long ? 92 : 130;
  // tail, neck, body, head
  g.lineWidth = 9; g.beginPath(); g.moveTo(210 - rx + 10, by - 10); g.quadraticCurveTo(210 - rx - 35, by + (a.tail === 'up' ? -70 : 10), 210 - rx - 25, by + (a.tail === 'up' ? -95 : 50)); g.stroke(); g.lineWidth = LW;
  if (a.long) path(g, col, [[255, by - 35], [hx - 25, hy - 10], [hx + 5, hy + 25], [285, by + 10]]);
  ell(g, col, 210, by, rx, a.short ? 62 : 55);
  if (a.spots) { g.fillStyle = a.spots; for (const [x, y, r] of [[170, by - 10, 22], [240, by + 15, 16], [200, by + 25, 12]]) { g.beginPath(); g.ellipse(x, y, r, r * 0.8, 0.3, 0, Math.PI * 2); g.fill(); } }
  if (a.mane) { g.strokeStyle = a.mane; g.lineWidth = 12; g.beginPath(); g.moveTo(262, by - 40); g.quadraticCurveTo(300, hy, hx - 20, hy - 18); g.stroke(); g.strokeStyle = INK; g.lineWidth = LW; }
  ell(g, col, hx, hy, a.long ? 34 : 40, a.long ? 26 : 34, a.long ? 0.5 : 0);
  if (a.long) ell(g, shade(col, 0.85), hx + 26, hy + 18, 20, 15, 0.5);
  if (a.snout) ell(g, shade(col, 0.88), hx + 34, hy + 6, 14, 12);
  if (a.ears) for (const d of [-1, 1]) path(g, shade(col, 0.8), [[hx - 14 + d * 12, hy - 26], [hx - 6 + d * 20, hy - 56], [hx + 6 + d * 12, hy - 28]]);
  else for (const d of [0, 1]) path(g, col, [[hx - 18 + d * 14, hy - 22], [hx - 14 + d * 14, hy - 44], [hx - 4 + d * 14, hy - 24]]);
  const hipY = by + 35;
  return { size: [W, H], ink: LW, body: c, shoulders: [[hx, hy], [hx, hy]], hips: [[275, hipY], [255, hipY + 3], [150, hipY], [130, hipY + 3]], arm: 0,
    leg: Math.round((318 - hipY) * 1.08), footY: 318, foot: a.foot, legWidth: a.long ? 15 : 13, legColor: shade(col, 0.9),
    face: { blank: c, skin: col, eyes: [[hx + (a.long ? 8 : 6), hy - 6, 8]], mouth: [hx + (a.long ? 30 : 24), hy + (a.long ? 22 : 18), 16] }, mouth: [hx + 26, hy + 20], quad: true };
}

// ---------- props held in a hand: drawn so the forearm points right (rest 0), grip = where the hand closes ----------
const PROPS = {
  mug: () => { const c = cv(90, 96), g = c.getContext('2d'); g.lineWidth = 5; g.strokeStyle = INK; g.lineJoin = 'round'; g.beginPath(); g.arc(28, 52, 14, Math.PI * 0.5, Math.PI * 1.5); g.stroke(); path(g, '#9c6a3a', [[34, 22], [82, 22], [78, 90], [38, 90]]); g.fillStyle = '#5e3c1c'; for (const x of [46, 58, 70]) g.fillRect(x, 26, 4, 60); for (const [x, y, r] of [[42, 18, 10], [56, 13, 12], [72, 18, 10]]) ell(g, '#fffaf0', x, y, r, r * 0.8); return { img: c, grip: [24, 52], rest: 0 }; },
  cup: () => { const c = cv(70, 70), g = c.getContext('2d'); g.lineWidth = 5; g.strokeStyle = INK; path(g, '#d8d2c6', [[16, 12], [62, 12], [58, 64], [20, 64]]); return { img: c, grip: [16, 38], rest: 0 }; },
  musket: () => { const c = cv(250, 50), g = c.getContext('2d'); g.lineWidth = 5; g.strokeStyle = INK; path(g, '#7a4a22', [[0, 22], [70, 18], [110, 26], [110, 36], [60, 40], [0, 40]]); g.fillStyle = '#3a3a3a'; g.fillRect(100, 22, 148, 9); g.strokeRect(100, 22, 148, 9); return { img: c, grip: [80, 30], rest: 0 }; },
  sword: () => { const c = cv(200, 50), g = c.getContext('2d'); g.lineWidth = 5; g.strokeStyle = INK; path(g, '#d9dde3', [[60, 19], [190, 23], [196, 25], [190, 28], [60, 31]]); path(g, '#e8c04a', [[50, 8], [60, 8], [60, 42], [50, 42]]); path(g, '#5a3a1a', [[22, 19], [50, 19], [50, 31], [22, 31]]); return { img: c, grip: [36, 25], rest: 0 }; },
  spear: () => { const c = cv(300, 40), g = c.getContext('2d'); g.lineWidth = 5; g.strokeStyle = INK; path(g, '#8a5a2a', [[0, 17], [255, 17], [255, 23], [0, 23]]); path(g, '#c8ccd2', [[252, 8], [298, 20], [252, 32]]); return { img: c, grip: [110, 20], rest: 0 }; },
  flag: (o = {}) => { const c = cv(170, 210), g = c.getContext('2d'); g.lineWidth = 5; g.strokeStyle = INK; path(g, '#6b4a2a', [[16, 204], [16, 6], [24, 6], [24, 204]]); path(g, o.color ?? '#d0263b', [[24, 10], [160, 30], [24, 74]]); return { img: c, grip: [20, 120], rest: 0 }; },
  torch: () => { const c = cv(70, 170), g = c.getContext('2d'); g.lineWidth = 5; g.strokeStyle = INK; path(g, '#6b4a2a', [[29, 166], [27, 50], [43, 50], [41, 166]]); path(g, '#ffb030', [[35, 4], [58, 40], [48, 58], [22, 58], [12, 40]]); path(g, '#fff1a0', [[35, 24], [46, 44], [24, 44]]); return { img: c, grip: [35, 120], rest: 0 }; },
  scroll: () => { const c = cv(120, 90), g = c.getContext('2d'); g.lineWidth = 5; g.strokeStyle = INK; path(g, '#f3e6c4', [[22, 14], [108, 14], [108, 80], [22, 80]]); g.fillStyle = '#8a7a5a'; for (let y = 30; y < 72; y += 12) g.fillRect(34, y, 62, 4); ell(g, '#e0cfa0', 22, 47, 10, 36); return { img: c, grip: [18, 47], rest: 0 }; },
  bag: () => { const c = cv(100, 100), g = c.getContext('2d'); g.lineWidth = 5; g.strokeStyle = INK; ell(g, '#b08a4a', 50, 62, 36, 32); path(g, '#9a7438', [[38, 22], [62, 22], [58, 34], [42, 34]]); g.fillStyle = '#5a4020'; g.font = '900 30px Arial'; g.textAlign = 'center'; g.fillText('$', 50, 74); return { img: c, grip: [50, 22], rest: 0 }; },
  shield: (o = {}) => { const c = cv(130, 150), g = c.getContext('2d'); g.lineWidth = 6; g.strokeStyle = INK; path(g, o.color ?? '#b02a2a', [[14, 14], [116, 14], [116, 70], [65, 140], [14, 70]]); ell(g, '#e8c04a', 65, 60, 14, 14); return { img: c, grip: [65, 60], rest: 0 }; },
  staff: () => { const c = cv(40, 280), g = c.getContext('2d'); g.lineWidth = 5; g.strokeStyle = INK; path(g, '#7a5a3a', [[16, 276], [14, 14], [26, 14], [24, 276]]); ell(g, '#7a5a3a', 20, 14, 12, 12); return { img: c, grip: [20, 150], rest: 0 }; },
  bottle: () => { const c = cv(60, 130), g = c.getContext('2d'); g.lineWidth = 5; g.strokeStyle = INK; path(g, '#3f8a4a', [[18, 50], [24, 34], [24, 8], [36, 8], [36, 34], [42, 50], [42, 124], [18, 124]]); g.fillStyle = '#f3e6c4'; g.fillRect(20, 70, 20, 26); return { img: c, grip: [30, 100], rest: 0 }; },
  telescope: () => { const c = cv(170, 44), g = c.getContext('2d'); g.lineWidth = 5; g.strokeStyle = INK; path(g, '#b8863b', [[10, 14], [90, 16], [90, 30], [10, 32]]); path(g, '#8a6428', [[90, 12], [165, 10], [165, 34], [90, 32]]); return { img: c, grip: [40, 23], rest: 0 }; },
  pitchfork: () => { const c = cv(70, 290), g = c.getContext('2d'); g.lineWidth = 5; g.strokeStyle = INK; path(g, '#8a5a2a', [[31, 286], [31, 60], [39, 60], [39, 286]]); g.lineWidth = 6; g.beginPath(); for (const x of [14, 35, 56]) { g.moveTo(x, 6); g.lineTo(x, 60); } g.moveTo(14, 60); g.lineTo(56, 60); g.stroke(); return { img: c, grip: [35, 190], rest: 0 }; },
  machine_gun: () => { const c = cv(270, 90), g = c.getContext('2d'); g.lineWidth = 5; g.strokeStyle = INK; path(g, '#6b4a2a', [[0, 34], [60, 30], [70, 56], [0, 62]]); path(g, '#3a3d42', [[60, 22], [200, 22], [200, 48], [60, 48]]); g.fillStyle = '#26282c'; g.fillRect(200, 30, 66, 10); g.strokeRect(200, 30, 66, 10); ell(g, '#3a3d42', 120, 14, 30, 12); path(g, '#3a3d42', [[95, 48], [110, 48], [104, 84], [92, 84]]); return { img: c, grip: [62, 44], rest: 0 }; },
  pistol: () => { const c = cv(110, 70), g = c.getContext('2d'); g.lineWidth = 5; g.strokeStyle = INK; path(g, '#6b4a2a', [[8, 30], [34, 24], [40, 62], [18, 64]]); path(g, '#3a3d42', [[28, 18], [104, 18], [104, 32], [28, 34]]); return { img: c, grip: [24, 42], rest: 0 }; },
  axe: () => { const c = cv(220, 90), g = c.getContext('2d'); g.lineWidth = 5; g.strokeStyle = INK; path(g, '#8a5a2a', [[0, 40], [200, 40], [200, 50], [0, 50]]); path(g, '#b9bec6', [[170, 30], [215, 4], [215, 86], [170, 60]]); return { img: c, grip: [40, 45], rest: 0 }; },
  hammer: () => { const c = cv(160, 80), g = c.getContext('2d'); g.lineWidth = 5; g.strokeStyle = INK; path(g, '#8a5a2a', [[0, 35], [130, 35], [130, 45], [0, 45]]); path(g, '#5a5d62', [[120, 8], [150, 8], [150, 72], [120, 72]]); return { img: c, grip: [30, 40], rest: 0 }; },
  book: () => { const c = cv(100, 80), g = c.getContext('2d'); g.lineWidth = 5; g.strokeStyle = INK; path(g, '#8a2a2a', [[14, 8], [92, 8], [92, 72], [14, 72]]); g.fillStyle = '#f3e6c4'; g.fillRect(84, 12, 6, 56); g.fillStyle = '#e8c04a'; g.fillRect(34, 30, 40, 8); return { img: c, grip: [16, 40], rest: 0 }; },
  lantern: () => { const c = cv(70, 120), g = c.getContext('2d'); g.lineWidth = 5; g.strokeStyle = INK; g.beginPath(); g.arc(35, 18, 14, Math.PI, 0); g.stroke(); path(g, '#3a3d42', [[14, 28], [56, 28], [52, 40], [18, 40]]); path(g, '#ffd27a', [[18, 40], [52, 40], [52, 96], [18, 96]]); path(g, '#3a3d42', [[14, 96], [56, 96], [56, 108], [14, 108]]); return { img: c, grip: [35, 8], rest: Math.PI / 2 }; },
  umbrella: () => { const c = cv(200, 240), g = c.getContext('2d'); g.lineWidth = 5; g.strokeStyle = INK; g.beginPath(); g.moveTo(10, 90); g.quadraticCurveTo(100, -20, 190, 90); g.closePath(); paint(g, '#2a6ac8', 10, 190); path(g, '#3a3a3a', [[97, 90], [103, 90], [103, 220], [97, 220]]); g.beginPath(); g.arc(88, 220, 12, 0, Math.PI); g.stroke(); return { img: c, grip: [100, 200], rest: -Math.PI / 2 }; },
  cane: () => { const c = cv(60, 230), g = c.getContext('2d'); g.lineWidth = 9; g.strokeStyle = INK; g.beginPath(); g.moveTo(40, 226); g.lineTo(40, 30); g.arc(24, 30, 16, 0, Math.PI, true); g.stroke(); g.lineWidth = 5; g.strokeStyle = '#6b4a2a'; g.stroke(); return { img: c, grip: [40, 40], rest: -Math.PI / 2 }; },
  megaphone: () => { const c = cv(150, 90), g = c.getContext('2d'); g.lineWidth = 5; g.strokeStyle = INK; path(g, '#e8d24a', [[20, 34], [140, 6], [140, 84], [20, 56]]); path(g, '#3a3a3a', [[6, 34], [22, 34], [22, 56], [6, 56]]); return { img: c, grip: [14, 45], rest: 0 }; },
  bread: () => { const c = cv(120, 60), g = c.getContext('2d'); g.lineWidth = 5; g.strokeStyle = INK; ell(g, '#d9a050', 60, 30, 54, 22); g.lineWidth = 3; for (const x of [40, 60, 80]) { g.beginPath(); g.moveTo(x - 6, 18); g.lineTo(x + 6, 40); g.stroke(); } return { img: c, grip: [14, 30], rest: 0 }; },
  fish: () => { const c = cv(140, 70), g = c.getContext('2d'); g.lineWidth = 5; g.strokeStyle = INK; path(g, '#7aa8c8', [[100, 35], [130, 10], [130, 60]]); ell(g, '#8ab8d8', 60, 35, 50, 24); g.fillStyle = INK; g.beginPath(); g.arc(30, 30, 4, 0, TAU); g.fill(); return { img: c, grip: [110, 35], rest: Math.PI }; },
  shovel: () => { const c = cv(260, 70), g = c.getContext('2d'); g.lineWidth = 5; g.strokeStyle = INK; path(g, '#8a5a2a', [[0, 30], [200, 30], [200, 40], [0, 40]]); path(g, '#8d939c', [[196, 12], [250, 16], [256, 35], [250, 54], [196, 58]]); return { img: c, grip: [60, 35], rest: 0 }; },
  broom: () => { const c = cv(260, 80), g = c.getContext('2d'); g.lineWidth = 5; g.strokeStyle = INK; path(g, '#8a5a2a', [[0, 36], [190, 36], [190, 44], [0, 44]]); path(g, '#e2c172', [[186, 26], [256, 6], [256, 74], [186, 54]]); return { img: c, grip: [60, 40], rest: 0 }; },
  bucket: () => { const c = cv(90, 110), g = c.getContext('2d'); g.lineWidth = 5; g.strokeStyle = INK; g.beginPath(); g.arc(45, 40, 34, Math.PI, 0); g.stroke(); path(g, '#8d939c', [[12, 40], [78, 40], [70, 104], [20, 104]]); return { img: c, grip: [45, 8], rest: Math.PI / 2 }; },
  trumpet: () => { const c = cv(160, 70), g = c.getContext('2d'); g.lineWidth = 5; g.strokeStyle = INK; path(g, '#e8c04a', [[10, 30], [110, 30], [150, 8], [150, 62], [110, 40], [10, 40]]); return { img: c, grip: [40, 35], rest: 0 }; },
  map: () => { const c = cv(130, 100), g = c.getContext('2d'); g.lineWidth = 5; g.strokeStyle = INK; path(g, '#f3e6c4', [[10, 10], [120, 10], [120, 90], [10, 90]]); g.strokeStyle = '#b0402a'; g.setLineDash([6, 6]); g.beginPath(); g.moveTo(26, 74); g.quadraticCurveTo(60, 20, 96, 40); g.stroke(); g.setLineDash([]); g.lineWidth = 6; g.beginPath(); g.moveTo(90, 32); g.lineTo(102, 46); g.moveTo(102, 32); g.lineTo(90, 46); g.stroke(); return { img: c, grip: [12, 50], rest: 0 }; },
  phone: () => { const c = cv(50, 90), g = c.getContext('2d'); g.lineWidth = 5; g.strokeStyle = INK; g.beginPath(); g.roundRect(6, 6, 38, 78, 8); paint(g, '#2a2d33', 6, 44); g.fillStyle = '#7ac8f0'; g.fillRect(12, 14, 26, 56); return { img: c, grip: [25, 60], rest: -Math.PI / 2 }; },
  coin: () => { const c = cv(50, 50), g = c.getContext('2d'); g.lineWidth = 4; g.strokeStyle = INK; ell(g, '#f2c230', 25, 25, 18, 18); return { img: c, grip: [25, 25], rest: 0 }; },
  // anything else: { "name": "custom", "as": "radio", "size": [w, h], "shapes": [...], "grip": [x, y], "rest": 0 }
  custom: (o = {}) => { const [w, h] = o.size ?? [100, 100], c = cv(w, h); drawShapes(c.getContext('2d'), o.shapes); return { img: c, grip: o.grip ?? [w * 0.2, h / 2], rest: o.rest ?? 0 }; },
  sign: (o = {}) => { const c = cv(180, 190), g = c.getContext('2d'); g.lineWidth = 5; g.strokeStyle = INK; path(g, '#7a5a3a', [[84, 186], [84, 90], [96, 90], [96, 186]]); path(g, '#f3e6c4', [[8, 8], [172, 8], [172, 96], [8, 96]]); g.fillStyle = INK; g.font = '900 30px Arial'; g.textAlign = 'center'; g.fillText(String(o.text ?? '!'), 90, 64, 150); return { img: c, grip: [90, 160], rest: 0 }; },
};

/** spec -> puppet rig. spec.kind: human (default) | mascot | object (shapes) | an animal (emu, chicken, horse, dog...); props: [names or {name, ...options}] */
export function makeCharacter(spec = {}) {
  const a = ANIMALS[spec.kind] ?? ANIMALS[spec.animal];
  const def = spec.kind === 'object' ? object(spec) : a ? (a.kind === 'bird' ? bird(spec, a) : quad(spec, a)) : human(spec);
  def.props = {};
  for (const p of spec.props ?? []) { const o = typeof p === 'string' ? { name: p } : p; if (PROPS[o.name]) def.props[o.as ?? o.name] = PROPS[o.name](o); }
  return def;
}
export const PROP_NAMES = Object.keys(PROPS), HAT_NAMES = Object.keys(HATS), ANIMAL_NAMES = Object.keys(ANIMALS), HAIR_NAMES = [...new Set([...Object.keys(HAIR), ...Object.keys(HAIR_BACK), 'bald'])], BUILD_NAMES = Object.keys(BUILDS);
