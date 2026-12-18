# Stage: animated shorts from a JSON timeline

The stage plays a director's timeline (`timeline.json`) as a finished short with no per-video animation code:

- **Living backgrounds:** a painting plus its depth map gives real parallax. Motion inside the frame: water, swaying foliage, breathing fire and lanterns, stars, drifting sky, smoke, embers, fireflies and birds.
- **Puppets:** the artist's characters with live limbs. Walks keep their feet planted and knees bend forward. Props sit in the hands.
- **Live faces:** blinking, eye-lines, expressions and talking mouths.
- **Camera moves, labels, effects:** pop-in labels and speech bubbles; flashes, explosions, smoke and dust.
- **The host mascot**, and word-timed captions.
- **Zero-asset mode:** characters, animals, props, the host and whole sets can be drawn in code from a few words of spec, so a story alone is enough to make a video (below).

Use it for character-driven cartoon shorts, such as comedic history or explainers with actors. Scenes that need custom geometry (a ship sailing in, a machine) still go in a hand-written scene (`templates/scene.html`). A stage timeline and a custom scene can be cut together with FFmpeg.

## Files

```
video/<slug>/
  index.html       copy of templates/stage.html
  lib/             copy of templates/lib/ (stage.js, puppet.js, living.js, core.js)
  timeline.json    the director's timeline (below)
  timings.json     from narrate.mjs: shots bind to narration lines, actions to spoken words
  cast/<name>/     rig.json + body.png (+ face.png, prop_N.png) from scripts/rig/build_cast.py  (not needed with "spec")
  assets/          plates (backgrounds), depth maps, mascot sprites                            (not needed with "set")
  cues.json        sound (mix_audio.mjs format: music sections, sfx on words)
```

## One command

```
node <skill-dir>/scripts/make_short.mjs video/<slug> [--stills] [--size=1080x1920] [--fps=30] [--workers=3]
```

It runs these steps in order:
1. **Narration:** `narration.txt` to `narration.wav` and `timings.json`, using the voice in `timeline.json` `"voice": { "name", "rate", "gap", "maxPause", "talk" }`. It re-records only when the text changed.
2. **Character voices:** `voices.mjs` records the `say` lines.
3. **Check:** `check_timeline.mjs`. It stops on errors.
4. **Mix:** sets the length to narration plus `endHold`.
5. **Stills:** `review/stills.png`, three stills per shot. Use `--stills` to stop here while iterating.
6. **Render.**
7. **QA:** frame count, loudness, and `review/contact.png` at one frame per second.

Finished steps are skipped on a rerun. A bare folder with only `narration.txt` and `timeline.json` (plus `cues.json` for sound) is enough: `index.html` and `lib/` are copied in when they are missing.

## Zero-asset mode: everything drawn in code

With no character sheets or paintings, describe the cast and the sets and the stage draws them (`lib/procgen.js`, `lib/sets.js`). They animate exactly like rigged art: walks with planted feet, live faces, talking, props in hands, parallax and living backgrounds. You can mix both kinds in one timeline.

**Characters:** `"cast": { "<id>": { "spec": { ... }, "height": 1.8 } }`

