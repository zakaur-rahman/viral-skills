# Video Style Studio

Agent skills for **Claude Code** and **Google Antigravity**. Give it 2–3 reference videos and your story, and it makes a new video that looks, moves and sounds like the references:
- It breaks the references down shot by shot: characters, lighting, camera, pacing, captions, music and sound effects.
- It builds your story in code with Three.js and adds voiceover, music and sound effects.
- It renders a frame-perfect MP4, then checks the result against the references.

You can also just name a style ("make this in the Fern style"). There is no Blender, no GPU render farm, and no paid API needed for the core pipeline.

[![render test](https://github.com/zakaur-rahman/viral-skills/actions/workflows/test.yml/badge.svg)](https://github.com/zakaur-rahman/viral-skills/actions/workflows/test.yml)

```
/video-style-studio
Style: Fern
Story: In 1999, a $125 million NASA orbiter was lost because one team used metric units and the other used imperial.
```

![22-second demo: the Mars Climate Orbiter story in the 3D documentary style](docs/demo.gif)

*This is the result of that prompt: a 22-second, 1080p demo with voiceover, music and sound effects (the GIF has no sound), made by the skill in about 40 seconds of rendering. The scene, script and timings are in [`examples/mars-orbiter/`](examples/mars-orbiter/).*

## Install

**Requirements:** [Node.js 18+](https://nodejs.org) and [FFmpeg](https://ffmpeg.org/download.html) on your PATH (Windows: `winget install Gyan.FFmpeg`, macOS: `brew install ffmpeg`). The skill installs Playwright and Chromium on its first run.

**For reference videos:** Python 3.10+. For YouTube links, also install [Deno](https://deno.com) once (`winget install DenoLand.Deno` or `brew install deno`); yt-dlp needs it to download from YouTube reliably. The bundled `watch` and `rea-video` skills set themselves up on first use. `rea-video` installs a Python package of a few hundred MB plus about 150 MB of models. No API key is needed. A free Gemini key makes `watch` faster on long videos.

**Optional, for free voiceover:** `pip install edge-tts`. This uses Microsoft's online voices and needs an internet connection. Without it you get captions-only videos.

### Claude Code (plugin)

```
/plugin marketplace add zakaur-rahman/viral-skills
/plugin install video-style-studio@viral-skills
```

### Claude Code + Antigravity (copy install)

```
git clone https://github.com/zakaur-rahman/viral-skills.git
cd viral-skills
# Windows
powershell -ExecutionPolicy Bypass -File install.ps1
# macOS / Linux
sh install.sh
```

This copies all 19 skills to `~/.claude/skills/` and `~/.gemini/config/skills/`. To update, run `git pull` and the installer again.

### Just one project

Copy every folder in `skills/` into `.claude/skills/` (Claude Code) or `.agents/skills/` (Antigravity) inside that project.

## Use

Give reference videos and a story (below), or name a style and give a story. The skill triggers by itself, or you can call it with `/video-style-studio`. It always makes a **10–20 s demo first**. Approve that, then ask for the full length.

| Style | Say any of | Format |
|---|---|---|
| 3D world + 2D stickmen | Rick's Clips, stickman | Short |
| Documentary explainer | Vox, Netflix docs, explainer | Long or short |
| Pixelated 3D explainer | Engineered Within, pixel explainer | Short |
| Blocky storytime | Roblox stories, blocky storytime | Short |
| Photoreal 3D short | Zack D. Films, photoreal short | Short |
| 3D documentary | Fern, 3D documentary | Long |
| Hybrid cinematic | Zelva Studios, hybrid cinematic | Short. **The full style needs a paid video-generation API key**, with a free Three.js fallback. |

The bundled guides are starting points written from general knowledge, not frame-by-frame analysis. For a close match, teach the skill the real style (next section).

### Make a video from reference videos

```
/video-style-studio
References: C:\clips\a.mp4 C:\clips\b.mp4 https://youtu.be/...
Style name: my-channel
Story: A lighthouse keeper finds a message in a bottle that was written by her future self.
```

1. **Watch:** `watch` reads each reference: transcript, story structure, hook, characters and narration pace.
2. **Break down:** `rea-video` takes each one apart shot by shot. That covers how each shot was made, every cut by frame number, camera, lighting, grade, characters, caption styles, voice type, music BPM and key, and when each sound effect fires.
3. **Profile:** the breakdowns merge into one style profile at `~/.video-style-studio/styles/my-channel.md`. From then on, "make this in my-channel style" works with any story. Learned styles live outside the skill folder, so updates never erase them.
4. **Make:** your story is rewritten into the references' structure, planned with `shot-director`, built with the `threejs-*` skills, voiced, scored and rendered.
5. **Compare:** `rea-video` breaks down the new video too and compares it with the references (shot length, transitions, palette, captions, BPM, sound effects). The biggest gaps get fixed.

Leave out the story to only save the style.

## How it works

1. **Style:** it loads only the style guide you named, so it doesn't fill the context window.
2. **Shot list and voiceover:** your story becomes one narration line per shot. `scripts/narrate.mjs` reads each line aloud with edge-tts and times every shot to the exact length of its line.
3. **Music & sound effects:** `scripts/mix_audio.mjs` adds a music bed and sound effects timed to the shots, lowers the music under the voice and normalizes loudness for YouTube (-14 LUFS). The built-in sounds are synthesized by FFmpeg, so they're free, license-free and work offline:
   - Music beds: `drone`, `tension`, `pulse`
   - Effects: `whoosh`, `boom`, `impact`, `riser`, `pop`, `click`, `ding`

   You can also bring your own music, for example from the YouTube Audio Library or Pixabay Music. Never use commercial songs, because platforms claim or mute them.
4. **Scene:** a single `index.html` Three.js scene built on a shared toolkit (`templates/lib/`):
   - word-timed camera moves
   - one-word captions
   - particles
   - a flat 2D cartoon character rig with 7 expressions

   Realistic styles use CC0 assets (Poly Haven, ambientCG, Quaternius). While iterating, `--frames=` renders a handful of stills in seconds instead of the whole video.
5. **Render:** `scripts/render_video.mjs` freezes the browser clock and steps it one frame at a time. No dropped frames, however heavy the scene. FFmpeg then encodes an H.264 MP4.
6. **Critique:** it pulls one frame per second and checks them for clipping, floating feet, frozen poses, lighting drift and cut-off captions. It also checks that no sound effect drowns out the voice. Then it fixes and re-renders, up to 3 passes.

Output goes to `video/<project>/` in your current folder.

## Included skills

| Skill | What it does here | From |
|---|---|---|
| `video-style-studio` | The pipeline: styles, shot list, voiceover, music and sound effects, render, critique | this repo |
| `watch` | Downloads and watches reference videos: frames plus transcript | [bradautomates/claude-video](https://github.com/bradautomates/claude-video) |
| `rea-video` | Shot-by-shot reverse engineering of a video, and how to remake it | [JuneYaooo/rea-video](https://github.com/JuneYaooo/rea-video) |
| `shot-director`, `still-to-film` | Camera language and shot planning; turning stills into moving shots | [AustinZ21/cinematic-skills](https://github.com/AustinZ21/cinematic-skills) |
| `webapp-testing` | Opening and debugging scene pages in a real browser | [anthropics/skills](https://github.com/anthropics/skills) |
| `threejs-*` (13) | Three.js know-how: lighting, materials, loaders, animation, shaders, post-processing… | [CloudAI-X/threejs-skills](https://github.com/CloudAI-X/threejs-skills) |

The bundled skills are copied unchanged, at the versions listed in [THIRD_PARTY.md](THIRD_PARTY.md). To pull newer versions, update the commit pins in `scripts/sync-upstream.sh` and run `sh scripts/sync-upstream.sh`.

## Copy vs. recreate

The references show *how* to make the video. The new video is made from scratch:
- **Matched closely:** look, lighting, camera, pacing, editing, captions and sound design.
- **Characters:** rebuilt faithfully when the references are your own videos. Otherwise they're new characters in the same design language.
- **Audio:** the references' actual music, sound effects and voices are reused only if you own them. Otherwise they're recreated.
- **Never copied:** channel names, logos and intros.

## Test the renderer

```
cd skills/video-style-studio/scripts
npm install && npx playwright install chromium
npm test   # renders a 2 s test scene to selftest.mp4
```

GitHub runs the same test on every push (the badge above).

To re-render the demo yourself:

```
cd examples/mars-orbiter
node ../../skills/video-style-studio/scripts/narrate.mjs narration.txt . en-US-GuyNeural +15% 0.25
node ../../skills/video-style-studio/scripts/mix_audio.mjs .
node ../../skills/video-style-studio/scripts/render_video.mjs index.html demo.mp4 22.4 24 1920 1080 --audio=mix.wav
```

## License

This repo's own code is MIT. Each bundled skill keeps its own licence (MIT or Apache-2.0), listed in [THIRD_PARTY.md](THIRD_PARTY.md).
