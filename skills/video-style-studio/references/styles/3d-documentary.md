aliases: fern, 3d documentary, long-form 3d documentary, investigative 3d

# Style: Long-form 3D documentary

> Source: starter guide, not frame-analysed. Teach it from real clips for a closer match.

## Format
- 1920×1080, 24 fps, cinematic
- Demo 20 s. Full videos run 10–30 min.

## Look
- Palette: desaturated cool blues and slates (#1c2733, #3c5266, #8fa3b8) with warm tungsten practical lights (#ffb36b)
- Lighting: low-key. Directional rim light, warm practical point lights in frame, volumetric-feel fog.
- Post: bloom on the practicals, vignette, light grain, slight letterbox feel

## Characters & assets
- Stylised mid-poly humans with minimal or no faces, on realistic props (desks, monitors, vehicles, buildings)
- Rigged CC0 GLB characters, recoloured to neutral clothing

## Camera & pacing
- Shot length 3–5 s, cut on narration beats
- Moves: slow, deliberate dolly-ins, orbits and crane reveals. Never handheld shake.
- Transitions: hard cuts. Fade to black with a chapter title card between sections.

## Text & captions
- Minimal on-screen text. Chapter cards in a thin serif, centred on black. Locations and dates in small caps, lower left.

## Audio
- Calm, investigative narration of about 135–150 wpm, ambient room tone, low risers before reveals

## Three.js recipe
- `scene.fog = new FogExp2('#1c2733', 0.035)`, practicals as `PointLight` with bloom (`UnrealBloomPass`)
- Characters from GLB, with `AnimationMixer.setTime(t)` (idle, typing, walking clips)
- Crane: animate the camera along a `CatmullRomCurve3` with eased progress

## Critique checklist (this style needs it most)
- **Physics and contact:** hands on keyboards, feet on floors, objects never pass through each other. Check every 1 s frame.
- Camera moves are smooth (no velocity jumps between shots)
- Warm/cool contrast is present in every shot
- Run a separate critique sub-agent pass on the frames if you can