| Key | Values |
|-----|--------|
| `kind` | `human` (default), `mascot` (a recurring channel host: bronze helmet, red plume, teal shirt), birds `emu`, `ostrich`, `chicken` (backward knees, claws, no arms), four-legged `horse`, `cow`, `pig`, `dog`, `cat` (hooves or paws, a quarter-step gait), `object` (shapes, below) |
| `build` | `average`, `thin`, `stout`, `tall`, `big`, `kid` (big head, short legs) |
| `outfit` | `shirt`, `tshirt`, `coat`, `uniform` (collar, epaulettes, cross belts), `robe`, `toga`, `armor`, `vest`, `dress` |
| `color`, `trim`, `pants`, `collar` | outfit colours (hex) |
| `hat` / `hatColor` / `plume` | `tricorn`, `bicorne`, `shako`, `kepi`, `top`, `crown`, `turban`, `roman_helmet`, `viking`, `fez`, `cap`, `straw`, `pickelhaube`, `bowler`, `hood`, `headband` (hats get secondary motion) |
| `skin` | `light`, `pale`, `tan`, `brown`, `dark`, or a hex |
| `hair` / `hairColor` | `short` (default), `long`, `curly`, `spiky`, `mohawk`, `bun`, `ponytail`, `bald` |
| `nose` | `button` (default), `big`, `long`, `none` |
| `beard` | `full`, `goatee` |
| `mustache` | `thin`, `curly` (drawn over the live mouth) |
| `glasses`, `gloves` (white cartoon hands), `lashes`, `cape` / `capeColor`, `belt`, `medals`, `badge`, `epaulettes: false` | extras |
| `props` | names or `{ "name": "flag", "color": "#fff", "as": "white_flag" }`: `mug`, `cup`, `musket`, `machine_gun`, `pistol`, `sword`, `spear`, `axe`, `hammer`, `shovel`, `pitchfork`, `broom`, `flag`, `torch`, `lantern`, `scroll`, `map`, `book`, `bag`, `coin`, `shield`, `staff`, `cane`, `umbrella`, `bottle`, `bucket`, `bread`, `fish`, `telescope`, `megaphone`, `trumpet`, `phone`, `sign` (`text`), `custom` (shapes, below) |

Heights: people 1.7-2.0, kids 1.2-1.4, the host 2.1, emus about 2.0, chickens 0.8, dogs and pigs about 1.0, horses about 2.2.

**Anything else: the shape language.** For an object the lists don't have, draw it from shapes in a px box whose bottom edge is the ground:
- Shapes: `{ "rect": [x, y, w, h], "round": r }`, `{ "circle": [x, y, r] }`, `{ "ellipse": [x, y, rx, ry, rot] }`, `{ "poly": [[x, y], ...] }`, `{ "line": [[x, y], ...] }` (ink only), `{ "text": "INN", "at": [x, y], "size": 40 }`.
- Options: `fill`, `stroke` (`"none"` for no outline), `width`, `flat` (no shading).

Shapes work in three places:
- **A character** that moves and acts (a ship sailing in, a cart, a talking cannon): `{ "kind": "object", "size": [w, h], "shapes": [...] }`. Optional `"eyes": [[x, y, r], ...]`, `"mouth": [x, y, w]` and `"skin"` give it a live face that blinks, talks and emotes. `walk` / `run` slide it with a bob.
- **A prop:** `{ "name": "custom", "as": "radio", "size": [w, h], "shapes": [...], "grip": [x, y], "rest": 0 }`. Draw it with the forearm pointing right; `grip` is where the hand closes.
- **A set piece:** `{ "type": "custom", "u", "v", "s", "size": [w, h], "shapes": [...] }`.

Use the presets first. They're shaded and tested.

**Sets:** `"scenes": { "<id>": { "set": { "type": "camp", "time": "night", "seed": 2, "pieces": [...] } } }` (or just `"set": "camp"`).

- `type`:
  - outdoors: `field`, `farm`, `camp`, `battlefield`, `trenches`, `river_bridge`, `town`, `street` (city skyline), `market`, `village`, `castle`, `palace`, `arena` (packed stands), `graveyard`, `beach`, `harbor`, `ship_deck`, `desert`, `jungle`, `forest`, `mountain`, `snow`, `volcano`
  - indoors: `throne_room`, `room`, `tavern`, `temple`, `office`
