---
name: video-style-studio
description: Turns a story, script or topic into a rendered MP4 that looks, moves and sounds like reference videos the user provides, or like a named YouTube channel or style (3D stickman, documentary explainer, pixel explainer, blocky storytime, photoreal 3D short, 3D documentary, hybrid cinematic, or any style it has learned). It reverse-engineers the references shot by shot: characters, lighting, camera, pacing, captions, music and sound effects. It then builds the new video in code with Three.js, adds voiceover, music and sound effects, renders with Playwright and FFmpeg, and checks its own frames against the references. Use when the user gives reference videos (files or URLs) and a new story to make in that style, names a channel or style for a story, or wants a channel's style learned or saved.
---

# Video Style Studio

`<skill-dir>` below means the folder this SKILL.md is in. `<user-dir>` means `~/.video-style-studio` (create it when needed). It holds the styles the user teaches you, so they survive updates of this skill.

## 0. First-use setup

Check these once per machine and fix what is missing:

1. `node -v` (18+) and `ffmpeg -version` work. If FFmpeg is missing, tell the user how to install it (Windows: `winget install Gyan.FFmpeg`, macOS: `brew install ffmpeg`, Linux: their package manager).
2. `<skill-dir>/scripts/node_modules` exists. If not, run `npm install` and `npx playwright install chromium` in `<skill-dir>/scripts`.
3. Only for reference videos: Python 3.10+. `watch` and `rea-video` each have their own setup step, which their SKILL.md files describe. Run them the first time you need them.

## Which task?

- **The user gave reference videos**, with or without a story: read `<skill-dir>/references/from-references.md` and follow it. It builds a style profile from the videos, then makes the story through steps 2–6 below. With no story, it saves the profile and stops.
- **The user gave a story and named a style or channel:** follow steps 1 to 6. If a learned profile for that name has a `refs:` line, read `from-references.md` Part B too.

Sibling folders of `<skill-dir>` hold the bundled helper skills: `watch`, `rea-video`, `shot-director`, `still-to-film`, `webapp-testing` and `threejs-*`. Use them where these steps point to them.

## 1. Load exactly one style

Style guides live in `<user-dir>/styles/*.md` (learned, these win) and `<skill-dir>/references/styles/*.md` (bundled; skip `_template.md`). Each guide starts with an `aliases:` line. Match what the user said, whether a channel name or a style name, against filenames and aliases. Read **only** the matching guide, plus `<user-dir>/contact-sheets/<slug>.png` if it exists.

No match: tell the user which bundled style is closest. Then offer to learn the real style from 2–5 reference videos they provide (files or URLs).

The bundled guides are starting points written without frame analysis. If the user cares about matching a channel closely, suggest teaching it from real clips.

## 2. Shot list

Create `video/<project-slug>/` in the current workspace. Write `shots.md` with one row per shot: time range, what we see, the camera move, the on-screen text and the narration line. Use the shot length, camera language and pacing from the style guide. Describe camera moves in `shot-director`'s vocabulary.

- **Make a 10–20 second demo first** unless the user asked for the full length. Scale up only after they approve the demo.

### Narration (shot timing comes from it)

Write the narration into `video/<slug>/narration.txt`, **one line per shot**. An empty line makes a short silent shot. Then:

```
node <skill-dir>/scripts/narrate.mjs video/<slug>/narration.txt video/<slug> [voice=en-US-GuyNeural] [rate=+0%] [gap=0.3] [--max-pause=0.3] [--talk=95]
```

This writes `narration.wav` and `timings.json` (`{ total, shots: [{ from, to, text, words: [{ w, from, to }] }] }`). The scene reads `timings.json`, so every shot lasts exactly as long as its line. `words` holds the exact time of every spoken word, for word-by-word captions. The trailing silence edge-tts adds is trimmed, so pacing is tight. Render for `total` seconds, plus a short hold at the end if the last shot needs to land.

