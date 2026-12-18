# Cuts AI-video clips to the narration, burns in word-timed captions and adds the sound mix.
# Run in the project folder: python <skill>/scripts/build.py   (python build.py --audio for clips.wav only)
# Needs: timings.json (narrate.mjs), mix.wav (mix_audio.mjs), the clips, and edit.json:
#   { "out": "name.mp4", "captions_bottom": 400, "highlight": { "pee": "#ffd43b" },
#     optional: "size": [1080, 1920], "fps": 24, "font": "path/to/font.ttf" (default: the skill's Fredoka Bold),
#               "caption": { "size": 112, "color": "#ffffff", "outline": "#111111" },
#     "segments": [["pass1.mp4", source_from, source_to, out_from, out_to, [zoom_from, zoom_to, centre_x, centre_y]], ...],
#     "captions_top": [[from, to], ...] }   seconds; segments are contiguous in the output; the zoom list is optional,
#   with the centre as 0-1 of the frame; captions sit at the top during captions_top, otherwise at the bottom.
# python build.py --audio   writes clips.wav: the clips' own sound cut to the same segments, to use as an effect in cues.json
import json, os, re, shutil, subprocess, sys, tempfile
import cv2, numpy as np
E = json.load(open('edit.json', encoding='utf8')); SEG = E['segments']; COL = {k.lower(): v for k, v in E.get('highlight', {}).items()}
W, H = E.get('size', [1080, 1920]); FPS = E.get('fps', 24); CAP = E.get('caption', {})
shots = json.load(open('timings.json', encoding='utf8'))['shots']
if SEG[0][3] != 0: sys.exit('The first segment must start at 0')
for a, b in zip(SEG, SEG[1:]):
    if a[4] != b[3]: sys.exit(f'Gap or overlap in the output between {a} and {b}')
if SEG[-1][4] < shots[-1]['to']: sys.exit(f"The picture ends at {SEG[-1][4]} s, before the voice ({shots[-1]['to']} s)")
for s in SEG:
    v = (s[2] - s[1]) / (s[4] - s[3])
    if not 0.7 <= v <= 1.4: print(f'warning: {s} plays at {v:.2f}x; below 0.7 looks choppy, above 1.4 rushed')

if '--audio' in sys.argv: # each piece is stretched without changing pitch, with short fades so the joins don't click
    run = lambda a: subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', *a], check=True)
    with tempfile.TemporaryDirectory() as d:
        for i, (f, s0, s1, o0, o1, *_) in enumerate(SEG):
            n = o1 - o0
            run(['-ss', str(s0), '-t', str(s1 - s0), '-i', f, '-vn', '-ar', '48000', '-ac', '2', '-af', f'atempo={(s1 - s0) / n:.5f},apad,atrim=0:{n:.5f},afade=t=in:d=0.03,afade=t=out:st={n - 0.04:.5f}:d=0.04', f'{d}/{i:03d}.wav'])
        open(f'{d}/list.txt', 'w').write(''.join(f"file '{i:03d}.wav'\n" for i in range(len(SEG))))
        run(['-f', 'concat', '-safe', '0', '-i', f'{d}/list.txt', '-c', 'copy', os.path.abspath('clips.wav')])
    sys.exit(print('clips.wav'))

bgr = lambda h: f'&H{h[5:7]}{h[3:5]}{h[1:3]}&'
# the caption font: copied next to captions.ass so ffmpeg finds it on every OS; the ASS style needs its family name
font = E.get('font') or os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'assets', 'Fredoka-Bold.ttf')
if not os.path.exists(os.path.basename(font)): shutil.copy(font, '.')
try:
    from PIL import ImageFont; FAMILY = ImageFont.truetype(font, 10).getname()[0]
except Exception: FAMILY = os.path.splitext(os.path.basename(font))[0].split('-')[0]
bgra = lambda h, a='00': f'&H{a}{h[5:7]}{h[3:5]}{h[1:3]}'
clean = lambda w: re.sub(r"[^\w']", '', w.lower()).strip("'")
ts = lambda t: f'{int(t//3600)}:{int(t//60)%60:02d}:{t%60:05.2f}'
chunks = []
for s in shots:
    cur = []; starts = {m[1] for m in re.finditer(r"[.?!]\s+([\w']+)", s['text'])} # a new sentence starts a new caption
    for w in s['words']:
        if cur and (w['w'].split()[0].strip('.,?!') in starts or len(cur) == 2 or len(' '.join(x['w'] for x in cur) + w['w']) > 17 or w['from'] - cur[-1]['to'] > 0.12): chunks.append(cur); cur = []
        cur.append(w)
    if cur: chunks.append(cur)
