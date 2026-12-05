// Flat 2D cartoon characters standing or floating in a 3D world (the "3D sets + 2D stickmen" family of styles):
// big white round head, pill-shaped body, two-segment stick limbs, thick outlines, expressive faces.
// Each character is a canvas redrawn every frame from a state object, on an unlit plane facing the camera.
import * as THREE from 'three';

export const INK = '#111318';
export const EXPRESSIONS = ['neutral', 'smile', 'smug', 'skeptic', 'shock', 'pain', 'laugh'];

// Soft round shadow, shared by every cutout.
let shadowTex;
function softShadow() {
  if (!shadowTex) {
    const c = document.createElement('canvas'); c.width = c.height = 128;
    const g = c.getContext('2d'), grad = g.createRadialGradient(64, 64, 0, 64, 64, 64);
    grad.addColorStop(0, 'rgba(0,0,0,.55)'); grad.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = grad; g.fillRect(0, 0, 128, 128);
    shadowTex = new THREE.CanvasTexture(c);
  }
  const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: shadowTex, transparent: true, depthWrite: false }));
  m.rotation.x = -Math.PI / 2; m.visible = false;
  return m;
}

/**
 * Any flat 2D cutout (a character, an animal, a sign): a canvas on an unlit camera-facing plane, plus a soft ground
 * shadow that only shows when placed with a `ground` height. Draw into `.cv` with your own function, then set
 * `.tex.needsUpdate = true`. Size the canvas to match the plane's aspect ratio.
 */
export function createCutout(parent, { width = 1.5, height = 2, canvas = [768, 1024] } = {}) {
  const cv = document.createElement('canvas'); [cv.width, cv.height] = canvas;
  const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace;
  // Off-white and not tone-mapped: flat like a cutout, and stays under a 0.9 bloom threshold.
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(width, height),
    new THREE.MeshBasicMaterial({ map: tex, color: '#e9e9e9', transparent: true, alphaTest: 0.02, toneMapped: false, side: THREE.DoubleSide }));
  const shadow = softShadow(); mesh.add(shadow); // a child, so hiding the cutout hides its shadow too
  parent.add(mesh);
  return { mesh, cv, tex, shadow, width, height };
}

/** Positions a cutout (x, y = plane centre). With ground set, a shadow sits under it on that ground height. */
export function placeCutout(c, x, y, z, { ground, shadowWidth = c.width * 0.55 } = {}) {
  c.mesh.position.set(x, y, z);
  c.mesh.visible = true;
  c.shadow.visible = ground !== undefined;
  if (ground !== undefined) { c.shadow.position.set(0, ground - y + 0.01, 0.05); c.shadow.scale.set(shadowWidth, shadowWidth * 0.35, 1); }
}

/**
 * look: { suit, patch?, hair, hairStyle: 'swoop' | 'curl' | 'none', glasses?, headset?,
 *         drawBody?(g), drawHat?(g, hx, hy), drawFace?(g, hx, hy, expr) }. The draw hooks add costumes, hats,
 *         moustaches or badges without changing this file. Canvas units: the body spans about x 140-370, the head
 *         is a circle of radius 175 at (hx, hy) = (256, 290).
 * A character stands on ground height g when placed at y = g + 1 (feet are at the bottom of the plane).
 */
export function createCharacter(parent, look) {
  return { ...createCutout(parent), look };
}

/** Default state; override any field. Arm angles are [shoulder, elbow] in radians (0 = right, -PI/2 = up). */
export const pose = (o) => ({ armL: [2.2, 2.6], armR: [0.9, 0.5], legSwing: 0, expr: 'neutral', ...o });

