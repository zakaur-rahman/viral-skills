aliases: rick's clips, ricks clips, ricks-clips, stickman, 3d background stickman

# Style: 3D world + 2D stickmen

> Source: starter guide, not frame-analysed. Teach it from real clips for a closer match.

## Format
- 1080×1920, 30 fps, vertical short
- 30–60 s

## Look
- Palette: warm daylight. Sky #8fc7ff→#dff1ff, ground #b9a27a, accents #ff5a3c / #ffd23f
- Lighting: one strong sun (DirectionalLight, soft shadows), sky/ground HemisphereLight fill. Bright and readable, no fog.
- Post: light bloom only, no grain
- Background: simple 3D environments (rooms, streets, fields) built from boxes and planes with flat colour materials

## Characters & assets
- Characters are 2D black stick figures (round head, line limbs, about 6 px stroke at 1080 wide) drawn on a canvas texture and billboarded into the 3D scene, so they stay flat but sit in 3D space
- Poses are keyframed by limb angle. Expressions are minimal (dot eyes, line mouth) or absent.
- Props are simple 3D primitives

## Camera & pacing
- Shot length 1.5–3 s. Fast and punchy.
- Moves: mostly static or slow push-in. Quick snap zooms on punchlines.
- Transitions: hard cuts and the occasional whip pan

## Text & captions
- Bold white sans with black outline, 2–4 words at a time, centred in the lower third, popping in word by word (scale 0.8→1 over 80 ms)

## Audio
- Fast conversational narration, light background music, pop or whoosh SFX on cuts

## Three.js recipe
- Stick figure: draw it on an `OffscreenCanvas` every frame, from a pose object (`{headX, headY, limbs: [[angle, len]...]}`), into a `CanvasTexture` on a `PlaneGeometry`. Turn the plane toward the camera with `quaternion.copy(camera.quaternion)`.
- Contact shadow: a dark transparent circle on the ground under each figure
- Use `MeshToonMaterial` or `MeshLambertMaterial` for the environment

## Critique checklist
- Figure feet touch the ground (no floating)
- Stick-figure line weight stays the same between shots
- Limbs actually move during speech (no frozen pose for more than 1 s)
- Bright, even exposure in every frame
