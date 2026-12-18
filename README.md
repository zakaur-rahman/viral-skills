<div align="center">

<img src="docs/banner.jpg" alt="Video Style Studio: story in, Short out" width="100%">

<h3>Give it a story and 2–3 videos from any channel.<br>Get back a finished animated Short in that channel's style.</h3>

<p>
  <a href="https://github.com/zakaur-rahman/viral-skills/actions/workflows/test.yml"><img src="https://github.com/zakaur-rahman/viral-skills/actions/workflows/test.yml/badge.svg" alt="render test"></a>
  <img src="https://img.shields.io/badge/version-3.5.0-7c3aed" alt="version 3.5.0">
  <img src="https://img.shields.io/badge/Claude%20Code-skill-d97757" alt="Claude Code skill">
  <img src="https://img.shields.io/badge/Google%20Antigravity-skill-4285f4" alt="Google Antigravity skill">
  <img src="https://img.shields.io/badge/Codex%20%2F%20any%20agent-AGENTS.md-111111" alt="Codex and any agent">
  <img src="https://img.shields.io/badge/license-MIT-16a34a" alt="MIT license">
</p>

<p>
  <a href="#-demo-the-salt-shaker-incident"><b>Demo</b></a> ·
  <a href="#-quick-start"><b>Quick start</b></a> ·
  <a href="#-how-it-works"><b>How it works</b></a> ·
  <a href="#-styles"><b>Styles</b></a> ·
  <a href="#-gallery"><b>Gallery</b></a>
</p>

</div>

Video Style Studio is a set of agent skills for **Claude Code**, **Codex**, **Google Antigravity** and any agent that reads [`AGENTS.md`](AGENTS.md). It reverse-engineers how a channel's videos are made, shot by shot (characters, lighting, camera, pacing, captions, voice and sound effects), then builds *your* story the same way.

Everything is built in code with Three.js and rendered frame-perfect in a browser. There's no Blender, no render farm, and no paid API in the core pipeline.

<br>

## 🎬 Demo: The Salt Shaker Incident

<table>
<tr>
<td width="300" valign="top">
<img src="docs/space-salt.gif" alt="Highlights of the 60-second Salt Shaker Incident Short" width="280">
</td>
<td valign="top">

**The prompt:** two Rick's Clips Shorts as references, then:

```text
/video-style-studio
make a full 60 sec video with this style
```

**What came out:** a complete 60-second Short.
- A smuggled salt shaker, a clogged air filter, a grain in the eye, and mission control yelling *"SALT?!"*
- The real explanation: NASA's liquid salt and pepper, and why astronauts eat tortillas instead of bread
- A twist ending: the punishment is picking grains out of the filter with tweezers

| | |
|---|---|
| Format | 1080×1920 · 30 fps · 60 s |
| Shots | 17, averaging 3.3 s (references: 3.2–4.6 s) |
| Voice | Free TTS at 215 wpm, with word-by-word captions |
| Sound | 24 timed effects · −14 LUFS |

<br>

