# From footage to finished video

`<skill>` is this skill's folder, and `<vss>` is `<skill>/../video-style-studio/scripts`. Run everything from the video's project
folder. Run `python <skill>/scripts/doctor.py` once to see what's missing.

## 1. Check the footage before editing

Name the clips `part-1-40s.mp4`, `part-2-10s.mp4`, ... (one per generated video).
- **Look at all of it:** `ffmpeg -i part-1-40s.mp4 -vf "fps=2.4,scale=200:-1,tile=8x3" -frames:v 1 sheet.png` for each 10 s, then a dense strip around every join (`-ss <join-0.6> -t 1.2`, `fps=10`). Check for clones, missing beats, flash-backs at joins, colour jumps and painted text.
- **Hear all of it:** `python <skill>/scripts/transcribe.py part-1-40s.mp4`. If every VO line is there, once, in order, and the voice stays the same, the model's narrator can stay. Otherwise (the usual case) remove it with `python <skill>/scripts/sep.py`, which writes `fx1.mp4`, `fx2.mp4` with the sound effects kept, and use our own narrator.
- **Report** to the person what is wrong, what the edit can fix, and what to regenerate (which paste, and the exact change).
- **Before the separate last clip:** make a picture of the returning characters (one clean frame of each, side by side), and rewrite their descriptions as the model drew them.

## 2. Narration

Write `narration.txt` (one line per scene) from the longer voiceover. Aim for the profile's `wpm` × length: never slow the voice or
add pauses to fill time; add facts or jokes instead.
```
node <vss>/narrate.mjs narration.txt . <voice> <rate> 0 --max-pause=0.12 --talk=98
```
This writes `narration.wav` and `timings.json`, with every word timed.

## 3. Edit, pinned to the words

Write `edit.json` (format at the top of `scripts/build.py`): segments `[clip, src_from, src_to, out_from, out_to, [zoom_from, zoom_to, cx, cy]]`, contiguous from 0. Put each picture on its word: the hit on "drop", the faint on "scared".
- Speed stays between 0.7× and 1.4× (the script warns).
- Cut about 0.3 s before and 0.6 s after each join between extends.
- Zoom in on one side after a cut to make it look deliberate, or to crop out a stray.
- `highlight` gives key words a colour in the captions (use the profile's `captions.highlight` colours).
- `captions_top` moves captions up while a button or a face needs the bottom.
- Then run `python <skill>/scripts/cuts.py`: every `MOVE EDGE` line is a shot change within 0.3 s of a segment edge, which would flash a wrong frame. Move that edge and run it again.

## 4. Sound

```
python <skill>/scripts/build.py --audio          # clips.wav: the model's own sound effects, cut like the picture
```
Write `cues.json` (see `examples/cues.example.json`):
- music sections from the profile's `music`;
- `clips.wav` at volume about 1.3-2;
- a few extra effects on cuts and hits.

Then run:
```
node <vss>/mix_audio.mjs .                        # mix.wav: music ducked under the voice, -14 LUFS
```
Built-in beds: `pizzicato`, `chase`, `suspense`; any other bed is a path to your own royalty-free track. Built-in effects:
whoosh, boom, impact, riser, pop, click, ding, scratch, buzzer, sting, slide, splat, crickets, boing, hooves, choir, gasp,
gunshot, drone, pulse, tension.

## 5. Build and check

```
python <skill>/scripts/build.py                   # takes 1-2 minutes; run it in the background on slow machines
python <skill>/scripts/button.py out.mp4 out-final.mp4 --at <time of the CTA word> --text SUBSCRIBE --done SUBSCRIBED --color "#e8262a"
```
Check the finished video:
- Look at a contact sheet and the key beats at full size.
- Transcribe the finished video and compare it with `narration.txt`. An effect covering a word shows up as a wrong word; move or lower that effect.
- Measure the loudness with `ffmpeg -i out-final.mp4 -af ebur128=peak=true -f null -`. Aim for about -14 LUFS, with the peak below -1 dBFS.
- Say honestly what is still off, and point out the AI tool's watermark if there is one.

## 6. Thumbnail

- **Picture:** one frame where the whole story can be read at a glance: who, what goes wrong, and the reaction. Never only a face.
- **Title:** the full curiosity title in three lines, with the key word on the label: "WHY KNIGHTS / FOUGHT / *SNAILS".

To render:
1. Copy `scripts/thumb.html` into `<project>/thumb/`, with the channel font copied as `font.ttf` and the frame as `frame.png`.
2. Write `thumb.json` (format at the top of `thumb.html`), with the profile's `thumbnail.colors`.
3. Render at 1080x1920 and 1280x720: `node <vss>/render_video.mjs thumb/thumb.html out --frames=0 --size=1080x1920`, or any headless browser screenshot.
4. Preview the tall one cropped to its middle 84% height: that's how YouTube's Shorts grid shows it. Every title line must be readable there.

## 7. Upload, only on the owner's OK

Every time, ask:
- when to publish;
- whether it's made for kids;
- whether to set the altered or AI-content label.

Never assume the last answer. Show a preview of exactly what will be published, and wait for a yes before publishing. Use whatever upload tool the profile names (a connected social-media tool, the platform's own studio). Tell the owner what they must still do by hand: usually the thumbnail and the pinned comment on YouTube. Give them:
- the title (the curiosity title plus `#shorts`);
- a description (the story in 3-5 sentences, a question for the comments, the outro line, 6-8 hashtags);
- 15-20 tags;
- a pinned comment with one joke.