- `time`: `day`, `sunset`, `night`. This sets the sky (sun, clouds, moon and stars) and the light on the actors. Night lights windows, tents and fires.
- `seed` varies the clouds, ridges and ground texture.
- `ground` overrides the floor: `grass`, `sand`, `dirt`, `snow`, `stone`, `mud`, `wood`. Indoors, `floor` takes `wood`, `tiles` or `carpet`.
- `pieces` replaces the preset layout: `{ "type", "u", "v", "s", "flip", "text" }` in plate coordinates (u 0-1 left to right, v 0-1 bottom to top).
  - The horizon is at v 0.39, and actors' feet (y −2.7) are at v 0.29. The default camera sees u 0.22-0.78 and v 0.07-0.73.
  - Put far pieces on the horizon (v 0.39-0.43). Put near pieces (v 0.31-0.38) only at the sides (u < 0.34 or > 0.66), so the middle stays clear for the actors.
  - Piece types:
    - nature: `tree`, `pine`, `palm`, `jungle_tree`, `bush`, `cactus`, `rock`, `reeds`, `log`, `haystack`, `volcano`
    - buildings: `tent`, `house`, `hut`, `barn`, `windmill`, `castle`, `palace`, `tower`, `wall`, `gate`, `lighthouse`, `pyramid`, `bridge`, `well`, `stall`
    - harbor and sea: `ship`, `boat`, `pier`, `rail`, `mast`
    - objects: `fence`, `barrel`, `crate`, `cart`, `cannon`, `sandbags`, `barbed_wire`, `gravestone`, `statue`, `flagpole`, `banner`, `signpost` (`text`), `campfire`, `lamp`, `smoke`
    - indoors: `column`, `throne`, `carpet`, `window`, `table`, `shelf`, `desk`, `cabinet`, `painting`
    - `custom` (shapes)
  - Some pieces bring their own effects:
    - `campfire`: glow, smoke and embers
    - `lamp` and `lighthouse`: a lantern glow
    - `volcano`: smoke and embers
- Any living option (`fires`, `smoke`, `birds`, `fireflies`, `light`, `dim`) can be set alongside `set` to override what the set made.

**Crowds:** `"scenes": { "<id>": { "set": ..., "crowd": { "n": 12, "seed": 3, "spec": { "outfit": "uniform", "hat": "shako" }, "action": "idle" } } }`.
- This adds animated extras behind the actors. Each extra gets a random outfit, colour, skin, hair, hat and build.
- `spec` fixes looks for all of them: a uniform makes an army, and `{ "kind": "emu" }` makes a flock.
- Options: `x: [a, b]`, `z: [0.25, 0.7]`, `y`, `height: [a, b]`, `facing`, `expression`.
- Per shot, `"crowd": { "action": "cheer", "beats": [{ "at": { "word": "fire" }, "action": "panic", "expression": "scared" }] }` changes what they do. Each extra reacts a moment apart (`reaction_delay`, default 0.35 s spread). `"dx": 2` with `walk` marches them. `"crowd": false` hides them.
- 8-16 extras read as a crowd.

**Shots without narration:** `start_sec` / `end_sec` on every shot plays a timeline with no `timings.json` (`templates/selftest-stage.json` is the CI test). `stage.html?timeline=other.json` plays another timeline file.

**Preview:** opening `index.html` in a browser (from a local server) shows a scrubber with play and pause. It is hidden on export (`?export=true`, or whenever a renderer drives the page).

**Check the look:** render `review/stills.png` with `--stills` and look at every shot before the full render. Things to check: staging is clear, nobody stands behind a set piece, and labels stay out of the caption band.


## Workflow

1. **Narration.** Write `narration.txt` with one line per shot, then run `narrate.mjs` at the style's pace. Use gap 0, `--max-pause=0.12`, and no commas for fast styles.
2. **Cast.** Rig the characters:
   ```
   python -I scripts/rig/build_cast.py <sheet.png> video/<slug>/cast --grid 2x4 --names a,b,c,...
   ```
   Use `-` for a sheet cell to skip, such as a prop sheet. Read its report for each character:
   - **arms 0:** the arms are drawn into the art (hands at the mouth). The figure can still walk.
   - **face live:** eyes and mouth are drawn live.
   - **face drawn:** the original face is kept. This happens when an eye pokes outside the head, or when facial hair hides the features.
   - **Gag faces:** for a face that must stay as drawn (spiral eyes on a dizzy character), delete `face` from its `rig.json`.