/** Things a character can hold in its front hand. Add your own, or pass a function as `hold`: (g, state) => draw. */
export const HELD = {
  shaker(g, s) { g.translate(0, -40); g.rotate(s.holdTilt || 0); g.fillStyle = '#e9f4ff'; g.lineWidth = 6; g.beginPath(); g.roundRect(-22, -30, 44, 70, 8); g.fill(); g.stroke(); g.fillStyle = '#b8c2cf'; g.beginPath(); g.roundRect(-24, -48, 48, 22, 6); g.fill(); g.stroke(); },
  tweezers(g) { g.rotate(-0.5); g.strokeStyle = '#a9b3c2'; g.lineWidth = 9; g.beginPath(); g.moveTo(0, 0); g.lineTo(80, -6); g.moveTo(0, 0); g.lineTo(80, 10); g.stroke(); },
  tortilla(g) { g.translate(10, -20); g.rotate(-0.3); g.fillStyle = '#e8c98a'; g.lineWidth = 6; g.beginPath(); g.ellipse(0, 0, 70, 52, 0, 0, 7); g.fill(); g.stroke(); g.fillStyle = '#b9864a'; for (const [x, y] of [[-30, -10], [12, 18], [30, -22], [-8, 26]]) { g.beginPath(); g.arc(x, y, 7, 0, 7); g.fill(); } },
};

function limb(g, x, y, a1, a2, l1, l2) { // two-segment stick limb, returns the hand position
  const ex = x + Math.cos(a1) * l1, ey = y + Math.sin(a1) * l1, hx = ex + Math.cos(a2) * l2, hy = ey + Math.sin(a2) * l2;
  g.beginPath(); g.moveTo(x, y); g.lineTo(ex, ey); g.lineTo(hx, hy); g.stroke();
  g.beginPath(); g.arc(hx, hy, 15, 0, 7); g.fill();
  return [hx, hy];
}

/**
 * Draws the character. State: expr (see EXPRESSIONS), armL/armR, legSwing, look (-1..1 eye direction), talk (0-1),
 * blink, shades, sweat, hold (HELD key or function), holdTilt, holdScale, headBob.
 */