**[▶ Watch with sound (MP4)](https://github.com/zakaur-rahman/viral-skills/releases/download/v2.2.0/space-salt.mp4)** · **[Full source](examples/space-salt/)**

</td>
</tr>
</table>

> The GIF has no sound and runs at a lower frame rate. The MP4 is the real output, voiceover and effects included.

<br>

## ✨ What it does

<table>
<tr>
<td width="50%" valign="top">

### 🎯 Learns any channel's style
Give it 2–5 videos or YouTube links. It breaks them down shot by shot and saves a reusable **style profile**:
- palette and lighting
- character design
- camera moves and cut rhythm
- caption style
- voice pace and sound-effect density

</td>
<td width="50%" valign="top">

### 🗣️ Voice, captions and sound
Free text-to-speech with **exact word timing**. Captions, camera moves and sound effects all land on the spoken word. Sound effects are synthesized, so there are no licensing worries. The mix lowers the music under the voice and normalizes to YouTube loudness.

</td>
</tr>
<tr>
<td valign="top">

### 🧊 Built in code
Three.js scenes made from a shared toolkit: a 2D cartoon character rig with 7 expressions and costume hooks, word-timed camera moves, particles and one-word captions. Realistic styles use free CC0 3D assets.

</td>
<td valign="top">

### 🎥 Frame-perfect rendering
A virtual clock steps the browser one frame at a time, so heavy scenes never drop frames. **Still previews** render any moments you choose in seconds while you iterate.

</td>
</tr>
<tr>
<td valign="top">

### 🔁 Critiques its own work
It checks frames for clipping, floating feet, frozen poses and cut-off text. Then it breaks down its *own* video and compares it with the references: shot length, pace and sound-effect density.

</td>
<td valign="top">

### 🖼️ Thumbnails included
Thumbnails come from the same 3D scene, in YouTube's 1280×720 and the vertical Shorts size, so they always match the video.

</td>
</tr>
<tr>
<td valign="top">

### 🎭 Your characters, acting
Give it your own character sheet and one command rigs every figure:
- real arm and leg joints, so walks plant their feet and punches land
- props held in their hands
- live faces that blink, talk and change expression

</td>
<td valign="top">

### 🌄 Living backgrounds, from a timeline
Your painted backgrounds get a depth map, so the camera moves in real 3D while fires flicker, smoke rises, water ripples and birds fly past. A director's `timeline.json` (actions, expressions, eye-lines, camera, effects) plays as a finished short with no per-video code.

**No art? No problem.** Zero-asset mode draws the whole cast (people of every build, animals, the host, 34 props), animated crowds and 28 kinds of sets (camps, harbors, arenas, trenches, throne rooms, at day, sunset or night) in code. Anything missing can be described with simple shapes. So a story alone becomes a finished video.

</td>
</tr>
</table>

<br>

## 🚀 Quick start

**You need:** [Node.js 18+](https://nodejs.org) and [FFmpeg](https://ffmpeg.org/download.html) (`winget install Gyan.FFmpeg` / `brew install ffmpeg`). Playwright and Chromium install themselves on first run.

**Claude Code:**

```text
/plugin marketplace add zakaur-rahman/viral-skills
/plugin install video-style-studio@viral-skills
```

**Claude Code + Antigravity:**

```bash
git clone https://github.com/zakaur-rahman/viral-skills.git && cd viral-skills
sh install.sh                                          # macOS / Linux
powershell -ExecutionPolicy Bypass -File install.ps1   # Windows
```

This copies all 20 skills to `~/.claude/skills/`, `~/.codex/skills/` and `~/.gemini/config/skills/`. To update, run `git pull` and the installer again.

**Any other agent:** `npx skills add zakaur-rahman/viral-skills`, or copy the folders in `skills/` into its skills folder. [`AGENTS.md`](AGENTS.md) tells it which skill fits which job.

<details>
<summary><b>Optional extras: reference videos, YouTube links, voiceover</b></summary>

<br>

- **Reference videos:** Python 3.10+. The bundled `watch` and `rea-video` skills set themselves up on first use: a few hundred MB, plus about 150 MB of models. No API key is needed.
- **Measuring (optional, recommended):** the bundled `reverse-video` skill measures references and our own renders the same way. It uses its own Python venv and about 3 GB of local models; you're asked before it's set up.
- **YouTube links:** install [Deno](https://deno.com) once (`winget install DenoLand.Deno` / `brew install deno`). The downloader needs it to fetch YouTube videos reliably.
- **Voiceover:** `pip install edge-tts`. This uses free Microsoft voices and needs internet. Without it you get captions-only videos.
- **One project only:** copy every folder in `skills/` into `.claude/skills/` (Claude Code) or `.agents/skills/` (Antigravity) inside that project.

</details>

### Make your first video

```text
/video-style-studio
References: https://youtube.com/shorts/...  https://youtube.com/shorts/...
Style name: my-channel
Story: A lighthouse keeper finds a message in a bottle that was written by her future self.
```

It always makes a **short demo first**. Approve it, then ask for the full length. After that, *"make this in my-channel style"* works with any new story. Leave out the story to only save the style.

<br>

## 🧠 How it works

```mermaid
flowchart LR
    R["🎞️ Reference videos<br/>or a style name"] --> B["🔍 Break down<br/>watch · rea-video"]
    B --> P["📋 Style profile"]
    S["✍️ Your story"] --> L
    P --> L["🎬 Shot list<br/>shot-director"]
    L --> V["🗣️ Voice · 🔊 SFX<br/>word-timed"]
    V --> T["🧊 Three.js scene<br/>shared toolkit"]
    T --> F["🎥 Frame-perfect render"]
    F --> C{"🔁 Critique +<br/>fidelity check"}
    C -- "fix" --> T
    C -- "✓" --> O["📦 MP4 + thumbnails"]
```

<details>
<summary><b>The pipeline, step by step</b></summary>

<br>

1. **Break down:** `watch` reads each reference (transcript, hook, story structure). `rea-video` takes it apart shot by shot: how each shot was made, every cut by frame number, camera, lighting, characters, caption styles, voice type, music BPM, and when each sound effect fires.
2. **Profile:** the breakdowns merge into `~/.video-style-studio/styles/<name>.md`. It lives outside the skill folder, so updates never erase it.
3. **Script and voice:** your story is rewritten into the references' structure, one narration line per shot. `narrate.mjs` voices it with exact word timings and caches each line, so a re-run after a network error is instant.
4. **Sound:** `mix_audio.mjs` places sound effects on spoken words (`{ "word": "clogs", "sound": "ding" }`), lowers the music under the voice and normalizes to −14 LUFS.
5. **Scene:** a single `index.html` built on `templates/lib/`. Each shot is one function of time, timed to the words.
6. **Render:** `render_video.mjs` freezes the browser clock and steps it frame by frame. `--frames=2,8.5,30` renders just those moments, plus a contact sheet, in seconds.
7. **Critique:** it checks frames, sound against voice, and fidelity against the references, then fixes and re-renders, up to 3 passes.

</details>

<br>

## 🎨 Styles

Teach it any channel from real videos (above), or start from a bundled guide:

| Style | Say any of | Format |
|---|---|---|
| 3D world + 2D stickmen | Rick's Clips, stickman | Short |
| Documentary explainer | Vox, Netflix docs, explainer | Long or short |
| Pixelated 3D explainer | Engineered Within, pixel explainer | Short |
| Blocky storytime | Roblox stories, blocky storytime | Short |
| Photoreal 3D short | Zack D. Films, photoreal short | Short |
| 3D documentary | Fern, 3D documentary | Long |
| Hybrid cinematic | Zelva Studios, hybrid cinematic | Short. Needs a paid video-generation API for the full style; there's a free Three.js fallback. |

The bundled guides are starting points written from general knowledge. A profile learned from real videos matches far more closely.

<br>

## 📺 Gallery

<table>
<tr>
<td width="33%" align="center" valign="top">
<a href="https://github.com/zakaur-rahman/viral-skills/releases/download/v2.2.0/space-salt.mp4"><img src="docs/thumb-space-salt.jpg" alt="Banned in space"></a>
<br><b>The Salt Shaker Incident</b><br>
<sub>60 s · learned Rick's Clips style</sub><br>
<a href="https://github.com/zakaur-rahman/viral-skills/releases/download/v2.2.0/space-salt.mp4">▶ MP4</a> · <a href="examples/space-salt/">source</a>
</td>
<td width="33%" align="center" valign="top">
<a href="https://www.youtube.com/shorts/85_F1SSnykA"><img src="docs/thumb-pig-war.jpg" alt="War over a pig?!"></a>
<br><b>The Pig War of 1859</b><br>
<sub>60 s · a true story, fact-checked against the US National Park Service</sub><br>
<a href="https://www.youtube.com/shorts/85_F1SSnykA">▶ Watch on YouTube</a> · <a href="https://github.com/zakaur-rahman/viral-skills/releases/download/v2.2.0/pig-war.mp4">MP4</a>
</td>
<td width="33%" align="center" valign="top">
<a href="docs/demo.gif"><img src="docs/thumb-mars.jpg" alt="57 km above Mars"></a>
<br><b>Mars Climate Orbiter</b><br>
<sub>22 s · 3D documentary (Fern) style</sub><br>
<a href="docs/demo.gif">▶ GIF</a> · <a href="examples/mars-orbiter/">source</a>
</td>
</tr>
</table>

<br>

## 🎞️ Shorts from AI footage, for any niche

Prefer to make the pictures in an AI video tool? `ai-footage-shorts` does everything around it:
- writes a fact-checked, directed script as paste-ready 10-second prompts;
- checks what comes back, every join and every spoken line;
- turns the footage into a finished Short with narration, captions, sound, a call-to-action button and a story thumbnail.

It is tested end to end with Gemini (Veo). Everything about the channel lives in one `channel.json`, so the same method fits any niche:

| Niche | Starter profile | Look and voice |
|---|---|---|
| Funny history | `channel.example.json` | slapstick cartoon, deadpan narrator |
| Science explainers | `niche-science.json` | clay 3D, curious teacher |
| Money and business | `niche-finance.json` | newsroom illustration, sharp reporter |
| Bedtime stories | `niche-kids-stories.json` | soft storybook, gentle reader |
| Mysteries | `niche-true-crime-lite.json` | painted noir, low narrator, no gore |
| Motivation | `niche-motivation.json` | golden-hour photo-real, calm narrator |

```text
/ai-footage-shorts
Topic: Why the Eiffel Tower was sold for scrap (twice)
```
The first time, it asks about your channel and writes `channel.json`.

<br>

## 🧰 Included skills

| Skill | Role | From |
|---|---|---|
| `video-style-studio` | The pipeline: styles, script, voice, sound, scene toolkit, render, critique | this repo |
| `ai-footage-shorts` | Shorts from AI video-model footage (Gemini/Veo, Sora, Kling...): directed prompts, footage check, word-pinned edit, captions, sound, button, thumbnail; one `channel.json` per niche | this repo |
| `watch` | Downloads and watches reference videos: frames plus transcript | [bradautomates/claude-video](https://github.com/bradautomates/claude-video) |
| `rea-video` | Shot-by-shot reverse engineering, and how to remake it | [JuneYaooo/rea-video](https://github.com/JuneYaooo/rea-video) |
| `reverse-video` | Hard numbers for theirs and ours: cuts, talking %, pauses, caption timing, palette, loudness, named sound effects | [kelano86/reverse-video](https://github.com/kelano86/reverse-video) |
| `shot-director` · `still-to-film` | Camera language and shot planning; stills into moving shots | [AustinZ21/cinematic-skills](https://github.com/AustinZ21/cinematic-skills) |
| `webapp-testing` | Debugging scene pages in a real browser | [anthropics/skills](https://github.com/anthropics/skills) |
| `threejs-*` (13) | Three.js know-how: lighting, materials, loaders, animation, shaders, post-processing | [CloudAI-X/threejs-skills](https://github.com/CloudAI-X/threejs-skills) |

The bundled skills are copied unchanged, at the versions pinned in [THIRD_PARTY.md](THIRD_PARTY.md). To update them, change the pins in `scripts/sync-upstream.sh` and run it.

<br>

## 🤝 Copy vs. recreate

The references show *how* a video is made. Every new video is made from scratch:

- **Matched closely:** look, lighting, camera, pacing, editing, caption design and sound design.
- **Characters:** rebuilt faithfully from your own videos. Otherwise they're new characters in the same design language.
- **Audio:** the references' music, effects and voices are reused only if you own them. Otherwise they're recreated.
- **Never copied:** channel names, logos and intros.

<br>

## 🛠️ For developers

```bash
cd skills/video-style-studio/scripts
npm install && npx playwright install chromium
npm test    # renders a test scene, a stills sheet and a sound mix
```

GitHub runs the same test on every push.

To re-render the salt demo yourself (with edge-tts installed):

```bash
cd examples/space-salt
S=../../skills/video-style-studio/scripts
node $S/narrate.mjs narration.txt . en-US-AndrewNeural +6% 0.15
node $S/mix_audio.mjs .
node $S/render_video.mjs index.html demo.mp4 60 30 1080 1920 --audio=mix.wav
```

<br>

## 📄 License

This repo's own code is **MIT**. Each bundled skill keeps its own licence (MIT or Apache-2.0), listed in [THIRD_PARTY.md](THIRD_PARTY.md).