- It prints a **pace report**: talking % (time with speech), words per minute while talking, and the longest pause and where it is. Pass the style profile's measured talking % as `--talk=` and it warns when the narration falls short. Fix that with a lower `gap` or `--max-pause` before rendering anything.
- Each spoken line is cached in `video/<slug>/.tts-cache/`. After a network error, or after editing one line, a rerun only fetches what changed. Failed requests are retried with pauses.
- The script needs `edge-tts`, a free tool that uses Microsoft's online voices. If `pip install edge-tts` hasn't been run, ask the user before installing it.
- Pick the voice and rate to match the style guide's narration notes. `edge-tts --list-voices` shows the options. Raise `rate` (for example `+15%`) if the demo runs longer than 20 s.
- If the demo is over 20 s, shorten the lines, don't speed the voice up past about `+20%`.
- **Match the reference pace, and never stretch.** Set rate and gap from the style profile's measured words per minute; continuous narration styles use `gap` 0.05–0.08 and `--max-pause=0.12`–`0.18` (the voice otherwise pauses about 0.6 s at every full stop inside a line). Never slow the voice, lengthen gaps or hold shots to reach a target length. For continuous styles, leave commas out of `narration.txt`: edge-tts pauses at every comma, which a fast narrator doesn't (captions drop punctuation anyway). If the story is short, the video is short. End it about 1 s after the last word with `loadTimings([], (total) => total + 1)`, and render for that length.
- If the user brings their own voiceover, skip the script. Time the shots to their file instead (`ffprobe` gives its duration).
- If edge-tts can't be used (no internet, or the user declines), make a captions-only video.

### Music & sound effects

Write `video/<slug>/cues.json` from the style guide's Audio section, then run `node <skill-dir>/scripts/mix_audio.mjs video/<slug>`. It writes `mix.wav`, which is the file you pass to `--audio=`. Narration (if present) and music are mixed, the music ducks under the voice, and everything is normalized to -14 LUFS, or to `"lufs"` when the style measured another loudness (Zack D. Films: -11).

```json
{
  "music": "drone",
  "musicVolume": 0.3,
  "bpm": 110,
  "duration": 20,
  "sfx": [
    { "at": "shot 3", "sound": "riser", "duration": 2 },
    { "at": "shot 4", "sound": "boom", "volume": 0.5 },
    { "word": "clogs", "sound": "ding" },
    { "at": 6.2, "sound": "pop" },
    { "at": "shot 5", "offset": 1.5, "sound": "assets/door.wav" }
  ]
}
```

- **music:** a built-in bed, or a file path relative to the project. Beds: `suspense` (cinematic minor strings, the one audio classifiers hear as "tense suspense music"; explainers), `pizzicato` (sneaky comedy plucks), `chase` (fast minor ostinato with hits; action), `drone` (documentary, calm), `tension` (heartbeat and dark drone; reads as sound effects, not music) and `pulse` (upbeat). `bpm` sets the tempo of `suspense`, `pizzicato`, `chase` and `pulse`.
- **Music sections:** `"music"` can also be a list, for a score that changes with the story: `[{ "music": "pizzicato", "from": 0, "to": { "word": "no", "shot": 3 } }, { "music": "chase", "from": "shot 4", "to": "shot 7" }]`. `from`/`to` take seconds, `"shot N"` or a word cue; a gap between sections is silence. Each section can set its own `volume`.
- **sfx sounds:** `whoosh` (cuts and fast moves), `boom` (big reveals, the "vine boom"), `impact` (hits and punches), `riser` (builds into a moment, and **ends** on its cue), `pop` (caption or word pop-ins), `click` (UI and counters), `ding` (correct answers and wins), plus comedy beats: `scratch` (record scratch), `buzzer` (wrong answer), `gunshot`, `sting` (horror stab), `slide` (slide whistle), `splat`, `crickets` (awkward silence; set `duration`), `boing`, `hooves` (set `duration`), `choir` (angelic reveal) and `gasp`. A file path also works, e.g. a TTS shout with echo.
- **When:** `"word": "clogs"` fires the moment that word is spoken. Add `"shot": N` to search one shot only, or `"nth": 2` for the word's second occurrence. You can also use `"at"`: seconds, or `"shot N"` for the start of shot N. Prefer `word` or `shot N`, which stay in sync when the narration changes. `offset` shifts the sound in seconds. `duration` only matters when there is no narration.
- Put booms and impacts in narration gaps. If one has to sit under speech, keep its volume at 0.5 or below. A good default is one sound effect per cut at most, so it doesn't turn into noise. Match the style's measured effect count: many explainer channels use only 1–5 per video and let the music carry the mood.
- **The built-in sounds are synthesized**: free, license-free and the same on every render, but plain. For better music, the user can give a track. Free sources are the YouTube Audio Library and Pixabay Music; credit the track in `credits.md` if its license asks for that. **Never use commercial songs**, because platforms claim or mute them.
- `mix_audio.mjs` fails if the length is wrong or the mix clips. Fix the volumes it names.

## 3. Build the scene