3. **Rig check.** Before a new character's first use, render a walk test at a few times, cropped to the legs. Look for:
   - knees bending forward
   - the whole leg swinging from the hip
   - feet planted
   - feet that reach the ground

   If a figure's legs look short or "move from the knee", raise its `hips` (y smaller) and raise `leg` by the same amount.
4. **Backgrounds.** Crop each plate clean: no UI, watermarks or rounded corners. Make its depth map:
   ```
   python -I <skill-dir>/scripts/plate.py <plate.png> --out video/<slug>/assets/plates --name <id> --frame WxH --hd 4WxH4
   ```
   - The plate comes out 4× AI-upscaled, with clean ink lines instead of a soft resize, plus its depth map. About 45 s on a GTX 1650 with CUDA PyTorch.
   - `plate.py` runs still-to-film's `prep_plate.py`, but keeps full precision on GPUs where fp16 breaks (GTX 16-series, compute capability below 7). Without that the upscale comes out black.
   - Add `--no-upscale` for the depth map only.
   - CUDA PyTorch: `uv pip install torch torchvision torchaudio --torch-backend cu124`.
   To find fires and lanterns for glow and smoke, look for bright warm blobs in the plate. Write their positions as normalised `[u, v]` with v from the bottom.
5. **Timeline.** Write `timeline.json` (format below). Render stills at three points in each shot (`render_video.mjs index.html stills --frames=...`), then fix the staging.
6. **Check.** Run `node <skill-dir>/scripts/check_timeline.mjs video/<slug>` (make_short runs it too).
   - **Errors:** unknown ids, actions or expressions; missing files; word cues that aren't in their line; props a rig doesn't have.
   - **Warnings:** labels in the caption band, overlaps, characters ending off-frame, feet cut off.
7. **Sound.** Write `cues.json` from the director's sound sheet:
   - music sections: `pizzicato`, `chase`, `suspense`, or files
   - foley and comedy effects on words: `hooves`, `crickets`, `scratch`, `boom`, `slide`, `splat`, `buzzer`, `gasp`, `choir` and more

   Then run `mix_audio.mjs`.
8. **Render.** Run `render_video.mjs index.html out.mp4 <seconds> 30 1080 1920 --audio=mix.wav --workers=3`. Use `--start=` to render one shot while iterating.

## timeline.json

```json
{
  "fps": 30, "bpm": 116, "endHold": 1, "font": "Fredoka", "background": "#0b0f1a",
  "captions": { "group": 3, "maxChars": 20, "highlight": { "drunk": "#ffd43b", "ditch": "#ff6b6b" } },
  "scenes": {
    "camp": { "plate": "assets/bg/camp.png", "depth": "assets/plates/camp_depth.png", "light": "night",
              "water": [0.55, 0.86], "fires": [[0.39, 0.38, 1.2]], "lanterns": [[0.18, 0.46]], "smoke": [[0.39, 0.41, 1]],
              "embers": [[0.39, 0.39]], "fireflies": 0, "birds": 0, "sky": null, "sway": true, "dim": 1 },
    "room": { "color": "#2bb5a6" }
  },
  "cast": { "scout1": { "rig": "cast/hussar", "height": 1.95 }, "officer": { "rig": "cast/officer", "height": 2.2 } },
  "mascot": { "place": "corner-left", "height": 1.12, "sprites": { "mind_blown": "assets/mascot/a1.png", "smug": "assets/mascot/b6.png" } },
  "shots": [
    {
      "line": 2, "scene_id": "camp",
      "camera": { "x": 0.2, "y": -1.6, "z": 7.4, "motion": "push_in", "amount": 0.6,
                  "shake": [{ "at": { "word": "fired" }, "intensity": 0.06 }], "zoom_punch": [{ "word": "no" }] },
      "mascot_expression": "smug", "mascot_place": "corner-left",
      "characters": [
        { "id": "scout1", "from_pos": [0.4, -2.75], "z": 1.05, "action": "dance", "hold": { "armR": "prop_1" }, "look_at": "scout2",
          "beats": [{ "at": { "word": "said" }, "action": "point", "expression": "shout", "talk": [[{ "word": "no" }, 0.5]], "look_at": "foot1" }] },
        { "id": "foot1", "from_pos": [-2.8, -2.9], "to_pos": [-1.0, -2.9], "z": 1.35, "action": "walk",
          "at": { "word": "foot" }, "arrive_at": { "word": "demanded" }, "reaction_delay": 0.2,
          "beats": [{ "at": { "word": "demanded" }, "action": "talk", "expression": "angry" }, { "at": { "word": "no" }, "action": "flinch" }] }
      ],
      "labels": [{ "text": "NO!", "style": "bubble", "bg": "#ff4b3e", "color": "#fff", "at": { "word": "no" }, "pos": [0.5, -0.6], "size": 0.6 }],
      "fx": [{ "type": "explosion", "at": { "word": "fired" }, "pos": [1.2, 0.2], "size": 1.2 }]
    }
  ]
}
```

