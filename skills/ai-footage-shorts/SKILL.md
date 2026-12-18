---
name: ai-footage-shorts
description: Makes a finished 40-60 s vertical Short (YouTube Shorts, Reels, TikTok) from AI video-model footage, for any channel and niche. Writes a fact-checked, directed scene-breakdown script as paste-ready prompts for Gemini/Veo, Sora, Kling, Runway or similar; checks the footage that comes back; then adds narration, word-pinned editing, captions, sound, a call-to-action button and a story thumbnail; uploads only with the owner's OK. Driven by a per-channel profile (channel.json) for niche, tone, voice, look, rules and upload settings. Use when someone wants Shorts made with an AI video generator, asks for video prompts in 10-second parts or "extend" steps, brings AI clips to finish, or wants to set up a channel or niche for this.
---

# Shorts from AI footage, for any channel

The person makes the pictures in their AI video tool. You do everything else: the facts, the directed script, the check of what
comes back, and the edit into a finished Short. You can't run their video tool, so the script must be paste-ready.

`<skill>` = this skill's folder. The narration, mix and render scripts are in the sibling `video-style-studio` skill.

## 0. The channel profile

Every video follows `channel.json` in the channel's folder; the scripts find it there. If it doesn't exist:
1. Ask the questions in `references/channel-profile.md`, in one message, with a suggested answer for each.
2. Start from the closest niche file in `examples/`.
3. Write `channel.json` and show it.

Never guess `made_for_kids` or the AI-content label: ask the owner. When the person changes their mind about something lasting
("we will do 40-50 s", "no mascot", "thumbnail should tell the story"), update the profile, so the next video follows it.

## 1. Facts, then the voiceover

- **Facts:** check them before writing; fix a wrong hook or title and say so in one line; never invent quotes (`references/prompt-rules.md` → Facts).
- **Hook:** the first line is the profile's `hook`, usually the strangest true outcome.
- **Outro:** the last line is the profile's `outro`, with a joke from the story.
- **Length:** the profile's `length`, normally 40-50 s, which is 4 or 5 pastes. Give the story the time it needs, inside that range.
- **Words per paste:** 20-25 VO words per 10 s paste, at most `max_words_per_clip`.
- **Longer voiceover:** also write a longer version at the end of the saved script, about wpm × length / 60 words, for when the model's narrator has to be replaced. Never slow the voice to fill time.

## 2. The script: directed, then written

Read `references/prompt-rules.md` before writing. In short:
- **Direction sheet:** one row per scene, Time | Movement | Light | Camera | Sound.
- **Pastes:** one fenced block per paste, each complete on its own, with the profile's `look` in every `Specs` line.
- **Consistency:** the same Story, Narrator and Characters wording in every paste of one video.
- **Scene breakdown:** 6-9 scenes with frame ranges, and beats with a rich paragraph, then `Camera:` and `Sound:`.
- **Rules:** every rule in the rules table and the profile's `rules`, plus the model's `refuses` (`references/video-models.md`).

Save it as `<channel folder>/_scripts/NN-slug.md`, then:
1. Run `python <skill>/scripts/check_script.py <file>` and fix every `FIX` line.
2. Get a separate review if you can: a second agent that reads it as camera, physicist and fact-checker (left/right, hands, objects, light at cuts, facts).
3. Send the whole script, every paste marked "new video", "extend" or "separate new video".

When something changes, send the whole script again.

## 3. When the footage comes back

Follow `references/edit.md`, steps 1-6:
1. Look at every second and every join, and transcribe what the narrator really said.
2. Remove the model's voice if it slipped.
3. Narrate with the profile's voice.
4. Pin every picture to its word.
5. Fix shot-change edges with `cuts.py`.
6. Mix, build and add the button.
7. Check the finished file: picture, transcript and loudness.
8. Make the story thumbnail.

Report honestly what is still off and where the tool's watermark is.

Afterwards, compare the footage with the prompts line by line. Add every new failure to the profile's `rules` (or `refuses`), so the next script prevents it.

## 4. Upload only on the owner's OK

Give the title, description, tags and pinned comment. Ask:
- the time;
- whether it's made for kids;
- whether to set the AI-content label.

Show a preview and publish only after a clear yes (`references/edit.md` → 7). Tell the owner what they must still set by hand.

## What a niche changes, and what it never changes

A niche changes the look, the narrator, the pace, the length (within 40-60 s), the rules, the colours, the button text, the
music and the upload settings, all in `channel.json`. It never changes the method: facts first, a direction sheet, one key light,
consistent characters, checked joins, word-pinned edits, honest checks, and no publishing without a yes.