export function drawCharacter(ch, s) {
  const { look } = ch, g = ch.cv.getContext('2d');
  g.clearRect(0, 0, 768, 1024);
  g.save(); g.translate(128, 0);
  g.lineCap = g.lineJoin = 'round'; g.strokeStyle = INK; g.fillStyle = INK;
  // legs
  g.lineWidth = 13;
  limb(g, 220, 800, Math.PI / 2 + 0.15 + s.legSwing, Math.PI / 2 + 0.35 + s.legSwing, 95, 90);
  limb(g, 292, 800, Math.PI / 2 - 0.1 - s.legSwing, Math.PI / 2 + 0.25 - s.legSwing, 95, 90);
  // back arm
  limb(g, 360, 560, s.armR[0], s.armR[1], 100, 95);
  // body: pill / bean, with a sheen, seam, patch and buttons
  g.lineWidth = 12; g.fillStyle = look.suit;
  g.beginPath(); g.ellipse(256, 660, 118, 170, 0, 0, 7); g.fill(); g.stroke();
  g.fillStyle = 'rgba(255,255,255,.18)'; g.beginPath(); g.ellipse(215, 610, 40, 90, -0.2, 0, 7); g.fill();
  g.strokeStyle = 'rgba(0,0,0,.35)'; g.lineWidth = 5; g.beginPath(); g.moveTo(256, 500); g.lineTo(256, 800); g.stroke();
  if (look.patch) { g.fillStyle = look.patch; g.strokeStyle = INK; g.lineWidth = 5; g.beginPath(); g.arc(310, 590, 26, 0, 7); g.fill(); g.stroke(); g.fillStyle = '#fff'; g.beginPath(); g.arc(310, 590, 9, 0, 7); g.fill(); }
  for (const y of [640, 690, 740]) { g.fillStyle = INK; g.beginPath(); g.arc(232, y, 6, 0, 7); g.fill(); }
  if (look.drawBody) { g.save(); look.drawBody(g); g.restore(); }
  // front arm
  g.lineWidth = 13; g.strokeStyle = INK; g.fillStyle = INK;
  const hand = limb(g, 150, 560, s.armL[0], s.armL[1], 100, 95);
  // head
  const hx = 256, hy = 290 + (s.headBob || 0);
  g.fillStyle = '#ffffff'; g.lineWidth = 12; g.beginPath(); g.arc(hx, hy, 175, 0, 7); g.fill(); g.stroke();
  // hair
  g.fillStyle = look.hair; g.lineWidth = 9;
  if (look.hairStyle === 'swoop') { g.beginPath(); g.moveTo(120, 210); g.quadraticCurveTo(170, 80, 300, 110); g.quadraticCurveTo(360, 120, 380, 175); g.quadraticCurveTo(300, 140, 250, 175); g.quadraticCurveTo(190, 150, 120, 210); g.fill(); g.stroke(); }
  else if (look.hairStyle === 'curl') { g.beginPath(); g.moveTo(205, 130); g.bezierCurveTo(190, 40, 300, 30, 290, 95); g.bezierCurveTo(330, 70, 350, 120, 300, 135); g.closePath(); g.fill(); g.stroke(); }
  if (look.headset) { g.strokeStyle = '#2b2f36'; g.lineWidth = 14; g.beginPath(); g.arc(hx, hy, 190, Math.PI * 1.1, Math.PI * 1.9); g.stroke(); g.fillStyle = '#2b2f36'; g.beginPath(); g.ellipse(hx - 178, hy + 10, 26, 44, 0, 0, 7); g.fill(); g.lineWidth = 8; g.beginPath(); g.moveTo(hx - 170, hy + 40); g.quadraticCurveTo(hx - 140, hy + 120, hx - 60, hy + 105); g.stroke(); g.strokeStyle = INK; }
  if (look.drawHat) { g.save(); look.drawHat(g, hx, hy); g.restore(); }
  // eyes
  const ex = [hx - 62, hx + 62], ey = hy + 5, e = s.expr;
  g.fillStyle = INK; g.strokeStyle = INK; g.lineWidth = 9;
  if (e === 'laugh' || (e !== 'pain' && s.blink)) { for (const x of ex) { g.beginPath(); g.arc(x, ey + 6, 20, Math.PI * 1.1, Math.PI * 1.9); g.stroke(); } }
  else if (e === 'pain') { for (const [x, d] of [[ex[0], 1], [ex[1], -1]]) { g.beginPath(); g.moveTo(x - 20 * d, ey - 16); g.lineTo(x + 16 * d, ey); g.lineTo(x - 20 * d, ey + 16); g.stroke(); } }
  else { const r = e === 'shock' ? 24 : 16; for (const x of ex) { g.beginPath(); g.ellipse(x + (s.look || 0) * 8, ey, r * 0.8, r * 1.15, 0, 0, 7); g.fill(); } g.fillStyle = '#fff'; for (const x of ex) { g.beginPath(); g.arc(x + (s.look || 0) * 8 - 5, ey - 8, 5, 0, 7); g.fill(); } }
  if (s.shades) { g.fillStyle = INK; for (const x of ex) { g.beginPath(); g.roundRect(x - 50, ey - 28, 100, 56, 16); g.fill(); } g.lineWidth = 9; g.beginPath(); g.moveTo(ex[0] + 50, ey - 12); g.lineTo(ex[1] - 50, ey - 12); g.stroke(); g.strokeStyle = 'rgba(255,255,255,.7)'; g.lineWidth = 6; for (const x of ex) { g.beginPath(); g.moveTo(x - 30, ey - 12); g.lineTo(x - 12, ey - 20); g.stroke(); } g.strokeStyle = INK; }
  // brows carry most of the emotion
  g.lineWidth = 10;
  const browY = ey - (e === 'shock' ? 62 : 45);
  const tilt = { smug: [0.2, -0.15], skeptic: [0.25, -0.35], pain: [0.4, -0.4], shock: [-0.15, 0.15], laugh: [-0.1, 0.1], smile: [-0.05, 0.05], neutral: [0, 0] }[e] || [0, 0];
  for (const [i, x] of ex.entries()) { g.save(); g.translate(x, browY - (e === 'skeptic' && i === 1 ? 14 : 0)); g.rotate(tilt[i]); g.beginPath(); g.moveTo(-26, 0); g.lineTo(26, 0); g.stroke(); g.restore(); }
  if (look.glasses) { g.lineWidth = 8; for (const x of ex) { g.beginPath(); g.arc(x, ey, 40, 0, 7); g.stroke(); } g.beginPath(); g.moveTo(ex[0] + 40, ey); g.lineTo(ex[1] - 40, ey); g.stroke(); }
  // mouth
  const my = hy + 85; g.lineWidth = 9;
  if (e === 'smile') { g.beginPath(); g.arc(hx, my - 30, 50, Math.PI * 0.2, Math.PI * 0.8); g.stroke(); }
  else if (e === 'smug') { g.beginPath(); g.moveTo(hx - 42, my - 2); g.quadraticCurveTo(hx + 5, my + 20, hx + 48, my - 18); g.stroke(); }
  else if (e === 'skeptic' || e === 'neutral') { g.beginPath(); g.moveTo(hx - 34, my); g.lineTo(hx + 30, my - (e === 'skeptic' ? 10 : 0)); g.stroke(); }
  else { // open mouths: shock / pain / laugh, flapping with `talk`
    const open = { shock: [36, 46], pain: [62, 40], laugh: [66, 50] }[e] ?? [36, 46];
    g.fillStyle = '#7a1420'; g.beginPath();
    if (e === 'laugh') { g.moveTo(hx - open[0], my - 18); g.quadraticCurveTo(hx, my - 24, hx + open[0], my - 18); g.quadraticCurveTo(hx + open[0] * 0.6, my + open[1], hx, my + open[1]); g.quadraticCurveTo(hx - open[0] * 0.6, my + open[1], hx - open[0], my - 18); }
    else g.ellipse(hx, my + 6, open[0], open[1] * (0.8 + 0.2 * (s.talk || 0)), 0, 0, 7);
    g.fill(); g.stroke();
    g.fillStyle = '#e0566a'; g.beginPath(); g.ellipse(hx, my + open[1] * 0.55, open[0] * 0.5, open[1] * 0.28, 0, 0, Math.PI); g.fill();
  }
  if (s.sweat) { g.fillStyle = '#8fd3ff'; g.strokeStyle = INK; g.lineWidth = 5; g.beginPath(); g.moveTo(hx + 150, hy - 90); g.quadraticCurveTo(hx + 175, hy - 50, hx + 150, hy - 40); g.quadraticCurveTo(hx + 125, hy - 50, hx + 150, hy - 90); g.fill(); g.stroke(); }
  if (look.drawFace) { g.save(); look.drawFace(g, hx, hy, e); g.restore(); }
  // held item, drawn last so it sits in front of the face
  const item = typeof s.hold === 'function' ? s.hold : HELD[s.hold];
  if (item) { g.save(); g.translate(...hand); g.scale(s.holdScale || 1, s.holdScale || 1); g.strokeStyle = INK; item(g, s); g.restore(); }
  g.restore();
  ch.tex.needsUpdate = true;
}

/**
 * Positions, animates (zero-g bob, leg swing, blinking) and draws a character for time t.
 * Set `floating: false` in the state for characters standing on a floor (no bob), and `ground: g` (with y = g + 1)
 * to cast a soft shadow on that floor.
 * Blinks every 3.3 s; pass blink: false to force eyes open (e.g. thumbnails).
 */
export function placeCharacter(ch, x, y, z, s, t) {
  const bob = s.floating === false ? 0 : Math.sin(t * 1.7 + x) * 0.05;
  placeCutout(ch, x, y + bob, z, { ground: s.ground });
  ch.mesh.rotation.z = s.floating === false ? 0 : Math.sin(t * 1.1 + x) * 0.04;
  s.legSwing = (s.legSwing || 0) + Math.sin(t * 2.2 + x) * (s.floating === false ? 0.03 : 0.12);
  if (s.blink === undefined) s.blink = (t * 1000 % 3300) < 120;
  drawCharacter(ch, s);
}
