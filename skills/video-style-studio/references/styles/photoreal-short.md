aliases: zack d films, zack d. films, zackdfilms, photoreal 3d short, realistic 3d short, what-if short

# Style: Photoreal 3D "what happens if" short

> Source: starter guide, not frame-analysed. Teach it from real clips for a closer match.

## Format
- 1080×1920, 30 fps, vertical short
- 20–60 s

## Look
- Photoreal: image-based lighting from an HDRI, PBR materials, depth of field, filmic tone mapping
- Palette follows the HDRI. Slightly desaturated with clean whites.
- Post: ACES tone mapping, subtle bloom, bokeh depth of field on close-ups, light film grain

## Characters & assets
- **Do not model from primitives.** Fetch:
  - HDRI: Poly Haven (CC0), 2k `.hdr`, loaded with `RGBELoader` → `PMREMGenerator` → `scene.environment`
  - PBR textures: Poly Haven or ambientCG (CC0), with albedo, normal and roughness maps
  - Rigged humans and props: CC0 GLBs (Quaternius, Poly Pizza, Poly Haven models), loaded with `GLTFLoader`, animated with `AnimationMixer`, which you update from `t`
- Body close-ups (anatomy, injuries): stylised anatomical models, never gore

## Camera & pacing
- Shot length 1.5–3 s
- Moves: slow push-ins, extreme close-ups, macro shots with shallow depth of field, over-the-shoulder
- Transitions: hard cuts, the occasional smash cut to an X-ray or cutaway view

## Text & captions
- Clean white sans with a soft shadow, word by word, centred low

## Audio
- Calm, curious narration ("this is what happens if…"), cinematic SFX, little music

## Three.js recipe
- Drive the `AnimationMixer` with `mixer.setTime(t)`, not `update(delta)`, so it stays deterministic
- Use `BokehPass` from `three/addons/postprocessing/` for depth of field
- `renderer.toneMapping = ACESFilmicToneMapping` and `outputColorSpace = SRGBColorSpace`

## Critique checklist
- No pink or black (missing) textures, and the HDRI is loaded (reflections present)
- Hands and feet make contact with the objects and floor they touch
- No T-poses or bind poses visible
- Depth-of-field focus is on the subject
- Asset credits written to `credits.md`