**Choose the renderer first.** Read `references/photoreal.md` when the style is photoreal (realistic people, scanned materials, Zack D. Films-like). In short: use Three.js for stylised styles, Three.js with `lib/photoreal.js` for photoreal objects, and Blender (`scripts/render_blender.mjs` with `scripts/blender/vss.py`) for photoreal humans. The rest of this step is the Three.js path.

**Character-driven cartoon shorts** (the user's own characters and painted backgrounds, actors who walk, talk, fight and react): use the **stage** instead of writing scene code. Read `references/stage.md`. In short:
1. `scripts/rig/build_cast.py` rigs a character sheet: live limbs, props in the hands and live faces.
2. `still-to-film`'s `prep_plate.py` gives each painting a depth map.
3. A director's `timeline.json` drives `templates/stage.html`: actions, expressions, talking, eye-lines, camera moves, labels, effects and captions, all timed to narration words.
4. `scripts/make_short.mjs` runs the whole chain: narration, character voices with lip-sync, a check, the mix, review stills, the render and QA.

**Story only, no art (zero-asset mode):** the stage also draws characters, animals, props, the host and whole sets in code from a short spec (`cast.<id>.spec`, `scenes.<id>.set`; see "Zero-asset mode" in `references/stage.md`). If the user gives only a story or a topic, write the script yourself (hook, one line per shot, at the style's pace), then the timeline with specs and sets, then `cues.json`, and run `make_short.mjs` on the bare folder.


Start from the template and its toolkit: copy `<skill-dir>/templates/scene.html` to `video/<project-slug>/index.html` **and** `<skill-dir>/templates/lib/` to `video/<project-slug>/lib/`. Build with the toolkit rather than re-writing helpers. It already handles the pitfalls below.

- `lib/core.js`:
  - `loadTimings(fallbackShots, videoLength)`, giving `shots`, `wordTime(i, word)` and `shotAt(t)`
  - `after(t, at, len)` for moves timed to words
  - `cameraRig(camera)`, giving `look(...)` and chained `moveCam(...)`
  - `wordCaptions(el, shots, { group })` for captions: one word at a time by default, or 2–3 word phrases with `group: 3` (they also split at pauses in the speech)
  - `particles(parent, {...})` for instanced grains, sparks and crumbs, with culling already off
  - `seeded`, `ease`, `lerp`, `talk`, `shake` and `canvasTex`
- `lib/cutout-character.js`: the flat 2D cartoon character rig for the "3D sets + 2D characters" styles.
  - `createCharacter`, `placeCharacter` and `pose`
  - expressions: `neutral`, `smile`, `smug`, `skeptic`, `shock`, `pain`, `laugh`
  - extras: shades, sweat, glasses, a headset, and held items (`HELD`, or pass a function)
  - `floating: false` for characters standing on a floor, `blink: false` for stills and thumbnails
  - costume hooks on the look: `drawBody`, `drawHat` and `drawFace`, for uniforms, hats, moustaches and beards
  - `ground: 0` (placed at `y = 1`) gives a soft contact shadow on the floor
  - `createCutout` and `placeCutout` handle non-human cutouts (animals, signs) with the same shadow

Add new reusable pieces to `lib/` in the project. Keep the scene file for the story: sets, props and one function per shot.

Keep the scene contract, or the render breaks:

- **Time:** all animation is a pure function of `performance.now()/1000`. The renderer controls that clock. Never animate with `setTimeout`, `setInterval` or `Date.now()`.
- **Randomness:** seeded only, so renders are repeatable.
- **Ready flag:** load every asset (GLB, HDRI, textures, fonts) first, then set `window.__ready = true`. Do it outside `requestAnimationFrame`, because rAF is frozen until rendering starts.
- **Async frames:** a scene that needs more than one synchronous call per frame (for example `photoreal.js` path tracing) sets `window.__busy = true` until the frame is drawn, and the renderer waits for it.
- **Paths:** assets go in `video/<project-slug>/assets/` and are loaded by relative path. The renderer serves the folder over http.
- **Overlays:** captions and graphics are HTML/CSS on top of the canvas, driven by the same `t`.
- **Shot timing:** the template loads `timings.json` before `__ready` and maps each narration line onto a shot. Keep one shot per narration line.
- **Moving particles:** set `frustumCulled = false` on any `InstancedMesh` or `Points` whose instances move between shots. three.js caches their bounds from the first frame they are drawn, then silently skips drawing them anywhere outside those bounds.
- **Three.js:** load from the CDN import map in the template. Use addons such as `GLTFLoader`, `RGBELoader` and `EffectComposer` from `three/addons/`.

Assets: when the style guide asks for realism, download free CC0 assets instead of modelling from primitives. Good sources are Poly Haven (HDRIs, PBR textures, models), ambientCG (textures) and Quaternius or Poly Pizza (CC0 rigged characters, as GLB). List every asset with its source and license in `video/<project-slug>/credits.md`.

For implementation details beyond the template (PBR materials, GLB loading and animation, shaders, post-processing, performance), read the matching `threejs-*` skill. For shots built from still images, use `still-to-film`. If a scene misbehaves in a way the render log doesn't explain, use `webapp-testing` to open the page and inspect it.

What may be copied from a channel and what must be recreated: see "Copy vs. recreate" in `references/from-references.md`.

## 4. Render

```
node <skill-dir>/scripts/render_video.mjs video/<slug>/index.html video/<slug>/demo.mp4 <seconds> <fps> <width> <height> [--audio=video/<slug>/mix.wav]
```

Use the resolution from the style guide: 1080×1920 for shorts, 1920×1080 for long-form. The script prints scene errors and stops at once if the scene crashes. It also fails if nothing animates. Read its output before you look at frames.

**While iterating, render stills instead of video.** They take seconds instead of minutes:

```
node <skill-dir>/scripts/render_video.mjs video/<slug>/index.html video/<slug>/stills --frames=2,8.5,12,30 --size=540x960
```

Add `--workers=3` to a full render to draw frames in several browser tabs at once (measured: 1.4× faster with 4 workers on a GTX 1650, where the GPU is the limit; the gain depends on the GPU). It needs the scene contract's pure-function-of-time rule, like stills do.

This writes `still_000.png`, `still_001.png`, ... in time order, plus `sheet.png` with all of them. Pick times that land on the beats you changed (a word, a camera move, a reaction), and look at `sheet.png`. Render the full video once the stills are right.

## 5. Critique loop (mandatory)

Check the stills of each shot while fixing. Then check the final video at one frame per second:

```
ffmpeg -loglevel error -i video/<slug>/demo.mp4 -vf "fps=1,scale=180:-1,tile=10x6" -frames:v 1 video/<slug>/critique.png
```

Look at every frame. Compare it against the style guide's look and critique checklist, and against the contact sheet if there is one. Check for:

- Meshes clipping or passing through each other, characters floating above or sinking into the ground, hands not touching what they hold
- Stiff poses: characters frozen while they should be moving
- Lighting, colour, fog or camera framing that drifts from the guide
- Captions that are cut off, overlap the subject or fall outside the safe area
- Empty or black frames, or an unloaded (pink or black) texture
- Audio: draw the narration and the mix as stacked waveforms (`ffmpeg -i narration.wav -i mix.wav -filter_complex "[0]aresample=48000,showwavespic=s=1200x120:colors=cyan[a];[1]showwavespic=s=1200x120:colors=orange[b];[a][b]vstack" waves.png`). Check that no sound effect towers over speech, and that each effect lands on its cut.

**With references, look at ours beside theirs**, at the same beat (the hook, a reveal, the payoff), at full size:

```
node <skill-dir>/scripts/side.mjs video/<slug>/side.png video/<slug>/demo.mp4@2.0 <ref.mp4>@1.5 video/<slug>/demo.mp4@20 <ref.mp4>@24
```

Most big gaps are found by eye this way (caption size, how wet the surfaces are, how close the camera is), not by a number.

**One gap per round.** Each round: name the single biggest gap (what a viewer would notice first), fix only that, re-render stills, and check the fix moved what it was meant to and nothing else. Undo a fix that didn't help instead of stacking another on it. Log each round in `video/<slug>/REVISIONS.md`:

```markdown
## Round 3: captions half the reference's size
- Gap: theirs ~10% of frame width per line height, ours 6% (side.png row 1)
- Fix: phrase preset size 0.064 -> 0.1, y 0.74 -> 0.78
- Checked: side.png after; captions now match within ~10%
```

Every few rounds, score six counts out of 10: look, motion, pace, captions, sound, story. Write them as "Claude scored it" (they are judgements, and they drift upward). Next to them, list the measured numbers (talking %, wpm, longest pause, shot length) so the scores stay honest.

Stop after 3 rounds by default, or keep going for as long as the user asked. Report anything still wrong. When the video was made from references, also run the fidelity check in `from-references.md` Part B. If you can start a sub-agent, give it the frames and the style guide for an independent critique. It catches things the author misses.

## 6. Deliver

Give the user the MP4 path, its length and resolution, and 1–2 lines on what the critique fixed. Then ask whether to produce the full-length version, or what to change.
