aliases: engineered within, engineeredwithin, pixel explainer, pixelated 3d, low-res 3d

# Style: Pixelated 3D explainer

> Source: starter guide, not frame-analysed. Teach it from real clips for a closer match.

## Format
- 1080×1920, 30 fps, vertical short
- 30–60 s

## Look
- Palette: saturated, limited (12–16 colours). Deep navy #10142b background, cyan #3ee8ff, magenta #ff3ea5, lime #b6ff3e, white
- The 3D scene is rendered at low internal resolution (about 1/6 scale) and upscaled with nearest-neighbour, so it looks chunky and pixelated
- Hard-edged shadows, flat or toon shading, optional palette quantisation

## Characters & assets
- Simple low-poly machines, cutaway engineering models, exploded views
- Parts slide apart and snap back together to explain how things work

## Camera & pacing
- Cuts on the music beat (100–128 BPM). Shot length = 2 or 4 beats.
- Moves: steady orbits around the object, fast zooms into a component
- Transitions: hard cuts on the beat, with a 2-frame pixel dissolve

## Text & captions
- Pixel or monospace font, uppercase, white with a 1-pixel dark drop shadow, labels pointing at parts

## Audio
- Upbeat electronic or chiptune track. **Cut timing comes from the track's beat grid:** get the BPM (from the user or by ear) and put every cut at `n * 60/BPM` seconds.

## Three.js recipe
- `renderer.setPixelRatio(1)` with `renderer.setSize(w/6, h/6, false)`, and the canvas CSS `width:100%;height:100%;image-rendering:pixelated`
- `MeshToonMaterial` with a 3-step gradient map. `DirectionalLight` shadows with `PCFShadowMap` off (hard edges).
- Optional: a `ShaderPass` that quantises colours to the palette

## Critique checklist
- Pixels stay crisp, never blurry: check the canvas CSS scaling
- Cuts land on beat timestamps (check them against `shots.md`)
- Labels point at the right part after it moves
