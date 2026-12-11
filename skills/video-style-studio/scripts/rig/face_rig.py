"""Blank a stick figure's face so eyes and mouth can be drawn live (blink, talk, expressions).
Usage: python face_rig.py <body_part.png> <out_blank.png> [--keep-brown]
Finds the face (largest skin-coloured region), the features inside it (holes in the skin: eyes, mouth, brows),
paints them over with the skin tone, and prints JSON: skin colour, face bbox, eyes [[x, y, r]], mouth [x, y, w].
--keep-brown keeps brown features (a moustache) instead of painting them over."""
import sys, json
import numpy as np
from PIL import Image
from scipy import ndimage

src, out = sys.argv[1], sys.argv[2]
keep_brown = '--keep-brown' in sys.argv
im = Image.open(src).convert('RGBA'); a = np.asarray(im).astype(int)
r, g, b, al = a[..., 0], a[..., 1], a[..., 2], a[..., 3]
skin = (al > 200) & (r > 200) & (g > 140) & (g < 225) & (b > 100) & (b < 200) & (r - b > 40)
lab, n = ndimage.label(skin)
sizes = ndimage.sum(skin, lab, range(1, n + 1))
face = lab == (int(np.argmax(sizes)) + 1)
ys, xs = np.nonzero(face)
fx0, fy0, fx1, fy1 = int(xs.min()), int(ys.min()), int(xs.max()), int(ys.max())
# the face with its features filled in (closing + hole fill): features = filled face minus skin
filled = ndimage.binary_fill_holes(ndimage.binary_closing(face, iterations=6))
feat = filled & ~face & (al > 0)
if keep_brown:  # moustache: brown, not dark ink
    brown = (r > 90) & (r < 190) & (g > 50) & (g < 140) & (b < 110) & (r - b > 40)
    feat &= ~ndimage.binary_dilation(brown, iterations=2)
skin_rgb = [int(np.median(c[face])) for c in (r, g, b)]
o = a.copy()
paint = ndimage.binary_dilation(feat, iterations=2) & filled
o[paint, 0], o[paint, 1], o[paint, 2] = skin_rgb
Image.fromarray(o.astype(np.uint8)).save(out)
# eyes = the two largest features in the upper part of the face; mouth = the largest in the lower part
fl, fn = ndimage.label(feat)
parts = []
for i in range(1, fn + 1):
    m = fl == i; s = int(m.sum())
    if s < 25: continue
    cy, cx = ndimage.center_of_mass(m); yy, xx = np.nonzero(m)
    parts.append({'c': [round(cx, 1), round(cy, 1)], 'w': int(xx.max() - xx.min() + 1), 'h': int(yy.max() - yy.min() + 1), 's': s})
mid = fy0 + (fy1 - fy0) * 0.55
upper = sorted([p for p in parts if p['c'][1] < mid], key=lambda p: -p['s'])[:2]
lower = sorted([p for p in parts if p['c'][1] >= mid], key=lambda p: -p['s'])[:1]
eyes = sorted([[p['c'][0], p['c'][1], round(max(p['w'], p['h']) / 2, 1)] for p in upper], key=lambda e: e[0])
mouth = [lower[0]['c'][0], lower[0]['c'][1], lower[0]['w']] if lower else None
print(json.dumps({'skin': '#%02x%02x%02x' % tuple(skin_rgb), 'face': [fx0, fy0, fx1, fy1], 'eyes': eyes, 'mouth': mouth}))
