# Photoreal videos: choosing a renderer

Three ways to build a video, from fastest to most realistic. Pick per video, or even per shot, then combine the clips with FFmpeg.

| | Three.js (cartoon / stylised) | Three.js + photoreal.js | Blender (EEVEE / Cycles) |
|---|---|---|---|
| Good for | 2D cutout characters, motion graphics, explainers, stylised 3D | Photoreal objects, macro props, anatomy, product shots | **Photoreal humans**, full Zack D. Films-style scenes |
| Assets | Built in code | Poly Haven scans (HDRI, PBR, models) | Poly Haven scans + MPFB humans (CC0 MakeHuman) |
| Speed per frame (GTX 1650) | ~0.05–0.5 s | Raster: ~0.1–0.5 s. Path traced at 64 samples: ~4 s at 540×960 (~15 s at full size), plus about 1.5 min of one-time shader compiling. | EEVEE: about 2.5 s at 540×960. Cycles: about 9 s at 540×960. Both take more at full size. |
| A 60 s video | Minutes | Raster: minutes. Path traced: hours. | EEVEE: about 1.5–4 h. Cycles: an overnight job. |

Rules of thumb:
- **Stylised or cartoon style:** Three.js.
- **Photoreal people:** Blender with EEVEE for the whole video. Use Cycles only for thumbnails and a few hero shots.
- **Photoreal objects or anatomy without people:** Three.js with `photoreal.js` (raster). Add path tracing only to short hero shots.
- **Always iterate with stills first.** Both runners take `--frames=...`.

## Three.js + photoreal.js

`templates/lib/photoreal.js` (copied with `lib/`):

- `await hdri(renderer, scene, 'assets/<id>_2k.hdr', { background, intensity, rotationY })`: image-based lighting
- `await pbr('assets', '<texture-id>', { res: '2k', repeat })`: scanned `MeshPhysicalMaterial`
- `await model('assets/<id>/<id>.gltf')`: a Poly Haven (or any) glTF model, with shadows enabled
- `await pathTracer(renderer, scene, camera, { samples: 48 })`, then call `pt.render({ moved })` in the frame loop instead of `renderer.render`. Pass `moved: true` when objects move, not just the camera. It sets `window.__busy`, so the renderer waits for each traced frame. Path tracing needs three extra import-map entries, listed at the top of the file.

Get assets with `node <skill-dir>/scripts/assets.mjs search <words> [hdris|textures|models]` and `... get <id> video/<slug>/assets --res=2k`. Everything on Poly Haven is CC0, and `credits.md` is written for you.

## Blender

One-time setup per machine (ask the user first: it downloads about 1 GB):

1. Install Blender 4.2+: `winget install BlenderFoundation.Blender`, `brew install --cask blender`, or the Linux package.
2. Install the MPFB extension: `blender --online-mode -c extension install -s -e mpfb`.
3. Download the CC0 MakeHuman packs (`*_cc0.zip`) from https://static.makehumancommunity.org/assets/assetpacks/index.html. At minimum get `makehuman_system_assets`, `skins01`/`skins02`, `shirts01` and `pants01`, plus optionally `eyebrows01` and `eyelashes01`. Put them in `~/.video-style-studio/blender/assetpacks/`, then run `blender -b -P <skill-dir>/scripts/blender/install_asset_packs.py -- ~/.video-style-studio/blender/assetpacks`. It prints the skins, clothes and hair you can use.

A scene is `video/<slug>/scene.py`, using `scripts/blender/vss.py`. It mirrors the Three.js toolkit: one function per narration line, `shot(p, t)`, with moves timed to words through `tim.word_time(i, 'word')` and `vss.after()`.

```python
import sys, os; sys.path.insert(0, os.environ['VSS_BLENDER_LIB'])
import vss
vss.setup()                                            # engine/size/fps/samples come from the command line
vss.world_hdri('assets/kloofendal_43d_clear_puresky_2k.hdr', show=False)   # HDRI light, flat backdrop
vss.backdrop_gradient()                                # Zack D. Films sky blue (or vss.backdrop_color(rgb))
vss.plane(60, material=vss.material('grass', (0.12, 0.45, 0.06), roughness=0.85))
vss.sun(3.5, (50, 0, 140))
man = vss.human(gender=1, age=0.45, muscle=0.6, skin='young_caucasian_male',
                clothes=['male_casualsuit01', 'shoes01'], hair='short02', eyebrows='eyebrow001', eyelashes='eyelashes01')
RELAXED = {'upperarm01.L': (0, 80, -12), 'upperarm01.R': (0, -80, 12), 'lowerarm01.L': (0, 0, 10), 'lowerarm01.R': (0, 0, -10)}
cam = vss.camera(lens=50)
tim = vss.load_timings('timings.json', end=lambda total: total + 1)
def s1(p, t):
    vss.pose(man, RELAXED, reset=True)
    vss.look(cam, (0.7, -4.4, 1.35), (0, 0, 1.05))
vss.run(tim, [s1])
```

Render:

```
node <skill-dir>/scripts/render_blender.mjs video/<slug>/scene.py video/<slug>/stills --frames=1,8,20 --size=540x960
node <skill-dir>/scripts/render_blender.mjs video/<slug>/scene.py video/<slug>/demo.mp4 --engine=EEVEE --samples=32 \
     --audio=video/<slug>/mix.wav --captions=phrase --view=Standard
```

- `--captions=word|phrase` burns in captions built from `timings.json`, matching the Three.js caption styles.
- `--view=Standard` gives saturated colour (bright Shorts look, e.g. Zack D. Films). The default, AgX, is softer and more cinematic.
- `--exposure=<stops>` and `--saturation=<x>` set the grade. Match the style's measured brightness and saturation (reverse-video, or `ffmpeg ... signalstats` on stills): Zack D. Films is `--view=Standard --exposure=-0.85 --saturation=1.35`. Saturation is applied when encoding (and to the stills sheet), under the captions.
- `--engine=CYCLES` is the physically accurate path tracer. Its GPU (OptiX or CUDA) is turned on automatically.

Humans:
- **Always clothed.** Never use the skins named `with_genitals`.
- **Pose with `vss.pose(body, {bone: (x, y, z) degrees})`**, using MPFB default-rig bone names:
  - arms: `upperarm01/02`, `lowerarm01/02`, `clavicle`, `hand`
  - spine and head: `spine01`–`05`, `neck01`–`03`, `head`
  - legs: `upperleg01/02`, `lowerleg01/02`
  - add `.L` / `.R` for the side
- **Arm directions:** on this rig, +Y lowers the left upper arm to the side and −Y lowers the right.
- **Animate by changing the pose with `t`:** gestures, head turns, breathing. For walking or complex motion, `human(rig='mixamo')` gives a Mixamo-compatible skeleton for retargeted animation.

## Critique additions for photoreal

- **Scale:** objects are at real-world size, so a splinter is millimetres across.
- **Contact:** feet on the floor, objects resting on surfaces with contact shadows. Raster Three.js has no contact shadows from an HDRI alone, so add a shadow-casting light or use path tracing.
- **No uncanny faces:** keep humans at medium distance or in profile unless the shot needs a close-up, and check close-ups at full size.
- **Noise:** path-traced and Cycles frames need enough samples. Grain that flickers between frames shows in video even when a still looks fine.
