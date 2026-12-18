# The channel profile: `channel.json`

Everything that changes from one channel or niche to the next is kept in one file, `channel.json`, in the folder that holds the
channel's projects (each video in its own subfolder). The skill reads it before every script and every edit, and the scripts find it by
looking in the working folder and its parents.

**No profile yet?** Ask the questions below, in one message, with a suggested answer for each taken from what the person already said.
Then write the file and show it. Never guess the made-for-kids and AI-label answers: they are legal settings and the owner's call.

| Field | What it is | Example |
|---|---|---|
| `name` | channel name, used in the outro and thumbnails | `"YourChannel"` |
| `niche` | what the channel is about, in one line | `"funny weird true history"` |
| `audience` | who watches and what they already know | `"curious adults, no history background"` |
| `language` | narration and caption language | `"en"` |
| `tone` | how the narrator sounds and how jokes land | `"deadpan comedian telling history"` |
| `length` | finished length in seconds, min and max | `[40, 50]` |
| `voice` | narrator: `engine` (`edge-tts`), `voice`, `rate`, measured `wpm` | `{"engine": "edge-tts", "voice": "en-US-AndrewNeural", "rate": "+5%", "wpm": 195}` |
| `hook` | how the first line works | `"the absurd outcome first"` |
| `outro` | the last line; `{name}` and `{joke}` are filled in | `"Subscribe to {name}. {joke}"` |
| `look` | the picture style, written as the first line of every prompt | `"2D slapstick cartoon, bold ink outlines, flat colours..."` |
| `rules` | the channel's own must and must-not list | `["a story character does the outro"]` |
| `banned_words` | words that must never be in a prompt (`check_script.py` flags them) | `["gore"]` |
| `video_model` | the AI video tool and its limits (see `video-models.md`) | |
| `captions` | `font` (ttf path), `size`, `color`, `outline`, `highlight` colours for key words | |
| `thumbnail` | `font`, `colors` (`title`, `label`, `labelText`, `outline`), `lines` (usually 3), `top` | |
| `button` | call-to-action button: `text`, `done`, `color`; `null` for none | `{"text": "SUBSCRIBE", "done": "SUBSCRIBED", "color": "#e8262a"}` |
| `music` | the music beds that suit the niche (names `mix_audio.mjs` knows) | `["pizzicato", "chase", "suspense"]` |
| `upload` | `platforms`, `tool` (how uploads are done here), `time`, and `made_for_kids` / `ai_label` (`"ask"` unless the owner set them) | |
| `episodes` | the to-do list file, if the channel keeps one | `"EPISODES.md"` |

## Ready-made starting points by niche

Copy the closest one from `examples/`, then change it with the owner:

| File | Niche | What changes from the default |
|---|---|---|
| `channel.example.json` | comedy history (the tested default) | slapstick cartoon, deadpan narrator, 40-50 s |
| `niche-science.json` | science and "how it works" explainers | clean 3D/clay look, curious warm narrator, diagrams allowed, 45-60 s |
| `niche-finance.json` | money and business stories | stylised newsroom look, confident narrator, numbers on screen, no advice claims |
| `niche-kids-stories.json` | bedtime stories for children | soft storybook look, gentle narrator, no peril; made for kids **yes**, so no personalised ads or comments on YouTube |
| `niche-true-crime-lite.json` | mysteries and unsolved cases | moody painted look, low narrator, no gore, no real victims' faces |
| `niche-motivation.json` | quotes and short life lessons | cinematic photo-real look, calm narrator, one idea per video |

A niche never changes the method (facts first, a direction sheet, one key light, checked joins, word-pinned edit, honest checks);
it changes the look, the voice, the pace, the rules and the upload settings.
