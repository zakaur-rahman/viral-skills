# Video models: fill in the profile's `video_model`

The script format works with any text-to-video tool that makes short clips and can continue a clip. What changes is the clip
length, how many clips one video can grow to, whether the model speaks the voiceover, and what it refuses. Put those numbers in
`channel.json` → `video_model`; `check_script.py` checks every script against them.

| Field | Meaning |
|---|---|
| `name` | the tool, as the person calls it |
| `clip_seconds` | length of one generation (one paste) |
| `fps` | frame rate used for the frame numbers in the script |
| `clips_per_video` | how many pastes one video grows to (1 new + extends) |
| `separate_clips` | extra stand-alone pastes allowed after it (each a new video with its own clock) |
| `max_words_per_clip` | most voiceover words the model speaks reliably in one clip |
| `speaks_vo` | does the model speak a narrator line? If not, the VO lines are only for timing and our own narrator reads them |
| `continue_phrase` | how pastes 2+ begin |
| `limit` | the person's real quota, in words ("40 s per 5 hours") |
| `refuses` | what it has refused before; turn each into a prompt rule |

## Tested

**Gemini (Veo)**, tested on a series of published Shorts:
- **Clips:** 10 s at 24 fps; one video extended three times to 40 s.
- **Separate ending:** the 5-hour quota allowed 40 s, so the last 10 s was a separate new video, with a picture of the returning characters attached.
- **Narration:** it speaks the VO if every paste repeats the same `Story of the whole video` and `Narrator` lines. Around 20-25 words per 10 s it still drops or repeats a line now and then, so always plan to replace its narrator (see `edit.md`).
- **Refusals:** anyone who might read as a minor in danger ("young", "gangly", "naughty" got an adult refused); named real public figures, even when the name was only in the story summary.
- **Text:** it paints readable words when a scene contains a sign, a screen or a year ("library in 1962" became a sign). Say "no written words" unless you want one.
- **Joins:** between extends the old shot sometimes flashes back for up to 0.5 s, so the edit cuts around every join.

## Not yet tested here: fill in from the tool's current docs, then correct after the first result

These tools exist and change often, so check their current limits before writing the profile. Never trust these defaults over what the person sees in the tool.
- **Sora, Kling, Runway, Hailuo, Seedance, Luma, Pika:** clip lengths and extend counts vary by plan and model version. Most do not speak a narrator; set `speaks_vo: false` and keep the VO lines anyway, for timing.
- **Image-to-video tools:** add a "start frame" note per paste, and keep the characters' pictures in the project for attaching.
- **No extend feature:** set `clips_per_video: 1` and `separate_clips` to the number of clips. Each paste then needs the full style, story and characters, because nothing carries over.

After the first footage from any new tool, compare it with the prompts line by line and write what went wrong into the profile's
`rules` (or `refuses`), so the next script avoids it. That is how the Gemini rules above were found.