### Time

- `line` binds a shot to a narration line. The shot runs from that line's start to its end, and the last shot holds for `endHold`.
- `start_sec` / `end_sec` override this for shots without narration.
- Every `at`, `arrive_at`, `until` and `enter_at` / `exit_at` is either seconds into the shot or `{ "word": "fire", "nth": 2, "offset": -0.1 }`. Word cues keep everything in sync when the narration is regenerated.
- `reaction_delay` (0.15–0.3 s) shifts a character's cues so reactions stagger: action, a beat, then the reaction.

### Space

- The plate is 12.8 units tall, centred at the origin.
- The camera sits at z ≈ 7–9.
- Characters stand on a ground line around y ≈ −2.7 to −3.0 (feet). Use `z` for depth: 0.4 is the back row, 1.4 the front row.
- **Keep labels below the caption band.** Captions sit 22–30% from the top, so a label at world y ≈ 0 or higher, close to the camera, will collide with them.
- Mascot places: `corner-left`, `corner-right`, `center`, `hidden`.

### Camera motions

| Motion | What it does |
|---|---|
| `push_in`, `pull_out` | dolly by `amount` |
| `truck_left`, `truck_right` | sideways by `amount` |
| `whip_pan` | a fast start from the side set by `from_side` |
| `impact_shake` | constant tremor |
| `static` | no move |

Any shot can add `shake: [{ at, intensity, decay }]` and `zoom_punch: [at, ...]`. Parallax comes from the depth map whenever the camera moves.

### Actions

| Action | What the puppet does |
|---|---|
| `idle` | breathes, shifts weight, arms settle, blinks |
| `walk`, `run` | from `from_pos` to `to_pos` between `at`/`move_at` and `arrive_at`, feet planted, arms counter-swing |
| `talk` | mouth flaps, beat gestures with the free arm |
| `point` | wind-up, then thrusts the arm out |
| `shrug` | palms up, shoulders up |
| `punch` | wind-up, strike toward `look_at` |
| `flinch` | recoils, arms up |
| `cheer`, `wave` | arms up waving / one arm waving |
| `dance` | knees pump on the beat (`bpm`) |
| `drink` | lifts the held prop to the mouth, tips it, leans back |
| `panic` | runs in tight circles, arms flailing |
| `cover_ears` | hands to the head |
| `kneel` | drops and leans in |
| `fall` | tumbles to `land_pos` over `duration` with `arc`, limbs flailing, then kicks |
| `hop` | a startled jump (`height`, `duration`), hands up, squash on landing |
| `drop` | falls from `from_pos` to `to_pos` under gravity in `duration` s, straightening from `tilt`, then squashes on impact (a falling sign, a dropped chest) |
| `rub_hands` | scheming: hands circle together at the chest |
| `pinch_nose`, `fan_face` | a hand pinches the nose; `fan_face` also waves the other hand in front of the face |
| `point_down` | quick wind-up, then points down (at the Subscribe button) |
| `nod`, `shake_head` | a slow smug nod; a "no" (body and eyes go side to side) |

