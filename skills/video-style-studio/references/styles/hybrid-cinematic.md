aliases: zelva studios, zelva, hybrid cinematic, cinematic story short, ai cinematic

# Style: Hybrid cinematic story short (3D + generative video)

> Source: starter guide, not frame-analysed. Teach it from real clips for a closer match.
> **Costs money:** the full style needs a paid generative-video API. Without one, it falls back to a pure Three.js version.

## Format
- 1080×1920, 24 fps, vertical short
- 30–60 s

## Look
- Cinematic grade: teal shadows (#16313a), warm skin and highlights (#f0b27a), crushed blacks, anamorphic-style flares
- Mix of 2D illustrated plates and 3D scenes, with generated video clips for hero moments
- Post: grain, vignette, letterbox bars (2.39:1 inside the vertical frame for "cinema" shots)

## Characters & assets
- Original characters, kept consistent through one reference image per character that is reused in every generation prompt

## Camera & pacing
- Shot length 2–4 s, building to faster cuts at the climax
- Moves: slow push-ins, low-angle hero shots, rack focus
- Transitions: hard cuts, flash-to-white on impacts

## Text & captions
- Elegant serif captions, small, lower third, fade in and out

## Audio
- Dramatic narration, orchestral or trailer music, deep booms on cuts

## Generative pipeline (optional, paid)
- Needs an API key from the user's chosen provider, for example kie.ai (which resells video and image models such as Seedance). Read it from an environment variable such as `KIE_API_KEY`. **Never** write a key into files.
- Look up the provider's current API docs before calling it. Model names and endpoints change.
- **Ask the user before every batch of paid calls**, with a cost estimate
- Generated clips go into `assets/`. They play in the scene as `VideoTexture`s, or are cut in with FFmpeg after the Three.js render.

## Fallback (free)
- Without a key: build every shot in Three.js with the grade above, and use illustrated 2D plates as parallax layers

## Critique checklist
- Character looks the same across generated and 3D shots
- Grade is consistent between generated and rendered footage
- Letterbox shots line up (no 1-pixel gaps)
