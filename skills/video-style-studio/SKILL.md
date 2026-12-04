---
name: video-style-studio
description: Turns a story, script or topic into a rendered MP4 in the visual style of a named YouTube channel or style (3D stickman, documentary explainer, pixel explainer, blocky storytime, photoreal 3D short, 3D documentary, hybrid cinematic, or any style the user has taught it). Builds the video in code with Three.js and renders it with Playwright and FFmpeg, then checks its own frames. Use when the user gives a story and names a channel or style to make a video in, or gives reference videos and asks to learn, clone or save a channel's style.
---

# Video Style Studio

`<skill-dir>` below means the folder this SKILL.md is in. `<user-dir>` means `~/.video-style-studio` (create it when needed). It holds the styles the user teaches you, so they survive updates of this skill.

## 0. First-use setup

Check these once per machine and fix what is missing:

1. `node -v` (18+) and `ffmpeg -version` work. If FFmpeg is missing, tell the user how to install it (Windows: `winget install Gyan.FFmpeg`, macOS: `brew install ffmpeg`, Linux: their package manager).
2. `<skill-dir>/scripts/node_modules` exists. If not, run `npm install` and `npx playwright install chromium` in `<skill-dir>/scripts`.

## Which task?

- **The user gave reference videos and wants a style learned or saved:** read `<skill-dir>/references/learn-style.md` and follow it. Stop here.
- **The user gave a story or topic and a style:** follow steps 1 to 6.

## 1. Load exactly one style

Style guides live in `<user-dir>/styles/*.md` (learned, these win) and `<skill-dir>/references/styles/*.md` (bundled; skip `_template.md`). Each guide starts with an `aliases:` line. Match what the user said, whether a channel name or a style name, against filenames and aliases. Read **only** the matching guide, plus `<user-dir>/contact-sheets/<slug>.png` if it exists.

No match: tell the user which bundled style is closest. Then offer to learn the real style from 2–5 reference clips they provide.

The bundled guides are starting points written without frame analysis. If the user cares about matching a channel closely, suggest teaching it from real clips.

## 2. Shot list

Create `video/<project-slug>/` in the current workspace. Write `shots.md` with one row per shot: time range, what we see, the camera move, the on-screen text and the narration line. Use the shot length, camera language and pacing from the style guide.

- **Make a 10–20 second demo first** unless the user asked for the full length. Scale up only after they approve the demo.

### Narration (shot timing comes from it)

Write the narration into `video/<slug>/narration.txt`, **one line per shot**. An empty line makes a short silent shot. Then:

```
node <skill-dir>/scripts/narrate.mjs video/<slug>/narration.txt video/<slug> [voice=en-US-GuyNeural] [rate=+0%] [gap=0.3]
```

This writes `narration.wav` and `timings.json` (`{ total, shots: [{ from, to, text }] }`). The scene reads `timings.json`, so every shot lasts exactly as long as its line. Render for `total` seconds.

- The script needs `edge-tts`, a free tool that uses Microsoft's online voices. If `pip install edge-tts` hasn't been run, ask the user before installing it.
- Pick the voice and rate to match the style guide's narration notes. `edge-tts --list-voices` shows the options. Raise `rate` (for example `+15%`) if the demo runs longer than 20 s.
- If the demo is over 20 s, shorten the lines, don't speed the voice up past about `+20%`.
- If the user brings their own voiceover, skip the script. Time the shots to their file instead (`ffprobe` gives its duration).
- If edge-tts can't be used (no internet, or the user declines), make a captions-only video.

### Music & sound effects

Write `video/<slug>/cues.json` from the style guide's Audio section, then run `node <skill-dir>/scripts/mix_audio.mjs video/<slug>`. It writes `mix.wav`, which is the file you pass to `--audio=`. Narration (if present) and music are mixed, the music ducks under the voice, and everything is normalized to -14 LUFS.

```json
{
  "music": "drone",
  "musicVolume": 0.3,
  "bpm": 110,
  "duration": 20,
  "sfx": [
    { "at": "shot 3", "sound": "riser", "duration": 2 },
    { "at": "shot 4", "sound": "boom", "volume": 0.5 },
    { "at": 6.2, "sound": "pop" },
    { "at": "shot 5", "offset": 1.5, "sound": "assets/door.wav" }
  ]
}
```