`beats: [{ at, action, expression, talk, look_at, to_pos, lean, hat_pop, hat_tilt }]` change a character mid-shot.

- `lean` (rad) adds to the pose, for example slumping over a chest.
- `pop_in: true` makes a character spring in when it enters (scale 0.6 → 1.15 → 1).
- `hat_pop: 75` launches the hat 75 px with a spin. It lands back crooked by `hat_tilt` (rad, e.g. −0.5) and stays crooked.

**Characters' own lines:** `say: [{ "at": { "word": "halt" }, "text": "Halt! Halt!", "echo": true, "volume": 0.5 }]`. The voice comes from `cast.<id>.voice` (an edge-tts voice such as `de-DE-ConradNeural`), with optional `rate` and `pitch`.
- `voices.mjs` records each line and measures its loudness 60 times a second (from the dry voice, so an echo doesn't keep the mouth moving), then adds the clip to `cues.json`.
- The stage drives that character's mouth from the real loudness, and idle or talking characters gesture on the stressed syllables.
- Characters with a drawn face still gesture, but their mouth stays as drawn.
- Lines can overlap the narrator. For a clean line, put it in a pause or let the narrator quote it.

**Secondary motion and contact:**
- **Hats:** `build_cast.py` finds a hat, helmet or turban above the face and makes it its own layer. It lags the body and overshoots: it sways on walks and bounces, rocks on stops, and pops off the head for a moment on a shock, scare, flinch, panic or fall.
- **Squash:** bodies squash slightly on each foot contact, more when running.
- **Purity:** the lag is computed by re-sampling the character's own motion a few hundredths of a second earlier, so frames stay pure functions of time.

The other character fields:
- **`expression`:** `neutral`, `happy`, `laugh`, `sad`, `angry`, `shout`, `shock`, `scared`, `pain`, `confused`, `smug` or `drunk`. Each action has a default.
- **`talk`:** `true`, a number, or `[[at, seconds], ...]`.
- **`look_at`:** a cast id or `[x, y]`. It turns the body when standing and moves the pupils.
- **`hold`:** `{ "armR": "prop_1" }`, using the prop names from `rig.json`. Extra props can be added under `cast.<id>.props`.
- **Overrides:** `facing`, `tint` and `face: false`.

### Effects

| Type | Fields |
|---|---|
| `flash` | `intensity` |
| `explosion` | a fireball, dark smoke and debris; also kicks the camera |
| `smoke`, `dust` | `pos`, `size`, `color` |
| `coins` | a rain of spinning coins that bounce on the floor: `pos` (floor point), `width`, `count`, `z`, `duration` |

**Graphic labels:** a label can be a drawing instead of text, made with the shape language: `{ "shapes": [...], "box": [w, h], "size": 0.7, "at": ... }`. Use it for lightbulbs, sparkles, stink lines, sunglasses, glints and star bursts.
- `attach: "<cast id>"` with `anchor: "head" | "eyes" | "hand" | "feet"` makes it follow that character. `pos` is then an offset.
- `from: [dx, dy]` slides or drops it in from that offset over `dur` s (sunglasses landing on a nose).
- `bob` floats it up and down.
- `rot` rotates it.

**Camera:** `roll` (rad) gives a Dutch angle.

### Lighting

A scene's `light` sets the light on the characters:
- `night`: moonlight, plus a warm flicker near the scene's first fire
- `day`, `fire` or `interior`
- any colour

## Limits

- One painting is one camera angle. Pans and pushes stay inside the picture. For another angle, use another plate.
- Characters are flat cut-outs: they face left or right, not toward the camera or away from it.
- A held prop is drawn in the hand at the arm's angle. It doesn't swing on its own.
