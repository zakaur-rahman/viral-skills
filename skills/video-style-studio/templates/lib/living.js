// Living painted backgrounds: one still + its depth map becomes a scene with real parallax and motion inside it.
// Shader: depth parallax (truck/pedestal from camera offset, dolly from camera push), water ripples + glints,
// foliage sway, fire breathing, star twinkle, drifting sky. FX layers: fire glow, smoke, embers, fireflies, birds.
// Everything is a pure function of time (seeded), as the scene contract requires.
import * as THREE from 'three';

const VERT = `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`;
const FRAG = `
uniform sampler2D map, depth; uniform float time, hasDepth, waterOn, swayOn, skyOn, dim;
uniform vec2 par, water; uniform float push, skyV; uniform vec3 tint;
varying vec2 vUv;
float hash(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float noise(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.0-2.0*f);
  return mix(mix(hash(i), hash(i+vec2(1,0)), f.x), mix(hash(i+vec2(0,1)), hash(i+vec2(1,1)), f.x), f.y); }
void main(){
  float d = hasDepth > 0.5 ? texture2D(depth, vUv).r : 0.5;                // near = bright
  vec2 uv = vUv + par * (d - 0.35);                                        // truck / pedestal parallax
  uv = 0.5 + (uv - 0.5) / (1.0 + push * (d - 0.35));                       // dolly: near grows faster than far
  vec3 c = texture2D(map, uv).rgb;
  // foliage: dark green/teal masses in the upper half move with the wind (far ones less)
  float leaf = swayOn * smoothstep(0.02, 0.12, c.g - c.r) * smoothstep(0.35, 0.65, uv.y) * smoothstep(0.75, 0.3, length(c));
  uv.x += leaf * 0.0035 * sin(time * 1.4 + uv.y * 9.0 + noise(uv * 5.0) * 4.0);
  // water: blue-ish pixels inside the water band ripple and flow
  c = texture2D(map, uv).rgb;
  float w = waterOn * step(water.x, uv.y) * step(uv.y, water.y) * smoothstep(0.02, 0.1, c.b - c.r);
  uv += w * (vec2(noise(uv * vec2(30.0, 140.0) + vec2(time * 0.7, 0.0)), noise(uv * vec2(25.0, 120.0) - vec2(time * 0.5, 0.0))) - 0.5) * 0.006;
  // sky drifts slowly to the side (clouds)
  float sky = skyOn * smoothstep(skyV, skyV + 0.08, uv.y) * smoothstep(0.0, 0.08, c.b - c.r);
  uv.x += sky * time * 0.004;
  vec3 col = texture2D(map, uv).rgb;
  float lum = dot(col, vec3(0.3, 0.59, 0.11));
  // fire and lantern light breathes
  float fire = smoothstep(0.7, 0.95, col.r) * smoothstep(0.25, 0.5, col.r - col.b) * smoothstep(0.35, 0.6, col.g);
  col *= 1.0 + fire * (0.18 * sin(time * 11.0 + uv.x * 50.0) + 0.22 * (noise(uv * 25.0 + vec2(0.0, -time * 3.0)) - 0.5));
  // glints on the water
  col += w * vec3(0.9, 0.95, 1.0) * pow(noise(uv * vec2(160.0, 420.0) + vec2(time * 1.2, 0.0)), 14.0) * 1.6;
  // stars twinkle: small bright points in a dark sky
  float star = (1.0 - skyOn) * smoothstep(0.62, 0.85, lum) * smoothstep(0.55, 0.7, uv.y) * (1.0 - fire);
  col *= 1.0 + star * 0.6 * sin(time * 4.0 + hash(floor(uv * 260.0)) * 40.0);
  gl_FragColor = vec4(col * tint * dim, 1.0);
  #include <colorspace_fragment>
}`;

const radial = (inner, outer) => { const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d');
  const gr = g.createRadialGradient(64, 64, 0, 64, 64, 64); gr.addColorStop(0, inner); gr.addColorStop(1, outer); g.fillStyle = gr; g.fillRect(0, 0, 128, 128);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; };
