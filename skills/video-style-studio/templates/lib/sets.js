// Procedural sets: a painted backdrop and its depth map drawn in code (no image files), fed to lib/living.js like a
// plate, so the camera gets real parallax and the shader adds water ripples, swaying trees, fire light and stars.
// paintSet(spec) -> { plate: canvas, depth: canvas, ...living options (fires, smoke, embers, water, sky, light) }.
// spec: { type, time: day|sunset|night, seed, pieces: [{ type, u, v, s, flip }], ground, sky } (references/stage.md)
// HORIZON: v of the horizon (0 = bottom). With the stage's default camera it sits a little below the frame's middle,
// actors' feet (y -2.7) at v 0.29 and their heads above it. The default camera sees u 0.22-0.78, v 0.07-0.73.
const W = 1088, H = 1600, HORIZON = 0.39;
const INK = '#141414';
const hash = (n) => { const x = Math.sin(n * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };
const mix = (a, b, k) => { const p = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16)), A = p(a), B = p(b); return `rgb(${A.map((x, i) => Math.round(x + (B[i] - x) * k)).join(',')})`; };
const SKY = {
  day: { top: '#5fb4ef', bottom: '#cfefff', haze: '#bfe3f5', ground: ['#86c25a', '#5f9a3c'], light: 'day', sun: '#fff6c8' },
  sunset: { top: '#5a4a8c', bottom: '#ffb36b', haze: '#e9a07a', ground: ['#a7894a', '#6e6a34'], light: '#ffd2ae', sun: '#ffe08a' },
  night: { top: '#0b1230', bottom: '#2c3a6e', haze: '#33406e', ground: ['#3a4a3a', '#232e26'], light: 'night', moon: '#f4f1da' },
};
const GROUNDS = { grass: null, sand: ['#f0d590', '#d9b46a'], dirt: ['#b08a5a', '#8a6a40'], snow: ['#f4f7fb', '#d8e2ee'], stone: ['#a9a39a', '#857f76'], mud: ['#7d6446', '#5b4630'], wood: ['#b07a48', '#8a5a32'], tiles: ['#c9b48a', '#a48e64'] };
// what each set type puts on stage when the spec gives no pieces: [type, u, v, scale]. Layout rule (absolute plate
// coordinates): far pieces sit on the horizon (v 0.39-0.43) anywhere; near pieces (v 0.31-0.38) only at the sides
// (u 0.18-0.34 or 0.66-0.82), so the middle stays clear for the actors.
const PRESETS = {
  field: { far: 'hills', pieces: [['tree', 0.24, 0.4, 0.9], ['tree', 0.8, 0.41, 0.7], ['fence', 0.7, 0.37, 0.8], ['bush', 0.22, 0.35, 0.8]], birds: 3 },
  camp: { far: 'hills', ground: 'dirt', pieces: [['tent', 0.26, 0.4, 1], ['tent', 0.76, 0.405, 0.9], ['tent', 0.52, 0.43, 0.5], ['flagpole', 0.42, 0.42, 0.6], ['campfire', 0.24, 0.34, 0.8], ['barrel', 0.8, 0.35, 0.8]] },
  battlefield: { far: 'hills', ground: 'mud', pieces: [['tent', 0.7, 0.42, 0.5], ['flagpole', 0.78, 0.41, 0.8], ['smoke', 0.45, 0.43, 1.2], ['smoke', 0.3, 0.44, 0.9], ['cannon', 0.24, 0.36, 0.8], ['fence', 0.78, 0.36, 0.7]] },
  river_bridge: { far: 'hills', water: true, pieces: [['bridge', 0.5, 0.365, 0.7], ['tree', 0.2, 0.41, 0.9], ['tree', 0.82, 0.41, 0.8], ['reeds', 0.27, 0.33, 0.8], ['reeds', 0.74, 0.33, 0.8]] },
  town: { far: 'roofs', ground: 'stone', pieces: [['house', 0.25, 0.4, 0.9], ['house', 0.78, 0.4, 0.9], ['house', 0.52, 0.43, 0.5], ['well', 0.3, 0.35, 0.6], ['barrel', 0.74, 0.35, 0.7], ['lamp', 0.66, 0.37, 0.8]] },
  castle: { far: 'hills', ground: 'stone', pieces: [['castle', 0.5, 0.42, 0.7], ['tree', 0.2, 0.4, 0.8], ['banner', 0.78, 0.37, 0.7], ['banner', 0.22, 0.37, 0.7]] },
  throne_room: { interior: true, wall: '#8a5a4a', floor: 'tiles', pieces: [['throne', 0.5, 0.42, 0.8], ['column', 0.24, 0.4, 0.85], ['column', 0.76, 0.4, 0.85], ['banner', 0.36, 0.5, 0.7], ['banner', 0.64, 0.5, 0.7], ['carpet', 0.5, 0.415, 1]] },
  room: { interior: true, wall: '#c9a27a', floor: 'wood', pieces: [['window', 0.36, 0.52, 0.8], ['shelf', 0.66, 0.52, 0.8], ['table', 0.76, 0.36, 0.8], ['lamp', 0.24, 0.37, 0.8]] },
  tavern: { interior: true, wall: '#7a5638', floor: 'wood', pieces: [['window', 0.66, 0.53, 0.8], ['shelf', 0.34, 0.52, 0.8], ['table', 0.24, 0.36, 0.8], ['barrel', 0.8, 0.36, 0.8], ['barrel', 0.72, 0.37, 0.65], ['lamp', 0.5, 0.42, 0.6]] },
  beach: { far: 'sea', ground: 'sand', pieces: [['boat', 0.6, 0.41, 0.5], ['palm', 0.22, 0.37, 0.9], ['palm', 0.8, 0.38, 0.8], ['rock', 0.72, 0.34, 0.6]], birds: 4 },
  desert: { far: 'dunes', ground: 'sand', pieces: [['pyramid', 0.55, 0.42, 0.7], ['cactus', 0.22, 0.36, 0.9], ['cactus', 0.8, 0.39, 0.7], ['rock', 0.72, 0.34, 0.6]] },
  forest: { far: 'pines', pieces: [['pine', 0.2, 0.38, 1.1], ['pine', 0.82, 0.38, 1], ['pine', 0.34, 0.42, 0.6], ['pine', 0.68, 0.42, 0.6], ['bush', 0.26, 0.33, 0.7], ['log', 0.76, 0.33, 0.7]], fireflies: 0 },
  snow: { far: 'mountains', ground: 'snow', pieces: [['pine', 0.22, 0.39, 1], ['pine', 0.8, 0.4, 0.9], ['rock', 0.74, 0.34, 0.6]] },
  palace: { far: 'hills', ground: 'stone', pieces: [['palace', 0.5, 0.42, 0.7], ['palm', 0.2, 0.38, 0.9], ['palm', 0.82, 0.38, 0.8]] },
};

