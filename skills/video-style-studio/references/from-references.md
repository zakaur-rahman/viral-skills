# Make a video from reference videos

The user gives 1–5 reference videos, either local files or URLs, and usually a new story. Goal: a new video that looks, moves and sounds like the references but tells the new story.

- **Part A** turns the references into a style profile.
- **Part B** makes the video.

If the user only wants the style saved ("learn this style"), stop after Part A.

This workflow uses the other skills bundled in this repository. Each one is a sibling folder of `<skill-dir>`, with its own SKILL.md. Read that SKILL.md the first time you use the skill:

| Skill | Used for |
|---|---|
| `watch` | Downloading URLs, transcripts, quick "what happens in this video" understanding |
| `rea-video` | Shot-by-shot breakdown: how each shot was made, cuts, camera, lighting, grade, characters, captions, music, sound effects, and remake notes |
| `reverse-video` | Hard numbers, measured the same way for theirs and ours: cuts, talking %, pauses, wpm, caption timing and size, palette, loudness, named sound effects; `compare.py` splits style (STEADY) from topic (VARIES) |
| `shot-director` | Planning the new shots in real camera language |
| `threejs-*` | Building the scene: lighting, materials, loaders, animation, shaders, post-processing |
| `still-to-film` | Shots that are moving photos or stills (depth parallax, push-ins on a still) |
| `webapp-testing` | Debugging a scene page in the browser when a render looks wrong |

## Part A: build the style profile

### A1. Get the files

Ask for a short slug for the style (for example `my-channel`) if the user didn't name one. Put everything under `<user-dir>/refs/<slug>/`.

- Local files: use them where they are.
- URLs: YouTube (normal, Shorts and youtu.be links), TikTok, Instagram, X and most other sites work. Download with:

  ```
  yt-dlp -f "bv*[height<=1080]+ba/b" --merge-output-format mp4 -o "<user-dir>/refs/<slug>/%(id)s.%(ext)s" <url>
  ```

  - yt-dlp missing: run `watch`'s setup, which installs it, or `pip install -U yt-dlp`.
  - Warning "No supported JavaScript runtime": YouTube needs one for reliable downloads. Ask the user to install Deno once (`winget install DenoLand.Deno`, `brew install deno`, or `curl -fsSL https://deno.land/install.sh | sh`).
  - Error "Sign in to confirm you're not a bot", or another 403: first update yt-dlp (`pip install -U yt-dlp`), because YouTube changes often. If it still fails, ask the user before adding `--cookies-from-browser chrome` (or their browser). That uses their own YouTube login. Otherwise, ask them to download the video themselves and give you the file.
  - Private, members-only or age-restricted videos need the cookies option, or a file from the user.

### A2. Understand each video (watch)

Run `watch` on each video with a question like *"Describe the story structure, the hook in the first 3 seconds, the characters, the narration style and the pacing."* This gives the transcript and a plain-language read. Use the transcript to measure narration pace (words per minute).

### A3. Break each video down (rea-video)

`rea-video` is a Python tool. If `rea-video --help` fails, ask the user before installing it. It needs Python 3.10+ and a few hundred MB:

```
pip install "rea-video[ocr] @ git+https://github.com/JuneYaooo/rea-video"
```

`rea-video`'s `references/setup.md` covers Windows and Python-version problems. Then, for each reference:

```
rea-video survey <video> -o <user-dir>/refs/<slug>/<n>
rea-video decompose <video> -o <user-dir>/refs/<slug>/<n> --lang en
rea-video summary <user-dir>/refs/<slug>/<n>/breakdown.json
```

