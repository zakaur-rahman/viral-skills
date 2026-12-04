# Learn a new style from reference videos

Goal: turn 2–5 reference clips into a style guide `<user-dir>/styles/<slug>.md` that step 1 of SKILL.md picks up by itself. No other registration is needed.

## 1. Collect

Ask the user for 2–5 **local video files** (their best-performing or most typical videos) and a short slug, such as `fern` or `space-explainer`. Work in a temp folder (`<tmp>` below).

## 2. Extract

For each clip:

```
# 1 frame per second, first 60 s, for close reading
ffmpeg -loglevel error -t 60 -i <clip> -vf "fps=1,scale=640:-1" <tmp>/<n>/f_%03d.jpg

# cut timestamps, for pacing: each "pts_time:" line is a hard cut
ffmpeg -t 120 -i <clip> -vf "select='gt(scene,0.3)',showinfo" -f null - 2>&1 | grep -o "pts_time:[0-9.]*"
```

Make one contact sheet from the most typical clip. It covers 32 s, so add `-ss <start>` to choose which 32 s:

```
ffmpeg -loglevel error -y -i <clip> -vf "fps=1/2,scale=480:-1,tile=4x4" -frames:v 1 <user-dir>/contact-sheets/<slug>.png
```

## 3. Analyse

Look at the frames. Write down only things that can be built in code. "Moody" is useless. "Key light #ffb070 from the upper left, fog #0d1420 starting 6 m out, bloom strength 0.4" is useful.

- **Look:** palette as hex values (sample from the frames), key/fill/rim lighting, fog, post-processing (bloom, grain, vignette, chromatic aberration, pixelation), background.
- **Characters & assets:** 2D sprites, stick figures, low-poly, blocky, stylized rigs or photoreal PBR? Faces? How they move.
- **Camera:** typical FOV (wide, normal or tele), camera moves (static, dolly, orbit, crane, whip pan, shake) and their speed.
- **Pacing:** mean and range of shot length, from the cut timestamps. Transition types.
- **Text:** font style, weight, size relative to the frame, position, colour, outline, how words appear (pop-in, typewriter, word-by-word).
- **Audio:** music energy and narration pace. Compute words per minute only if a transcript is available. Otherwise write "unknown".

## 4. Save

Copy `<skill-dir>/references/styles/_template.md` to `<user-dir>/styles/<slug>.md` and fill in every section. Put the channel name and any other names the user might type on the `aliases:` line.

The contact sheet and frames are the creator's footage. Keep them on this machine. If the user shares the style, share only the `.md`.

## 5. Validate

Offer a 10-second demo with a sample story (SKILL.md steps 2 to 6). Compare it against the contact sheet, and tighten the guide where they differ.
