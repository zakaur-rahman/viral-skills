aliases: roblox stories, roblox story, viral roblox stories, roblox storytime, blocky storytime, meme storytime

# Style: Blocky game-world storytime

> Source: starter guide, not frame-analysed. Teach it from real clips for a closer match.

## Format
- 1080×1920, 30 fps, vertical short
- 30–90 s

## Look
- Palette: toy-like primaries on a grey-green baseplate. Baseplate #6b8f47, sky #a6d4ff, bright part colours #e33b2e / #2f7de1 / #f5cd30
- Lighting: bright sun, soft shadows, slight bloom. Plastic materials (roughness 0.4, no metalness) with a faint stud texture on top faces.
- Post: very light bloom. Optional chromatic aberration for meme moments.

## Characters & assets
- **Original** blocky avatars: box head, box torso, box arms and legs that pivot at the shoulders and hips. Simple face decal (eyes plus mouth texture), swapped for emotions.
- Never use real game logos, UI or trademarked avatar items

## Camera & pacing
- Shot length 1–3 s. Meme pacing.
- Moves: third-person follow-cam behind the character, sudden zoom-ins on reactions, Dutch angles for drama
- Transitions: hard cuts, freeze-frame plus zoom for punchlines

## Text & captions
- Huge bold white text with thick black outline, top third, emoji-free word-by-word pop-ins

## Audio
- Narrated first person ("so I joined this server…"), fast pace, meme SFX on beats

## Three.js recipe
- Avatar = a `Group` of `BoxGeometry` limbs, each with its pivot at the joint (offset geometry with `translate`). Walk cycle: `sin(t*8)` swing on the legs and the opposite arms.
- **Second pass, every time:** add motion. Characters walk, gesture, jump and turn during dialogue. A standing still avatar looks wrong in this style.

## Critique checklist
- No character is idle for more than 1 s
- Feet are on the baseplate (no sinking or floating)
- Face decal matches the line's emotion
- Studs and plastic look, not matte clay
