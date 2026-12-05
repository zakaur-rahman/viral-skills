// Photoreal helpers for Three.js scenes: Poly Haven HDRI lighting, scanned PBR materials, glTF models, and an
// optional path-tracing mode (physically accurate light: soft shadows, bounce light, real reflections).
// Assets come from scripts/assets.mjs (node assets.mjs get <id> assets --res=2k), served from the scene folder.
//
// Path tracing needs these import-map entries in the scene (next to "three"):
//   "three/examples/jsm/": "https://cdn.jsdelivr.net/npm/three@0.170.0/examples/jsm/",
//   "three-mesh-bvh": "https://cdn.jsdelivr.net/npm/three-mesh-bvh@0.8.3/build/index.module.js",
//   "three-gpu-pathtracer": "https://cdn.jsdelivr.net/npm/three-gpu-pathtracer@0.0.23/build/index.module.js"
import * as THREE from 'three';
import { RGBELoader } from 'three/addons/loaders/RGBELoader.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

/** Light (and optionally show) the scene with an .hdr. Returns the texture. */
export async function hdri(renderer, scene, url, { background = false, intensity = 1, rotationY = 0 } = {}) {
  const tex = await new RGBELoader().loadAsync(url);
  tex.mapping = THREE.EquirectangularReflectionMapping;
  scene.environment = tex; scene.environmentIntensity = intensity;
  if ('environmentRotation' in scene) scene.environmentRotation.y = rotationY;
  if (background) { scene.background = tex; if ('backgroundRotation' in scene) scene.backgroundRotation.y = rotationY; }
  return tex;
}

/** MeshPhysicalMaterial from Poly Haven texture maps: <folder>/<id>_<map>_<res>.jpg. repeat tiles the texture. */
export async function pbr(folder, id, { res = '2k', repeat = 1, ...extra } = {}) {
  const loader = new THREE.TextureLoader();
  const load = async (map, color = false) => {
    try {
      const t = await loader.loadAsync(`${folder}/${id}_${map}_${res}.jpg`);
      t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(repeat, repeat); t.anisotropy = 8;
      if (color) t.colorSpace = THREE.SRGBColorSpace;
      return t;
    } catch { return null; }
  };
  const [map, normalMap, roughnessMap, aoMap] = await Promise.all([load('diff', true), load('nor_gl'), load('rough'), load('ao')]);
  return new THREE.MeshPhysicalMaterial({ map, normalMap, roughnessMap, aoMap, roughness: 1, ...extra });
}

/** Load a glTF/GLB (e.g. a Poly Haven model folder: <folder>/<id>/<id>.gltf). Shadows on by default. */
export async function model(url, { shadows = true } = {}) {
  const gltf = await new GLTFLoader().loadAsync(url);
  if (shadows) gltf.scene.traverse((o) => { if (o.isMesh) { o.castShadow = o.receiveShadow = true; } });
  return gltf;
}

/**
 * Path-traced rendering for the frame loop. Each call to render() traces `samples` passes for the current state,
 * so every video frame is fully converged (the renderer's virtual clock waits for it).
 *   const pt = await pathTracer(renderer, scene, camera, { samples: 48 });
 *   function frame() { ...set the scene for t...; pt.render({ moved: true }); requestAnimationFrame(frame); }  // not awaited
 * moved: objects or materials changed this frame (rebuilds the scene's BVH; costs more than a camera-only move).
 * Cost grows with samples x resolution: try 24-64 samples, and use it for macro/product/anatomy shots.
 */
export async function pathTracer(renderer, scene, camera, { samples = 48, bounces = 5, glossyFilter = 0.5 } = {}) {
  const { WebGLPathTracer } = await import('three-gpu-pathtracer');
  const pt = new WebGLPathTracer(renderer);
  pt.tiles.set(1, 1); pt.bounces = bounces; pt.filterGlossyFactor = glossyFilter; pt.renderToCanvas = true; pt.minSamples = 0;
  // Its start delay and raster fade-in run on performance.now(), which the renderer's virtual clock freezes
  // within a frame: without these, tracing never starts and you'd see the plain raster image.
  pt.renderDelay = 0; pt.fadeDuration = 0;
  pt.setScene(scene, camera);
  // Shaders compile in the background and nothing is traced until they finish; wait here (real timers still run
  // under the virtual clock) so every rendered frame is traced.
  for (let i = 0; i < 600 && (pt.renderSample(), pt.isCompiling); i++) await new Promise((r) => setTimeout(r, 50));
  return {
    tracer: pt,
    // Async per-frame work: sets window.__busy so render_video.mjs waits for the traced frame before its screenshot.
    render({ moved = false } = {}) {
      window.__busy = true;
      return (async () => {
        if (moved) pt.setScene(scene, camera); else pt.updateCamera();
        for (let i = 0; i < 600 && (pt.renderSample(), pt.isCompiling); i++) await new Promise((r) => setTimeout(r, 20));
        pt.reset();
        for (let i = 0; i < samples; i++) pt.renderSample();
        window.__busy = false;
      })();
    },
  };
}