events = []
for i, c in enumerate(chunks):
    end = min(c[-1]['to'] + 0.3, chunks[i + 1][0]['from'] if i + 1 < len(chunks) else 1e9)
    txt = ' '.join(f"{{\\c{bgr(COL[clean(p)])}}}{p}{{\\c{bgr(CAP.get('color', '#ffffff'))}}}" if clean(p) in COL else p for x in c for p in x['w'].split())
    events.append(f"Dialogue: 0,{ts(c[0]['from'])},{ts(end)},Cap,,0,0,{230 if any(a <= c[0]['from'] < b for a, b in E.get('captions_top', [])) else 0},,{{\\an{8 if any(a <= c[0]['from'] < b for a, b in E.get('captions_top', [])) else 2}\\fscx85\\fscy85\\t(0,70,\\fscx100\\fscy100)}}{txt}")
open('captions.ass', 'w', encoding='utf8').write(f"""[Script Info]
ScriptType: v4.00+
PlayResX: {W}
PlayResY: {H}

[V4+ Styles]
Format: Name, Fontname, Fontsize, PrimaryColour, SecondaryColour, OutlineColour, BackColour, Bold, Italic, Underline, StrikeOut, ScaleX, ScaleY, Spacing, Angle, BorderStyle, Outline, Shadow, Alignment, MarginL, MarginR, MarginV, Encoding
Style: Cap,{FAMILY},{CAP.get('size', 112)},{bgra(CAP.get('color', '#ffffff'))},{bgra(CAP.get('color', '#ffffff'))},{bgra(CAP.get('outline', '#111111'))},&H80000000,-1,0,0,0,100,100,0,0,1,10,5,2,60,60,{E.get('captions_bottom', 400)},1

[Events]
Format: Layer, Start, End, Style, Name, MarginL, MarginR, MarginV, Effect, Text
""" + '\n'.join(events) + '\n')

def read(path):
    cap = cv2.VideoCapture(path); fps = cap.get(cv2.CAP_PROP_FPS); out = []
    while True:
        ok, f = cap.read()
        if not ok: break
        out.append(f)
    if not out: sys.exit(f'Cannot read {path}')
    return out, fps
clips = {p: read(p) for p in dict.fromkeys(s[0] for s in SEG)}
n = round(SEG[-1][4] * FPS)
ff = subprocess.Popen(['ffmpeg', '-y', '-loglevel', 'error', '-f', 'rawvideo', '-pix_fmt', 'bgr24', '-s', f'{W}x{H}', '-r', str(FPS), '-i', '-', '-i', 'mix.wav',
    '-vf', 'subtitles=captions.ass:fontsdir=.', '-af', 'apad', '-shortest', '-c:v', 'libx264', '-crf', '17', '-pix_fmt', 'yuv420p', '-c:a', 'aac', '-b:a', '192k', '-movflags', '+faststart', E['out']], stdin=subprocess.PIPE)
for i in range(n):
    t = i / FPS; p, s0, s1, o0, o1, *zm = next((s for s in SEG if t < s[4]), SEG[-1]); src, fps = clips[p]; k = min(1, (t - o0) / (o1 - o0))
    za, zb, cx, cy = zm[0] if zm else (1, 1, 0.5, 0.5)
    f = src[min(len(src) - 1, int((s0 + (s1 - s0) * (t - o0) / (o1 - o0)) * fps + 0.5))]
    q = za + (zb - za) * k; z = max(W / f.shape[1], H / f.shape[0]) * q # cover the frame, then zoom
    cx = min(1 - 0.5 / q, max(0.5 / q, cx)); cy = min(1 - 0.5 / q, max(0.5 / q, cy)) # never past the picture's edge
    g = cv2.warpAffine(f, np.float32([[z, 0, W / 2 - z * f.shape[1] * cx], [0, z, H / 2 - z * f.shape[0] * cy]]), (W, H), flags=cv2.INTER_LANCZOS4, borderMode=cv2.BORDER_REPLICATE)
    ff.stdin.write(cv2.addWeighted(g, 1.35, cv2.GaussianBlur(g, (0, 0), 1.6), -0.35, 0).tobytes()) # crisper ink after the upscale
ff.stdin.close()
if ff.wait(): sys.exit('ffmpeg failed')
print(f"{E['out']}: {n} frames, {n / FPS:.2f} s")
