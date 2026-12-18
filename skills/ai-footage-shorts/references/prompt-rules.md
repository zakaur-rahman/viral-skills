# Writing prompts a video model gets right

Every rule here was learned from footage that came back wrong. The niche doesn't change them: a cartoon history channel, a science
explainer and a bedtime story all need them.

## The script format: a scene breakdown

One fenced code block per paste, each complete on its own (the model doesn't see the others). See `examples/script.example.md`
(a full five-paste script with its direction sheet).

```
Specs: <fps>, <the profile's look>, vertical 9:16 framing (1080x1920). Cinematic direction: one warm key light on the main character in every shot, the background a step darker; anticipation before every big move and follow-through after it; every camera move has a reason.

Story of the whole video: <the whole story in 4-6 sentences, the same words in every paste of one video>

Narrator: <one voice described the same way in every paste; speaks every VO line word for word, once, finishes before the scene ends; only the narrator talks; no music, no captions, no written words unless asked>

Characters (all grown adults, identical in every shot, only one of each named character):
- <Name>: <age>, <shape>, <face>, <hair>, <clothes top to bottom, shoes>, <what they hold and where they put it down>

Scene 1: <Title> (0:00–0:04 | Frames 0–96)
VO (narrator): "<the line>"

1. Keyframe 0 (Starting Frame, Frames 0–40)
<shot size and angle, place, light and time of day, two or three background details, who is left and right, poses, faces>
Camera: <one clear move>
Sound: <as it is heard: "BOINNNG!", "shk-shk", silence>
```

- 6-9 scenes of 3-10 s for a 40-50 s video. Scenes end exactly on each clip's end, so none is split across two pastes.
- Every beat: a rich paragraph, then `Camera:`, then `Sound:`. 2-5 beats per scene, frame numbers following on.
- Pastes 2+ of one video begin with the profile's `continue_phrase` and name the new place.
- A separate clip (its own new video) gets a fuller style line, a `Story:` that explains things from zero, ideally a new place,
  and a picture of the returning characters to attach, made from the earlier footage, with their descriptions rewritten as the model drew them.

## Direct it before you write it

At the top of the saved script, a **direction sheet**: one row per scene, Time | Movement | Light | Camera | Sound. Then:
- **Story:** one hero, one change, the payoff about two thirds in. Frame 0 already shows the hero, lit, mid-action. End on a picture people would keep.
- **Movement:** a wind-up the other way before every big move, follow-through after (feathers, cloth, rope keep swinging). Heavy things start slow and land hard. A big move gets at least a second.
- **Light:** every Keyframe 0 says where the one key light comes from, what it falls on (the hero), and that the background is a step darker. The light changes once or twice; when the story moves to a new thing, the light gets there first.
- **Camera:** every move has a reason: closer for feeling, wider for scale, alongside for travel. It arrives just after the action. The shot size really changes over the video. A shake only on an impact.
- **Sound:** every visible move gets a sound of its material, hits on the frame of contact, silence just before the payoff.

## Rules, each with the failure that taught it

| Rule | What went wrong without it |
|---|---|
| Same `Characters` wording in every paste; list only who appears in that paste | faces, hats and clothes changed; clones appeared |
| Each character has a different shape, hat and main colour; describe a new person's trousers and shoes too | a worker turned into the emperor; a scientist stood up in another man's orange trousers |
| Say left and right, and which way people move and aim, in every beat with two sides | a gun fired at the camera while the targets were behind |
| One action per object, and say where it ends up | two scarecrows; a crate that kept coming back |
| Say how things enter the picture and who carries them | objects and people appeared from nowhere |
| Count hands in every beat: a held prop needs a place to be put down | a character needed three hands |
| Show how a letter, coin or object gets to the next place | a letter jumped from a palace to a ship |
| Light and time of day at every hard cut | half the cuts had no light, so the model guessed |
| A change (wet, torn, broken) happens in its beat, not in the character list | a mother was still pregnant after the birth |
| "He goes inside; a second later he leans out of the window" becomes two shots with a hard cut | he was drawn twice at once |
| Effects happen in their beat, not before | people were covered in soup before it exploded |
| Every adult is clearly adult: an age and an adult feature; never "young", "kid", "gangly", "naughty"; no tying up or undressing as a gag | the model refused a paste, reading an adult as a minor |
| No real person's name anywhere in a paste, even in the story summary: "the Emperor", "the General". Our own narrator says the names | the model refused a famous person |
| At most `max_words_per_clip` VO words per paste and about 3 words per second per scene | lines were cut off or skipped |
| Sounds written in capitals in a scene with screens or signs: add "no written words on the screens" | the sound was painted on the screens |
| One readable sign of 1-3 words in scene 1 helps the hook and the thumbnail; otherwise no lettering | stray painted text everywhere |
| Every place the narration mentions gets its own shot | the voiceover described a calm camp that was never filmed |
| Frame 0 is already mid-gag; the video works with the sound off | slow starts lose the scroll |

## Facts

Search the facts first; if the planned hook or title is wrong, correct it and say so. Don't invent quotes. When a story rests on
one old book, read the original passage (archive.org: `https://archive.org/download/<id>/<id>_djvu.txt`, then grep):
retellings and review agents often get the year, the number or the detail wrong, and the original usually has better jokes.
A separate review by another agent (camera, physics, logic, hands, left/right, light, facts) before sending catches most of the table above.