**Always do the agent review step** (`rea-video review` → look at each shot's images and fill `review_answers.json` → `rea-video apply-review`), following `rea-video`'s SKILL.md. Without it no API key is used, but the characters, scenes and visual style stay empty ("No cast extracted"), and 3D, AI and code shots get mixed up. You are the vision model here.

Then read the breakdown pack in this order, and stop as soon as you have what you need:

1. `VIDEO.md`: verdict, how each part was made, plus a map of the other files
2. `video/rhythm.md`: every cut and keyframe, by frame number
3. `video/sound.md`: voice type, music BPM and key, and a table of sound effects with times and what's on screen when each fires (`sfx/` has the clips)
4. `video/cast.md` (characters, sets, props), `video/packaging.md` (captions and text styles), `video/remake.md` (remake notes per shot), and `packaging/timeline.json` (exact caption times and positions)
5. `shots/shot_XXX.jpg` for any shot you need to see

The automatic sound-effect detection is an estimate. It can mislabel a sound or miss one, so check it against `audio.png` and the cut times.

### A3b. Measure them (reverse-video, recommended)

`reverse-video` turns what rea-video describes into numbers, and Part B measures our video with the same tool, so the two can be compared row by row. It needs its own Python venv and downloads about 3 GB of models on first use (Whisper, Demucs, AST, CLAP), so **ask the user once before setting it up** (its SKILL.md, "Setup"; `doctor.py` lists what is missing). If they decline, skip this step: rea-video and `narrate.mjs`'s pace report still cover the basics.

For each reference, then across all of them:

```
$PY -I <reverse-video>/scripts/fetch.py <video or url> <user-dir>/refs/<slug>/measure/<n>
$PY -I <reverse-video>/scripts/measure.py <user-dir>/refs/<slug>/measure/<n>
$PY -I <reverse-video>/scripts/listen.py <user-dir>/refs/<slug>/measure/<n>
$PY -I <reverse-video>/scripts/compare.py <user-dir>/refs/<slug>/measure/* --out <user-dir>/refs/<slug>/measure/compare.md
```

Read each `summary.md`, then `compare.md`. **STEADY rows are the style** and become targets in the profile: talking %, wpm while talking, longest pause, cuts per minute, shot length, caption words, hold, size and position, brightness, saturation, loudness. **VARIES rows are the topic**: don't make them rules.

When rea-video's description and reverse-video's numbers disagree, the numbers win. Known case: rea-video reported "no music, dense sound effects" for Rick's Clips, but reverse-video heard a tense music bed 97–100% of the time in all 6 references and only 0–7 added effects per video. A quiet bed under a loud voice is easy to miss by ear and by description.

### A4. Merge into one profile

Copy `<skill-dir>/references/styles/_template.md` to `<user-dir>/styles/<slug>.md` and fill every section with what **holds across the references**. Where they differ, give the range or the most common choice. Everything has to be buildable:

- **Look:** palette as hex values (from the report or sampled from the frames), key/fill/rim light with directions and colour temperatures, grade, post-processing
- **Cast:** each recurring character (shape, proportions, materials, palette, face, outfit, how they move), described well enough to rebuild in Three.js. Add sets and props.
- **Camera & pacing:** mean and range of shot length from `rhythm.md`, the camera moves in `shot-director` vocabulary, and the transition types with their durations
- **Text & captions:** font style, size, position, colours, outline and highlight, plus the animation each caption uses to enter, from the packaging timeline
- **Audio:**
  - voice: gender, energy, words per minute, and a close edge-tts voice
  - music: genre, BPM, mood, and where it gets louder or quieter
  - a sound-effect map: which event triggers which sound, for example "whoosh on every cut" or "pop on each caption word"
- **Hook & structure:** what the first 3 seconds do, and how a video is built from start to end
- **Targets:** the STEADY numbers from A3b, each with its range across the references (for example `talking 97–99%`, `longest pause ≤ 0.35 s`, `caption height 9–11% of width`). Pass the talking % to `narrate.mjs --talk=`.
- **Three.js recipe** and **critique checklist**, written for this style

Make a contact sheet for the profile (`ffmpeg -loglevel error -y -i <best ref> -vf "fps=1/2,scale=480:-1,tile=4x4" -frames:v 1 <user-dir>/contact-sheets/<slug>.png`). At the top of the profile, add `refs: <user-dir>/refs/<slug>/` so Part B can open the breakdowns.

Show the user a 5–8 line summary of the profile, then continue. **Say plainly what the toolkit can't match**: for example, cartoon cutout characters against a channel of photoreal 3D people, or skin without hair and pores. A video can match every number and still not look like the references.

**Two piles.** Sort the profile into what to keep and what should be the user's own, and show both before building:
- **Keep (what makes the videos work):** pace, talking %, story shape, hook pattern, caption timing and design, a camera that keeps moving, the mix and loudness.
- **Theirs to replace (what makes the videos theirs):** recurring characters and mascots, the channel's name, logos and text, music, voice. Ask the user for their own (characters, colours, fonts, music mood, voice), or offer three suggestions unlike the channel's. See "Copy vs. recreate" below.

## Part B: make the new video

Follow SKILL.md steps 2–6 with this profile as the style guide, plus these additions.

- **Structure:** rewrite the user's story into the references' structure: the same hook pattern, beat lengths and ending. Keep the user's facts and plot. Change the shape only.
- **Shot list:** write it with `shot-director`. Each shot gets its move, framing and intent, and shot lengths follow the reference rhythm. When a shot plays the same role as a reference shot (hook, reveal, punchline), match that shot's framing and its timing to the nearest frame.
- **Building:** use the `threejs-*` skills for anything beyond the template. Rebuild the cast from the profile. For photo-based shots, use `still-to-film`.
- **Sound:** follow the profile's sound-effect map in `cues.json`, pick the closest bed and BPM, and use the matching edge-tts voice at the measured pace.
- **Fidelity check:** after the critique loop, measure your own `demo.mp4` exactly as the references were measured (with sound: measure the final MP4 that has the mix, never a silent render), in a new folder for each render:
  - with reverse-video: `fetch.py`, `measure.py` and `listen.py` on the video, then `compare.py` with the reference folders. Every row of ours outside the references' range is a gap.
  - without it: `rea-video decompose` on the video, compared on average shot length, transition types, palette, caption style, BPM and sound-effect density.

  Fix the biggest gap first, one per round (SKILL.md step 5). Report the comparison to the user as a short table: theirs (range), ours, and whether it's inside.

## Copy vs. recreate

The references show *how* to make the video. The new video is made from scratch:

- **Look, lighting, camera, pacing, editing, caption design, sound design:** match as closely as you can. Craft isn't owned.
- **Characters:** if the references are the user's own videos, or the user says they have the rights, rebuild their characters faithfully. Otherwise, design new characters in the same design language (same proportions, rendering style and palette logic), not copies of a channel's recurring characters or mascots.
- **Audio:** never put the references' actual music, sound effects or voice into the new video, unless the user owns them. In that case `rea-video`'s `stems/` has them separated. Otherwise recreate them: a bed and BPM that match, similar effects, and a similar TTS voice. Never clone a real person's voice.
- **Text and logos:** don't reproduce a channel's name, logo, watermark or intro.
