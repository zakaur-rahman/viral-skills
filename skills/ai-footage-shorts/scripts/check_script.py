# Checks a scene-breakdown script (one fenced code block per paste) before it goes to the video model.
#   python check_script.py script.md [--profile channel.json]
# The limits come from the profile's "video_model" (see references/channel-profile.md); without one it assumes
# Gemini/Veo: 10 s clips at 24 fps, one video extended to 4 clips (40 s) plus up to 1 separate 10 s clip.
import json, os, re, sys

def profile(args):
    p = args[args.index('--profile') + 1] if '--profile' in args else None
    if not p:  # look in the script's folder, the working folder and their parents
        for d in {os.path.dirname(os.path.abspath(args[0])), os.getcwd()}:
            while d and not p:
                if os.path.exists(os.path.join(d, 'channel.json')): p = os.path.join(d, 'channel.json')
                d, up = os.path.dirname(d), d
                if d == up: break
    return (json.load(open(p, encoding='utf8')) if p else {}), p

def secs(t): m, s = t.split(':'); return int(m) * 60 + float(s)

def check(text, P):
    V = P.get('video_model', {}); clip = V.get('clip_seconds', 10); fps = V.get('fps', 24); main = V.get('clips_per_video', 4)
    extra = V.get('separate_clips', 1); maxw = V.get('max_words_per_clip', 25); cont = V.get('continue_phrase', 'Continue the same')
    model = V.get('name', 'the video model'); banned = P.get('banned_words', [])
    bad = []; blocks = re.findall(r'```\w*\n(.*?)```', text, re.S); clock = total = 0
    if not main <= len(blocks) <= main + extra: bad.append(f'{len(blocks)} pastes, expected {main} to {main + extra}')
    for n, b in enumerate(blocks, 1):
        w = f'paste {n}'; words = 0; sep = n > main
        if sep: clock = 0  # a separate new video has its own clock
        end = clip if sep else n * clip
        for need in ('Specs:', 'Narrator:', 'Characters ('):
            if need not in b: bad.append(f'{w}: "{need}" is missing')
        if 'Story' not in b: bad.append(f'{w}: no Story line')
        heads = list(re.finditer(r'^Scene .+?\((\d+:[\d.]+)–(\d+:[\d.]+) \| Frames (\d+)–(\d+)\)$', b, re.M))
        if not heads: bad.append(f'{w}: no scene heading like "Scene 1: Title (0:00–0:04 | Frames 0–96)"'); continue
        for i, h in enumerate(heads):
            a, z, f0, f1 = secs(h[1]), secs(h[2]), int(h[3]), int(h[4]); name = h[0].split(' (')[0]; body = b[h.end():heads[i + 1].start() if i + 1 < len(heads) else len(b)]
            if a != clock: bad.append(f'{name}: starts at {a:g} s, expected {clock:g}')
            if f1 != round(z * fps) or f0 != (round(a * fps) + (1 if a else 0)): bad.append(f'{name}: frames {f0}-{f1} do not match {a:g}-{z:g} s at {fps} fps')
            clock = z; v = re.search(r'^VO \(narrator\): "(.+)"$', body, re.M)
            if v:
                words += len(v[1].split())
                if len(v[1].split()) / (z - a) > 3.2: bad.append(f'{name}: {len(v[1].split())} words in {z - a:g} s is too fast for {model}')
            else: bad.append(f'{name}: no VO line')
            beats = re.split(r'^\d+\. ', body, flags=re.M)[1:]
            if not 2 <= len(beats) <= 5: bad.append(f'{name}: {len(beats)} beats, use 2 to 5')
            at = f0
            for t in beats:
                m = re.search(r'Frames (\d+)–(\d+)\)', t); title = t.split('\n')[0].split(' (')[0]
                if not m or int(m[1]) != at: bad.append(f'{name} / {title}: frames do not follow on from {at}')
                at = int(m[2]) + 1 if m else at
                for k in ('Camera:', 'Sound:'):
                    if k not in t: bad.append(f'{name} / {title}: no {k} line')
            if at != f1 + 1: bad.append(f'{name}: the beats end at frame {at - 1}, not {f1}')
        if clock != end: bad.append(f'{w}: ends at {clock:g} s; scenes must end exactly on {end:g}')
        if words > maxw: bad.append(f'{w}: {words} words of VO, {maxw} at most or {model} cuts the line off')
        total += words
        if (1 < n <= main) != b.startswith(cont): bad.append(f'{w}: only pastes 2 to {main} start with "{cont}"')
    for k in ('Story of the whole video:', 'Narrator:'):
        if len({re.search(rf'^{k}.*$', b, re.M)[0] for b in blocks[:main] if re.search(rf'^{k}', b, re.M)}) > 1: bad.append(f'"{k}" must be word for word the same in pastes 1 to {main}')
    for x in sorted({m.lower() for b in blocks for m in re.findall(r'\b(?:young|gangly|teen\w*|kids?|child\w*|boys?|girls?|naughty)\b', b, re.I)}):
        bad.append(f'"{x}": the model may refuse, reading an adult as a minor; give an adult age instead')
    for x in banned:
        if re.search(rf'\b{re.escape(x)}\b', text, re.I): bad.append(f'"{x}" is banned by the channel profile')
    lo, hi = 20 * len(blocks), 26 * len(blocks)
    if not lo <= total <= hi: bad.append(f'{total} words of VO, use {lo} to {hi}')
    return bad

if __name__ == '__main__':
    if len(sys.argv) < 2: sys.exit(__doc__ or 'Usage: python check_script.py script.md [--profile channel.json]')
    P, path = profile(sys.argv[1:])
    bad = check(open(sys.argv[1], encoding='utf8').read(), P)
    print(f"profile: {path or 'none (Gemini/Veo defaults)'}")
    print('\n'.join('FIX ' + x for x in bad) or 'OK'); sys.exit(bool(bad))