- **music:** a built-in bed, or a file path relative to the project. The beds are `drone` (documentary, calm), `tension` (suspense, heartbeat) and `pulse` (upbeat, uses `bpm`).
- **sfx sounds:** `whoosh` (cuts and fast moves), `boom` (big reveals), `impact` (hits and crashes), `riser` (builds into a moment, and **ends** on its cue), `pop` (caption or word pop-ins), `click` (UI and counters), `ding` (correct answers and wins). A file path also works.
- **at:** seconds, or `"shot N"` for the start of shot N in `timings.json`. Prefer `"shot N"`, which stays in sync when the narration changes. `offset` shifts the sound in seconds. `duration` only matters when there is no narration.
- Put booms and impacts in narration gaps. If one has to sit under speech, keep its volume at 0.5 or below. A good default is one sound effect per cut at most, so it doesn't turn into noise.
- **The built-in sounds are synthesized**: free, license-free and the same on every render, but plain. For better music, the user can give a track. Free sources are the YouTube Audio Library and Pixabay Music; credit the track in `credits.md` if its license asks for that. **Never use commercial songs**, because platforms claim or mute them.
- `mix_audio.mjs` fails if the length is wrong or the mix clips. Fix the volumes it names.

## 3. Build the scene

Start from `<skill-dir>/templates/scene.html`. Copy it to `video/<project-slug>/index.html` and keep its contract, or the render breaks:

- **Time:** all animation is a pure function of `performance.now()/1000`. The renderer controls that clock. Never animate with `setTimeout`, `setInterval` or `Date.now()`.
- **Randomness:** seeded only, so renders are repeatable.
- **Ready flag:** load every asset (GLB, HDRI, textures, fonts) first, then set `window.__ready = true`. Do it outside `requestAnimationFrame`, because rAF is frozen until rendering starts.
- **Paths:** assets go in `video/<project-slug>/assets/` and are loaded by relative path. The renderer serves the folder over http.
- **Overlays:** captions and graphics are HTML/CSS on top of the canvas, driven by the same `t`.
- **Shot timing:** the template loads `timings.json` before `__ready` and maps each narration line onto a shot. Keep one shot per narration line.
- **Three.js:** load from the CDN import map in the template. Use addons such as `GLTFLoader`, `RGBELoader` and `EffectComposer` from `three/addons/`.

Assets: when the style guide asks for realism, download free CC0 assets instead of modelling from primitives. Good sources are Poly Haven (HDRIs, PBR textures, models), ambientCG (textures) and Quaternius or Poly Pizza (CC0 rigged characters, as GLB). List every asset with its source and license in `video/<project-slug>/credits.md`.

Never reproduce a channel's logo, watermark, intro, mascot or recurring characters, or its name, in the video. Match the *style*, and make the characters original.

## 4. Render

```
node <skill-dir>/scripts/render_video.mjs video/<slug>/index.html video/<slug>/demo.mp4 <seconds> <fps> <width> <height> [--audio=video/<slug>/mix.wav]
```

Use the resolution from the style guide: 1080×1920 for shorts, 1920×1080 for long-form. Do quick test renders at half size and 15 fps. The script prints scene errors and warns when nothing is animating. Read its output before you look at frames.

## 5. Critique loop (mandatory)

```
ffmpeg -loglevel error -i video/<slug>/demo.mp4 -vf "fps=1,scale=540:-1" video/<slug>/critique/f_%03d.jpg
```

Look at every frame. Compare it against the style guide's look and critique checklist, and against the contact sheet if there is one. Check for:

- Meshes clipping or passing through each other, characters floating above or sinking into the ground, hands not touching what they hold
- Stiff poses: characters frozen while they should be moving
- Lighting, colour, fog or camera framing that drifts from the guide
- Captions that are cut off, overlap the subject or fall outside the safe area
- Empty or black frames, or an unloaded (pink or black) texture
- Audio: draw the narration and the mix as stacked waveforms (`ffmpeg -i narration.wav -i mix.wav -filter_complex "[0]aresample=48000,showwavespic=s=1200x120:colors=cyan[a];[1]showwavespic=s=1200x120:colors=orange[b];[a][b]vstack" waves.png`). Check that no sound effect towers over speech, and that each effect lands on its cut.

Fix the defects, re-render, and check again. Stop after 3 passes and report anything still wrong. If you can start a sub-agent, give it the frames and the style guide for an independent critique. It catches things the author misses.

## 6. Deliver

Give the user the MP4 path, its length and resolution, and 1–2 lines on what the critique fixed. Then ask whether to produce the full-length version, or what to change.
