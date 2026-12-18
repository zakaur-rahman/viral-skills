# Agent guide: which skill to use

This repo is a set of agent skills for making short videos. Each folder in `skills/` is a self-contained skill: a `SKILL.md`
(what it does and how; YAML front matter with `name` and `description`) plus its scripts, references and examples. Any agent that
reads files and runs shell commands can use them: Claude Code, Codex, Gemini CLI / Antigravity, Cursor, Copilot and others. Read
the chosen skill's `SKILL.md` first and follow it; it names the reference files to read next.

## Pick by what the person wants

| They want... | Use | Needs |
|---|---|---|
| a Short made from **AI video-model footage** (Gemini/Veo, Sora, Kling, Runway...): prompts in 10 s parts, then the edit | `ai-footage-shorts` | ffmpeg, Node, Python (OpenCV, faster-whisper), a video tool they run themselves |
| a video **in the style of a channel or reference videos**, built entirely in code | `video-style-studio` | Node, ffmpeg, Chromium (auto) |
| to **watch** a video (frames and transcript) before answering about it | `watch` | Python, yt-dlp (auto) |
| to know **how a video was made**, shot by shot | `rea-video` | Python |
| hard **numbers** on a video's style (cut rate, talking %, caption timing, loudness) | `reverse-video` | Python venv (asks first) |
| **shot plans and camera language** for prompts or storyboards | `shot-director` | none |
| **stills turned into moving shots** | `still-to-film` | ffmpeg, Python |
| three.js help (lighting, materials, shaders, animation...) | `threejs-*` | none |
| to debug a page in a real browser | `webapp-testing` | Python, Playwright |

## Pick by niche

The method stays the same in every niche; the niche lives in a profile. For `ai-footage-shorts`, copy the closest file from
`skills/ai-footage-shorts/examples/` to the channel folder as `channel.json`, and adjust it with the owner:

| Niche | Start from |
|---|---|
| funny history, weird true stories | `channel.example.json` |
| science, how things work | `niche-science.json` |
| money, business stories | `niche-finance.json` |
| children's bedtime stories | `niche-kids-stories.json` (made for kids: yes) |
| mysteries, unsolved cases | `niche-true-crime-lite.json` |
| motivation, comeback stories | `niche-motivation.json` |

For `video-style-studio`, the niche comes from the reference videos the person gives, or from a named style in its `styles/` folder.

## Ground rules for every agent

- **Facts:** check them before scripting. Never invent quotes or statistics.
- **Uploads:** never publish or schedule without the owner's explicit yes to a shown preview. Ask about made-for-kids and AI-content labels every time.
- **Pace:** never slow the narration or pad it with pauses to hit a length. Add content instead.
- **Honesty:** say what the checks did not catch and what is still off.
- **Saving changes:** when the owner changes a lasting preference, write it into their profile (or the skill's notes), not only into the reply.

## Installing

- **Claude Code:** `/plugin marketplace add zakaur-rahman/viral-skills`, then `/plugin install video-style-studio@viral-skills`.
- **Any agent with the skills CLI:** `npx skills add zakaur-rahman/viral-skills` (choose the agent and skills when asked).
- **By hand:** `sh install.sh` (macOS/Linux) or `install.ps1` (Windows). These copy every skill to Claude Code, Codex and Antigravity. For any other agent, copy the folders from `skills/` into its skills folder.