/** spec -> { plate, depth, fires, smoke, embers, lanterns, water, sky, light, birds, fireflies } */
export function paintSet(spec = {}) {
  const type = PRESETS[spec.type] ? spec.type : 'field', P = { ...PRESETS[type], ...spec }, time = SKY[spec.time] ? spec.time : 'day', S = SKY[time];
  const seed = spec.seed ?? 1, rnd = (() => { let k = seed * 99; return () => hash(++k); })();
  const out = { fires: [], smoke: [], embers: [], lanterns: [], light: S.light, birds: time === 'night' ? 0 : P.birds ?? 0, fireflies: time === 'night' ? P.fireflies ?? 6 : 0 };
  const mk = () => { const c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d'); g.lineJoin = g.lineCap = 'round'; return [c, g]; };
  const [plate, gp] = mk(), [depth, gd] = mk();
  const Y = (v) => (1 - v) * H, X = (u) => u * W;
  const dAt = (v) => Math.round(255 * Math.min(1, 0.42 + Math.max(0, HORIZON - v) * 1.25)); // depth of the ground at v (near = bright)
  // draw(fn, v): fn(g, col, ink) runs on the plate with real colours and on the depth map in one grey (the depth at v)
  const draw = (v, fn, dv = dAt(v)) => {
    gp.save(); gp.strokeStyle = INK; gp.lineWidth = 6; fn(gp, (c) => c); gp.restore();
    const grey = `rgb(${dv},${dv},${dv})`; gd.save(); gd.strokeStyle = grey; gd.lineWidth = 6; fn(gd, () => grey); gd.restore();
  };
  const fill = (g, col, c, stroke = true) => { g.fillStyle = col(c); g.fill(); if (stroke) g.stroke(); };
  const poly = (g, pts) => { g.beginPath(); pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.closePath(); };

  // ---------- backdrop: sky, or the back wall of an interior ----------
  if (P.interior) {
    const wall = P.wall;
    draw(1, (g, col) => { g.fillStyle = col(wall); g.fillRect(0, 0, W, Y(HORIZON + 0.03)); g.fillStyle = col(mix(wall, '#000000', 0.25)); g.fillRect(0, Y(HORIZON + 0.05), W, Y(HORIZON + 0.03) - Y(HORIZON + 0.05));
      g.strokeStyle = col(mix(wall, '#000000', 0.12)); g.lineWidth = 3; for (let y = Y(0.95); y < Y(HORIZON + 0.06); y += 54) for (let x = (Math.floor(y / 54) % 2) * 60; x < W; x += 120) g.strokeRect(x, y, 120, 54); }, 70);
    const fl = GROUNDS[P.floor] ?? GROUNDS.wood;
    draw(0.2, (g, col) => { const gr = g.createLinearGradient(0, Y(HORIZON + 0.03), 0, H); gr.addColorStop(0, col(fl[1])); gr.addColorStop(1, col(fl[0])); g.fillStyle = gr; g.fillRect(0, Y(HORIZON + 0.03), W, H); });
    // floor depth: a gradient toward the camera; then planks or tiles in perspective
    const gr = gd.createLinearGradient(0, Y(HORIZON + 0.03), 0, H); gr.addColorStop(0, 'rgb(120,120,120)'); gr.addColorStop(1, 'rgb(255,255,255)'); gd.fillStyle = gr; gd.fillRect(0, Y(HORIZON + 0.03), W, H);
    gp.strokeStyle = mix(fl[1], '#000000', 0.3); gp.lineWidth = 3; for (let k = -12; k <= 12; k++) { gp.beginPath(); gp.moveTo(W / 2 + k * 40, Y(HORIZON + 0.03)); gp.lineTo(W / 2 + k * 160, H); gp.stroke(); }
    if (P.floor === 'tiles') for (let v = HORIZON; v > 0; v -= 0.06) { gp.beginPath(); gp.moveTo(0, Y(v)); gp.lineTo(W, Y(v)); gp.stroke(); }
    out.light = time === 'night' ? '#ffd9b0' : 'interior';
  } else {
    const gr = gp.createLinearGradient(0, 0, 0, Y(HORIZON)); gr.addColorStop(0, S.top); gr.addColorStop(1, S.bottom); gp.fillStyle = gr; gp.fillRect(0, 0, W, Y(HORIZON) + 4);
    gd.fillStyle = 'rgb(0,0,0)'; gd.fillRect(0, 0, W, Y(HORIZON) + 4);
    if (S.sun) { const sx = X(time === 'sunset' ? 0.72 : 0.8), sy = Y(time === 'sunset' ? 0.6 : 0.86), r = time === 'sunset' ? 90 : 60;
      const g2 = gp.createRadialGradient(sx, sy, r * 0.6, sx, sy, r * 3.2); g2.addColorStop(0, 'rgba(255,240,190,.55)'); g2.addColorStop(1, 'rgba(255,240,190,0)'); gp.fillStyle = g2; gp.fillRect(0, 0, W, Y(HORIZON));
      gp.fillStyle = S.sun; gp.beginPath(); gp.arc(sx, sy, r, 0, Math.PI * 2); gp.fill(); }
    if (S.moon) { const mx = X(0.76), my = Y(0.86); gp.fillStyle = S.moon; gp.beginPath(); gp.arc(mx, my, 52, 0, Math.PI * 2); gp.fill(); gp.fillStyle = S.top; gp.beginPath(); gp.arc(mx + 22, my - 12, 46, 0, Math.PI * 2); gp.fill();
      for (let i = 0; i < 160; i++) { const x = rnd() * W, y = rnd() * Y(0.58), r = 1 + rnd() * 2.2; gp.fillStyle = `rgba(255,255,240,${0.5 + rnd() * 0.5})`; gp.beginPath(); gp.arc(x, y, r, 0, Math.PI * 2); gp.fill(); } }
    else for (let i = 0; i < 5; i++) { const cx = rnd() * W, cy = Y(0.72 + rnd() * 0.24), s = 0.6 + rnd() * 0.7; gp.fillStyle = time === 'sunset' ? 'rgba(255,214,190,.85)' : 'rgba(255,255,255,.92)';
      for (const [dx, dy, r] of [[0, 0, 46], [-50, 12, 34], [52, 10, 36], [22, -22, 34], [-22, -16, 30]]) { gp.beginPath(); gp.arc(cx + dx * s, cy + dy * s, r * s, 0, Math.PI * 2); gp.fill(); } }
    out.sky = HORIZON + 0.08;
    // far layer: a silhouette band, hazed toward the sky colour
    const far = P.far ?? 'hills', haze = (c, k) => mix(c, S.haze, k);
    const ridge = (base, amp, freq, col, dv, jag = false) => draw(base, (g, c) => { g.beginPath(); g.moveTo(0, Y(HORIZON) + 2);
      for (let x = 0; x <= W; x += 16) { const n = Math.sin(x * freq + seed) * 0.6 + Math.sin(x * freq * 2.7 + seed * 3) * 0.3 + (jag ? Math.abs(Math.sin(x * freq * 0.5)) : 0);
        g.lineTo(x, Y(base) - amp * (0.5 + 0.5 * n)); } g.lineTo(W, Y(HORIZON) + 2); g.closePath(); g.fillStyle = c(col); g.fill(); }, dv);
    if (far === 'mountains') { ridge(HORIZON, 260, 0.006, haze('#6f7f9a', 0.5), 20, true); ridge(HORIZON, 140, 0.011, haze('#5d6b80', 0.3), 40); }
    else if (far === 'sea') {} // drawn over the ground below
    else if (far === 'dunes') { ridge(HORIZON, 90, 0.005, haze('#e2b870', 0.35), 30); ridge(HORIZON - 0.01, 60, 0.009, haze('#d9a85e', 0.15), 60); }
    else if (far === 'pines') { ridge(HORIZON, 70, 0.01, haze('#3f6b4a', 0.45), 30); draw(HORIZON, (g, c) => { for (let x = -20; x < W + 40; x += 38) { const h = 120 + 90 * hash(x + seed); poly(g, [[x - 26, Y(HORIZON) + 4], [x, Y(HORIZON) - h], [x + 26, Y(HORIZON) + 4]]); g.fillStyle = c(haze('#2f5a3c', 0.3)); g.fill(); } }, 45); }
    else if (far === 'roofs') { ridge(HORIZON, 60, 0.008, haze('#7e9a6a', 0.5), 25); draw(HORIZON, (g, c) => { for (let x = 0; x < W; x += 70) { const h = 60 + 70 * hash(x * 1.3 + seed);
      g.fillStyle = c(haze('#a78c72', 0.35)); g.fillRect(x, Y(HORIZON) - h, 66, h + 4); poly(g, [[x - 6, Y(HORIZON) - h], [x + 33, Y(HORIZON) - h - 40], [x + 72, Y(HORIZON) - h]]); g.fillStyle = c(haze('#9a4c3a', 0.35)); g.fill(); } }, 45); }
    else { ridge(HORIZON, 120, 0.006, haze('#7fa86a', 0.55), 20); ridge(HORIZON, 70, 0.012, haze('#6e9a58', 0.3), 40); }
    // ground: a gradient plane from the horizon to the camera, with tufts or ripples for texture
    const gc = GROUNDS[P.ground ?? 'grass'] ?? S.ground, [g0, g1] = time === 'night' ? gc.map((c) => mix(c, '#22305a', 0.45)) : time === 'sunset' ? gc.map((c) => mix(c, '#c0704a', 0.2)) : gc;
    const grd = gp.createLinearGradient(0, Y(HORIZON), 0, H); grd.addColorStop(0, g0); grd.addColorStop(1, g1); gp.fillStyle = grd; gp.fillRect(0, Y(HORIZON), W, H);
    const ddg = gd.createLinearGradient(0, Y(HORIZON), 0, H); ddg.addColorStop(0, `rgb(${dAt(HORIZON)},${dAt(HORIZON)},${dAt(HORIZON)})`); ddg.addColorStop(1, 'rgb(255,255,255)'); gd.fillStyle = ddg; gd.fillRect(0, Y(HORIZON), W, H);
    if (P.water || far === 'sea') { // a river behind the actors (river_bridge), or the sea from the horizon to the beach
      const top = HORIZON + (far === 'sea' ? 0.03 : -0.003), bot = HORIZON - (far === 'sea' ? 0.07 : 0.05), wob = (x) => 0.006 * Math.sin(x * 0.012 + seed);
      draw(HORIZON, (g, c) => { g.beginPath(); g.moveTo(0, Y(top)); g.lineTo(W, Y(top)); for (let x = W; x >= 0; x -= 32) g.lineTo(x, Y(bot + wob(x)));
        g.closePath(); g.fillStyle = c(time === 'night' ? '#1e3566' : time === 'sunset' ? '#5f6fa8' : far === 'sea' ? '#2f8fcf' : '#3a9ad6'); g.fill(); }, dAt(HORIZON - 0.02)); out.water = [bot - 0.01, top]; }
    gp.strokeStyle = mix(g1, '#000000', 0.25); gp.lineWidth = 3;
    for (let i = 0; i < 140; i++) { const v = HORIZON * Math.pow(rnd(), 1.4), x = rnd() * W, s = 0.4 + (HORIZON - v) * 2.6; if (out.water && v > out.water[0] && v < out.water[1]) continue;
      gp.beginPath(); if ((P.ground ?? 'grass') === 'grass') { gp.moveTo(x - 6 * s, Y(v)); gp.lineTo(x - 2 * s, Y(v) - 12 * s); gp.moveTo(x, Y(v)); gp.lineTo(x + 3 * s, Y(v) - 14 * s); } else { gp.moveTo(x - 10 * s, Y(v)); gp.quadraticCurveTo(x, Y(v) - 4 * s, x + 10 * s, Y(v)); } gp.stroke(); }
  }

  // ---------- pieces, far to near (sorted by v, high first) ----------
  const list = (spec.pieces ?? P.pieces.map(([t, u, v, s]) => ({ type: t, u, v, s }))).map((p) => ({ s: 1, ...p })).sort((a, b) => b.v - a.v);
  for (const p of list) { const f = PIECES[p.type]; if (!f) { console.warn(`Unknown set piece "${p.type}"`); continue; }
    const night = time === 'night';
    draw(p.v, (g, col) => { g.save(); g.translate(X(p.u), Y(p.v)); const k = p.s * (1.0 + (HORIZON - p.v) * 3); g.scale(k * (p.flip ? -1 : 1), k); g.lineWidth = 6 / k;
      f(g, col, { night, rnd, fill, poly, seed }); g.restore(); });
    const fx = EMIT[p.type]; if (fx) fx(out, p);
  }
  // night: darken the painted world a little (the stage also tints the actors)
  if (time === 'night' && !P.interior) { gp.fillStyle = 'rgba(16,24,60,.15)'; gp.fillRect(0, Y(HORIZON + 0.02), W, H); }
  return { plate, depth, ...out };
}

// pieces are drawn around their base point (0, 0) = where they touch the ground, in px at scale 1, growing upward (-y)
const PIECES = {
  tree: (g, c, o) => { g.fillStyle = c('#7a5230'); g.beginPath(); g.rect(-16, -170, 32, 170); g.fill(); g.stroke(); for (const [x, y, r] of [[0, -250, 95], [-70, -200, 70], [70, -205, 72], [0, -170, 70]]) { g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); o.fill(g, c, '#3f8f3a'); } g.fillStyle = c('#58aa4a'); g.beginPath(); g.arc(-25, -270, 40, 0, Math.PI * 2); g.fill(); },
  pine: (g, c, o) => { g.fillStyle = c('#6b4a2a'); g.fillRect(-12, -60, 24, 60); for (const [y, w] of [[-60, 110], [-150, 90], [-230, 66]]) { o.poly(g, [[-w, y], [0, y - 150], [w, y]]); o.fill(g, c, '#2f6b45'); } },
  palm: (g, c, o) => { g.beginPath(); g.moveTo(-14, 0); g.quadraticCurveTo(10, -150, 40, -300); g.lineTo(62, -300); g.quadraticCurveTo(30, -150, 14, 0); g.closePath(); o.fill(g, c, '#9a6a3a');
    for (const a of [-2.8, -2.2, -1.2, -0.5, 0.2]) { g.beginPath(); g.moveTo(50, -300); g.quadraticCurveTo(50 + Math.cos(a) * 90, -300 + Math.sin(a) * 90 - 40, 50 + Math.cos(a) * 170, -300 + Math.sin(a) * 120 + 40); g.quadraticCurveTo(50 + Math.cos(a) * 80, -300 + Math.sin(a) * 60, 50, -300); o.fill(g, c, '#3f9a4a'); } },
  bush: (g, c, o) => { for (const [x, y, r] of [[-40, -30, 40], [30, -34, 44], [0, -60, 46]]) { g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); o.fill(g, c, '#4a9a42'); } },
  cactus: (g, c, o) => { g.beginPath(); g.roundRect(-24, -230, 48, 230, 24); o.fill(g, c, '#4aa35a'); g.beginPath(); g.roundRect(-80, -170, 34, 90, 17); o.fill(g, c, '#4aa35a'); g.beginPath(); g.roundRect(46, -200, 34, 100, 17); o.fill(g, c, '#4aa35a'); },
  rock: (g, c, o) => { o.poly(g, [[-90, 0], [-70, -60], [-10, -90], [60, -70], [90, 0]]); o.fill(g, c, '#9a958c'); },
  reeds: (g, c) => { g.strokeStyle = c('#5a8a3a'); g.lineWidth = 7; for (let k = -3; k <= 3; k++) { g.beginPath(); g.moveTo(k * 10, 0); g.quadraticCurveTo(k * 14, -60, k * 22, -110 - Math.abs(k) * -6); g.stroke(); } },
  log: (g, c, o) => { g.beginPath(); g.roundRect(-110, -44, 220, 44, 22); o.fill(g, c, '#7a5230'); g.beginPath(); g.ellipse(110, -22, 14, 22, 0, 0, Math.PI * 2); o.fill(g, c, '#c9a070'); },
  fence: (g, c, o) => { for (let x = -150; x <= 150; x += 50) { g.beginPath(); g.rect(x - 8, -90, 16, 90); o.fill(g, c, '#9a7448'); } for (const y of [-70, -36]) { g.beginPath(); g.rect(-160, y, 320, 14); o.fill(g, c, '#a8825a'); } },
  tent: (g, c, o) => { o.poly(g, [[-150, 0], [0, -210], [150, 0]]); o.fill(g, c, '#e6dcc4'); o.poly(g, [[-30, 0], [0, -120], [30, 0]]); o.fill(g, c, o.night ? '#ffb45a' : '#4a3a2a'); g.beginPath(); g.moveTo(0, -210); g.lineTo(0, -250); g.stroke(); },
  house: (g, c, o) => { g.beginPath(); g.rect(-120, -200, 240, 200); o.fill(g, c, '#e8d2a8'); o.poly(g, [[-145, -195], [0, -320], [145, -195]]); o.fill(g, c, '#b0503a'); g.beginPath(); g.rect(-30, -100, 60, 100); o.fill(g, c, '#7a4a2a');
    for (const x of [-85, 55]) { g.beginPath(); g.rect(x, -160, 40, 40); o.fill(g, c, o.night ? '#ffd27a' : '#9ad0ef'); } },
  castle: (g, c, o) => { const wall = '#b8b0a2'; g.beginPath(); g.rect(-260, -260, 520, 260); o.fill(g, c, wall); for (const x of [-300, 220]) { g.beginPath(); g.rect(x, -380, 80, 380); o.fill(g, c, mix(wall, '#000000', 0.08)); o.poly(g, [[x - 10, -380], [x + 40, -460], [x + 90, -380]]); o.fill(g, c, '#3a5a8a'); }
    for (let x = -250; x < 250; x += 46) { g.beginPath(); g.rect(x, -290, 28, 30); o.fill(g, c, wall); } g.beginPath(); g.moveTo(-60, 0); g.lineTo(-60, -120); g.arc(0, -120, 60, Math.PI, 0); g.lineTo(60, 0); o.fill(g, c, '#4a3a2a'); },
  palace: (g, c, o) => { g.beginPath(); g.rect(-260, -220, 520, 220); o.fill(g, c, '#f1e3c4'); g.beginPath(); g.arc(0, -220, 110, Math.PI, 0); o.fill(g, c, '#e0b040'); for (const x of [-230, 230]) { g.beginPath(); g.rect(x - 24, -340, 48, 340); o.fill(g, c, '#f1e3c4'); g.beginPath(); g.arc(x, -340, 30, Math.PI, 0); o.fill(g, c, '#e0b040'); }
    for (const x of [-150, -60, 60, 150]) { g.beginPath(); g.moveTo(x - 22, -60); g.lineTo(x - 22, -130); g.arc(x, -130, 22, Math.PI, 0); g.lineTo(x + 22, -60); o.fill(g, c, '#7a5a3a'); } },
  pyramid: (g, c, o) => { o.poly(g, [[-300, 0], [0, -280], [300, 0]]); o.fill(g, c, '#e0b470'); o.poly(g, [[0, -280], [300, 0], [80, 0]]); o.fill(g, c, '#c8985a'); },
  bridge: (g, c, o) => { g.beginPath(); g.moveTo(-330, 0); g.quadraticCurveTo(0, -150, 330, 0); g.lineTo(330, 30); g.quadraticCurveTo(0, -110, -330, 30); g.closePath(); o.fill(g, c, '#9a7448');
    for (let x = -300; x <= 300; x += 60) { const y = -150 * (1 - (x / 330) ** 2) * 0.5 - 0; g.beginPath(); g.rect(x - 6, y - 80, 12, 80); o.fill(g, c, '#7a5a3a'); } g.beginPath(); g.moveTo(-330, -80); g.quadraticCurveTo(0, -230, 330, -80); g.lineWidth *= 1.6; g.stroke(); },
  well: (g, c, o) => { g.beginPath(); g.rect(-70, -80, 140, 80); o.fill(g, c, '#a9a39a'); for (const x of [-60, 52]) { g.beginPath(); g.rect(x, -200, 10, 120); o.fill(g, c, '#7a5a3a'); } o.poly(g, [[-90, -190], [0, -250], [90, -190]]); o.fill(g, c, '#b0503a'); },
  barrel: (g, c, o) => { g.beginPath(); g.ellipse(0, -55, 42, 55, 0, 0, Math.PI * 2); o.fill(g, c, '#9a6a3a'); g.beginPath(); g.moveTo(-40, -80); g.lineTo(40, -80); g.moveTo(-40, -30); g.lineTo(40, -30); g.stroke(); },
  cannon: (g, c, o) => { o.poly(g, [[-40, -70], [150, -120], [160, -96], [-30, -40]]); o.fill(g, c, '#3a3a3e'); g.beginPath(); g.arc(-10, -40, 40, 0, Math.PI * 2); o.fill(g, c, '#7a5230'); g.beginPath(); g.arc(-10, -40, 8, 0, Math.PI * 2); o.fill(g, c, '#3a3a3e'); },
  flagpole: (g, c, o) => { g.beginPath(); g.rect(-5, -320, 10, 320); o.fill(g, c, '#7a5a3a'); o.poly(g, [[5, -315], [120, -285], [5, -250]]); o.fill(g, c, '#d0263b'); },
  banner: (g, c, o) => { o.poly(g, [[-50, -320], [50, -320], [50, -160], [0, -190], [-50, -160]]); o.fill(g, c, '#a8243a'); g.beginPath(); g.arc(0, -260, 22, 0, Math.PI * 2); o.fill(g, c, '#e8c04a'); },
  campfire: (g, c, o) => { for (const a of [-0.4, 0.4]) { g.save(); g.rotate(a); g.beginPath(); g.roundRect(-60, -16, 120, 22, 10); o.fill(g, c, '#6b4a2a'); g.restore(); }
    o.poly(g, [[-40, -8], [-20, -70], [0, -40], [10, -110], [30, -50], [42, -8]]); o.fill(g, c, '#ff9a2a'); o.poly(g, [[-18, -8], [0, -60], [18, -8]]); g.fillStyle = c('#fff1a0'); g.fill(); },
  lamp: (g, c, o) => { g.beginPath(); g.rect(-5, -230, 10, 230); o.fill(g, c, '#2a2a2a'); g.beginPath(); g.rect(-22, -270, 44, 44); o.fill(g, c, '#ffd27a'); },
  column: (g, c, o) => { g.beginPath(); g.rect(-45, -560, 90, 560); o.fill(g, c, '#d8cfbf'); for (const x of [-20, 0, 20]) { g.beginPath(); g.moveTo(x, -540); g.lineTo(x, -20); g.stroke(); } g.beginPath(); g.rect(-60, -590, 120, 34); o.fill(g, c, '#c8bfaf'); },
  throne: (g, c, o) => { g.beginPath(); g.moveTo(-90, 0); g.lineTo(-90, -280); g.quadraticCurveTo(0, -360, 90, -280); g.lineTo(90, 0); o.fill(g, c, '#b0283a'); g.beginPath(); g.rect(-110, -120, 220, 40); o.fill(g, c, '#e0b040'); for (const x of [-110, 90]) { g.beginPath(); g.rect(x, -170, 20, 170); o.fill(g, c, '#e0b040'); } },
  carpet: (g, c, o) => { o.poly(g, [[-80, 0], [80, 0], [420, 900], [-420, 900]]); o.fill(g, c, '#a8243a', false); }, // a floor decal from its v toward the camera
  window: (g, c, o) => { g.beginPath(); g.rect(-90, -200, 180, 200); o.fill(g, c, o.night ? '#1c2a58' : '#9ad6f4'); g.beginPath(); g.moveTo(0, -200); g.lineTo(0, 0); g.moveTo(-90, -100); g.lineTo(90, -100); g.stroke(); if (o.night) { g.fillStyle = c('#f4f1da'); g.beginPath(); g.arc(40, -150, 18, 0, Math.PI * 2); g.fill(); } },
  table: (g, c, o) => { g.beginPath(); g.rect(-130, -120, 260, 24); o.fill(g, c, '#9a6a3a'); for (const x of [-110, 96]) { g.beginPath(); g.rect(x, -96, 14, 96); o.fill(g, c, '#7a5230'); } g.beginPath(); g.rect(-60, -170, 40, 50); o.fill(g, c, '#c9c3bb'); },
  shelf: (g, c, o) => { g.beginPath(); g.rect(-110, -20, 220, 16); o.fill(g, c, '#7a5230'); for (let x = -95; x < 95; x += 30) { g.beginPath(); g.rect(x, -20 - 50 - (x % 3) * 4, 22, 50 + (x % 3) * 4); o.fill(g, c, ['#b0402a', '#3a6a9a', '#3f8a4a', '#e0b040'][Math.abs(x) % 4]); } },
  boat: (g, c, o) => { o.poly(g, [[-160, -40], [160, -40], [110, 20], [-110, 20]]); o.fill(g, c, '#9a6a3a'); g.beginPath(); g.rect(-5, -260, 10, 220); o.fill(g, c, '#7a5a3a'); o.poly(g, [[5, -250], [120, -60], [5, -60]]); o.fill(g, c, '#f4f1e8'); },
  smoke: () => {}, // emitter only
};
// pieces that also light up or smoke: positions in the same [u, v] the plate uses
const EMIT = {
  campfire: (o, p) => { o.fires.push([p.u, p.v + 0.025 * p.s, 0.9 * p.s]); o.smoke.push([p.u, p.v + 0.05 * p.s, 0.8 * p.s]); o.embers.push([p.u, p.v + 0.03 * p.s]); },
  lamp: (o, p) => o.lanterns.push([p.u, p.v + 0.14 * p.s]),
  smoke: (o, p) => o.smoke.push([p.u, p.v, p.s]),
  house: (o, p) => { if (o.light === 'night') o.lanterns.push([p.u, p.v + 0.08 * p.s]); },
};
export const SET_TYPES = Object.keys(PRESETS), PIECE_TYPES = Object.keys(PIECES);
