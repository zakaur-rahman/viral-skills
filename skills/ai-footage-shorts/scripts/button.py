# The call-to-action button: draws it, then slides it onto the finished video on the spoken word and "clicks" it.
#   python button.py in.mp4 out.mp4 --at 44.62 [--click 45.5] [--text SUBSCRIBE] [--done SUBSCRIBED] [--color "#e8262a"] [--font font.ttf]
# --at: when the word ("Subscribe", "Follow", "Link below") starts in timings.json; --click: when it turns grey (default at + 0.9 s).
import argparse, os, subprocess, tempfile
from PIL import Image, ImageDraw, ImageFont

ap = argparse.ArgumentParser()
ap.add_argument('src'); ap.add_argument('out'); ap.add_argument('--at', type=float, required=True); ap.add_argument('--click', type=float)
ap.add_argument('--text', default='SUBSCRIBE'); ap.add_argument('--done', default='SUBSCRIBED'); ap.add_argument('--color', default='#e8262a')
ap.add_argument('--font', default=os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'assets', 'Fredoka-Bold.ttf'))
ap.add_argument('--y', type=int, default=1560, help='top of the button in a 1080x1920 frame')
a = ap.parse_args(); click = a.click if a.click is not None else a.at + 0.9
rgb = tuple(int(a.color[i:i + 2], 16) for i in (1, 3, 5))

def draw(path, fill, text):
    im = Image.new('RGBA', (720, 190), (0, 0, 0, 0)); d = ImageDraw.Draw(im); size = 92
    while size > 40 and d.textlength(text, font=ImageFont.truetype(a.font, size)) > 620: size -= 4  # long words shrink to fit
    f = ImageFont.truetype(a.font, size)
    d.rounded_rectangle((6, 14, 714, 184), 40, fill=(17, 17, 17, 255)); d.rounded_rectangle((14, 6, 706, 170), 36, fill=fill + (255,))
    w = d.textlength(text, font=f); d.text(((720 - w) / 2, 88 - size * 0.58), text, font=f, fill='white', stroke_width=3, stroke_fill=(17, 17, 17))
    im.save(path)

with tempfile.TemporaryDirectory() as tmp:
    on, off = os.path.join(tmp, 'on.png'), os.path.join(tmp, 'off.png'); draw(on, rgb, a.text); draw(off, (110, 110, 110), a.done)
    T, Y = a.at, a.y  # slides up from below the frame in 0.22 s, holds, then switches to the grey "done" picture
    fc = (f"[0][1]overlay=x=180:y='if(lt(t,{T}+0.22),1920-(1920-{Y})*sin(PI/2*min(1,max(0,(t-{T})/0.22))),{Y})':enable='between(t,{T},{click})':shortest=1[a];"
          f"[a][2]overlay=x=180:y={Y}:enable='gte(t,{click})':shortest=1")
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', a.src, '-loop', '1', '-i', on, '-loop', '1', '-i', off, '-filter_complex', fc,
                    '-c:v', 'libx264', '-crf', '17', '-pix_fmt', 'yuv420p', '-c:a', 'copy', '-movflags', '+faststart', a.out], check=True)
print(a.out)
