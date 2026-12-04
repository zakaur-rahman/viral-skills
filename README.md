# Video Style Studio

An agent skill for **Claude Code** and **Google Antigravity**. Give it a story and a style ("make this in the Fern style"), and it builds the video in code with Three.js, renders a frame-perfect MP4, checks its own frames for mistakes and hands you the file.

There is no Blender, no GPU render farm and, for six of the seven styles, nothing to pay for.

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

This copies the skill to `~/.claude/skills/` and `~/.gemini/config/skills/`. To update, run `git pull` and the installer again.

### Just one project

Copy `skills/video-style-studio/` into `.claude/skills/` (Claude Code) or `.agents/skills/` (Antigravity) inside that project.

## Use

Name a style and give a story. The skill triggers by itself, or you can call it with `/video-style-studio`. It always makes a **10–20 s demo first**. Approve that, then ask for the full length.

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

### Teach it a new style

Download 2–5 typical videos from the channel, then:

```
Learn the style of these videos as "my-channel": C:\clips\a.mp4 C:\clips\b.mp4
```

The skill pulls frames, measures cut pacing, builds a contact sheet and writes a style guide to `~/.video-style-studio/styles/my-channel.md`. From then on, "make this in my-channel style" works. Learned styles live outside the skill folder, so updates never erase them.

## How it works

1. **Style:** it loads only the style guide you named, so it doesn't fill the context window.
2. **Shot list and voiceover:** your story becomes one narration line per shot. `scripts/narrate.mjs` reads each line aloud with edge-tts and times every shot to the exact length of its line.
3. **Music & sound effects:** `scripts/mix_audio.mjs` adds a music bed and sound effects timed to the shots, lowers the music under the voice and normalizes loudness for YouTube (-14 LUFS). The built-in sounds are synthesized by FFmpeg, so they're free, license-free and work offline:
   - Music beds: `drone`, `tension`, `pulse`
   - Effects: `whoosh`, `boom`, `impact`, `riser`, `pop`, `click`, `ding`

   You can also bring your own music, for example from the YouTube Audio Library or Pixabay Music. Never use commercial songs, because platforms claim or mute them.
4. **Scene:** a single `index.html` Three.js scene, using CC0 assets (Poly Haven, ambientCG, Quaternius) for realistic styles.
5. **Render:** `scripts/render_video.mjs` freezes the browser clock and steps it one frame at a time. No dropped frames, however heavy the scene. FFmpeg then encodes an H.264 MP4.
6. **Critique:** it pulls one frame per second and checks them for clipping, floating feet, frozen poses, lighting drift and cut-off captions. It also checks that no sound effect drowns out the voice. Then it fixes and re-renders, up to 3 passes.

Output goes to `video/<project>/` in your current folder.

## Be a good creator

Visual styles aren't owned, but channels' logos, characters, intros and names are. The skill makes original characters, never copies channel branding, credits every asset it downloads, and keeps reference footage on your machine. Don't upload a video that passes itself off as someone else's channel.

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

MIT
