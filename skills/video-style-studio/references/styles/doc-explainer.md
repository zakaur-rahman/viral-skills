aliases: vox, netflix docs, netflix documentary, documentary explainer, motion graphics explainer, explainer

# Style: Documentary explainer (motion graphics)

> Source: starter guide, not frame-analysed. Teach it from real clips for a closer match.

## Format
- 1920×1080, 30 fps (long-form), or 1080×1920 for a short cut
- Demo 20 s. Full videos run 5–15 min.

## Look
- Palette: off-white paper #f2efe8, ink #1d1d1f, a single highlighter accent #ffd400 or #e63946, muted secondaries #6b7f99 / #a3b18a
- Mostly 2D/2.5D: maps, charts, archival-style photos in frames, paper textures. 3D is used sparingly for depth (parallax layers).
- Post: subtle paper grain overlay (5% noise) and a slight vignette

## Characters & assets
- Few or no characters. Uses diagrams, maps, labelled callouts and quote cards.
- Maps: simplified country shapes (GeoJSON → SVG), with highlighted regions that fill in

## Camera & pacing
- Shot length 3–6 s, cut to narration sentences
- Moves: slow push-ins (Ken Burns) and parallax pans across layered planes
- Transitions: hard cuts, wipes along the accent colour, and match cuts between a chart and a map

## Text & captions
- Headline in a condensed serif or grotesk, heavy weight, left aligned
- Callout labels with thin leader lines. Underlines drawn on with stroke-dashoffset.
- Key numbers count up

## Audio
- Calm, authoritative narration of about 150 wpm, ambient synth bed, soft clicks on reveals

## Three.js recipe
- Build layers as textured planes at different z values. The camera dollies slowly for parallax.
- Do charts and maps as HTML/SVG overlays, animated with CSS or from `t`. That is easier than WebGL text.
- Research step: if the story makes factual claims, check them first and list the sources in `credits.md`

## Critique checklist
- Every number or claim on screen matches `shots.md`
- Text readable for 1.5 s or more before it leaves
- Only one accent colour per shot
- Nothing jitters during a Ken Burns move (sub-pixel shimmer on text means: render text in HTML, not on a texture)