const softPuff = (() => { const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d');
  for (const [x, y, r] of [[64, 70, 40], [44, 60, 28], [84, 58, 30], [64, 44, 28]]) { const gr = g.createRadialGradient(x, y, 0, x, y, r); gr.addColorStop(0, 'rgba(255,255,255,.55)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.fillRect(0, 0, 128, 128); }
  return new THREE.CanvasTexture(c); })();
const hash = (n) => { const x = Math.sin(n * 127.1) * 43758.5453; return x - Math.floor(x); };

/** height: world height of the plate (centred at the origin, z = 0). */
export function livingBackground(scene, height) {
  const uniforms = { map: { value: null }, depth: { value: null }, time: { value: 0 }, hasDepth: { value: 0 }, waterOn: { value: 0 }, swayOn: { value: 1 },
    skyOn: { value: 0 }, skyV: { value: 0.7 }, dim: { value: 1 }, par: { value: new THREE.Vector2() }, water: { value: new THREE.Vector2(0, 0) }, push: { value: 0 }, tint: { value: new THREE.Color('#ffffff') } };
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.ShaderMaterial({ uniforms, vertexShader: VERT, fragmentShader: FRAG }));
  mesh.renderOrder = -10; scene.add(mesh);
  const glowTex = radial('rgba(255,190,90,.9)', 'rgba(255,120,40,0)'), dotTex = radial('rgba(255,240,180,1)', 'rgba(255,200,80,0)');
  const add = (n, tex, blending = THREE.AdditiveBlending) => Array.from({ length: n }, () => { const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false, blending })); m.visible = false; scene.add(m); return m; });
  const glows = add(8, glowTex), smoke = add(36, softPuff, THREE.NormalBlending), sparks = add(60, dotTex), flies = add(24, dotTex);
  const birdCv = document.createElement('canvas'); birdCv.width = 64; birdCv.height = 32;
  const birds = add(5, new THREE.CanvasTexture(birdCv), THREE.NormalBlending);
  let cfg = null, size = [1, 1];
  const world = (u, v) => [(u - 0.5) * size[0], (v - 0.5) * size[1]];

  return {
    mesh,
    /** cfg: { map, depth?, water?: [v0, v1], sway?, sky?: v, tint?, dim?, fires?: [[u, v, s]], lanterns?: [[u, v]], smoke?: [[u, v, s]], embers?: [[u, v]], fireflies?: n, birds?: n } */
    use(c) {
      cfg = c; const img = c.map.image; size = [height * img.width / img.height, height];
      mesh.scale.set(size[0], size[1], 1); mesh.position.set(0, 0, 0); mesh.visible = true;
      uniforms.map.value = c.map; uniforms.depth.value = c.depth ?? null; uniforms.hasDepth.value = c.depth ? 1 : 0;
      uniforms.waterOn.value = c.water ? 1 : 0; uniforms.water.value.set(...(c.water ?? [0, 0]));
      uniforms.swayOn.value = c.sway === false ? 0 : 1; uniforms.skyOn.value = c.sky ? 1 : 0; uniforms.skyV.value = c.sky ?? 0.7;
      uniforms.tint.value.set(c.tint ?? '#ffffff'); uniforms.dim.value = c.dim ?? 1;
    },
    /** Call every frame after the camera is placed. base: the shot's resting camera position [x, y, z]. */
    update(t, camera, base = [0, 0, 10]) {
      uniforms.time.value = t;
      // a camera move of the plate's full width shifts near layers ~1.2x further than far ones
      uniforms.par.value.set(-(camera.position.x - base[0]) / size[0] * 1.2, -(camera.position.y - base[1]) / size[1] * 1.2);
      uniforms.push.value = (base[2] - camera.position.z) * 0.12;
      [...glows, ...smoke, ...sparks, ...flies, ...birds].forEach((m) => (m.visible = false));
      if (!cfg) return;
      const fl = (k) => 0.75 + 0.15 * Math.sin(t * 9 + k * 3) + 0.1 * Math.sin(t * 23 + k * 7);
      [...(cfg.fires ?? []).map((f) => [...f, 1.0]), ...(cfg.lanterns ?? []).map((f) => [...f, 0.45, 0.6])].slice(0, glows.length).forEach(([u, v, s = 1, a = 1], k) => {
        const [x, y] = world(u, v), m = glows[k]; m.visible = true; m.position.set(x, y, 0.05); m.scale.setScalar(1.6 * s * fl(k)); m.material.opacity = 0.55 * a * fl(k); });
      // smoke: puffs rise, drift with the wind and fade; each source loops on its own phase
      (cfg.smoke ?? []).forEach(([u, v, s = 1], j) => { const [x, y] = world(u, v);
        for (let i = 0; i < 12 && j * 12 + i < smoke.length; i++) { const life = 5.5, k = ((t + i * life / 12 + j * 1.7) % life) / life, m = smoke[j * 12 + i];
          m.visible = true; m.position.set(x + Math.sin(i * 2.1 + k * 3) * 0.12 + k * 0.9 * s, y + k * 3.2 * s, 0.08);
          m.scale.setScalar((0.3 + k * 1.4) * s); m.material.color.set('#c9c3bb'); m.material.opacity = 0.45 * Math.sin(Math.PI * Math.min(1, k * 1.3)) * (1 - k); m.rotation.z = i + k; } });
      // embers: sparks that rise fast, flicker and wink out
      (cfg.embers ?? []).forEach(([u, v], j) => { const [x, y] = world(u, v);
        for (let i = 0; i < 20 && j * 20 + i < sparks.length; i++) { const life = 1.6 + hash(i + j) * 1.2, k = ((t + hash(i * 3 + j) * life) % life) / life, m = sparks[j * 20 + i];
          m.visible = true; m.position.set(x + (hash(i * 7) - 0.5) * 0.5 + Math.sin(t * 3 + i) * 0.1 * k, y + k * (1.6 + hash(i) * 1.4), 0.1);
          m.scale.setScalar(0.06 + 0.04 * hash(i * 5)); m.material.opacity = (1 - k) * (0.6 + 0.4 * Math.sin(t * 30 + i)); } });
      // fireflies: wander slowly, pulse on and off
      for (let i = 0; i < (cfg.fireflies ?? 0) && i < flies.length; i++) { const m = flies[i];
        const [x, y] = world(0.1 + 0.8 * hash(i * 13), 0.3 + 0.45 * hash(i * 17));
        m.visible = true; m.position.set(x + Math.sin(t * 0.7 + i) * 0.4, y + Math.sin(t * 0.9 + i * 2) * 0.25, 0.2);
        m.scale.setScalar(0.09); m.material.color.set('#d9ff8a'); m.material.opacity = Math.max(0, Math.sin(t * 1.7 + i * 2.3)) ** 2; }
      // birds: small flapping V shapes crossing the sky
      if (cfg.birds) { const g = birdCv.getContext('2d');
        for (let i = 0; i < cfg.birds && i < birds.length; i++) { const m = birds[i], k = ((t * 0.05 + hash(i * 9)) % 1);
          const [x, y] = world(-0.1 + 1.2 * k, 0.8 + 0.12 * hash(i * 4));
          m.visible = true; m.position.set(x, y + Math.sin(t * 2 + i) * 0.05, 0.3); m.scale.set(0.28, 0.14, 1);
          m.material.opacity = 0.8; m.rotation.z = 0; m.userData.flap = Math.sin(t * 9 + i * 1.3); }
        g.clearRect(0, 0, 64, 32); g.strokeStyle = '#2c2c34'; g.lineWidth = 4; g.lineCap = 'round';
        const f = Math.sin(t * 9) * 10; g.beginPath(); g.moveTo(6, 16 - f); g.quadraticCurveTo(20, 10, 32, 18); g.quadraticCurveTo(44, 10, 58, 16 - f); g.stroke();
        birds[0].material.map.needsUpdate = true; }
    },
  };
}
