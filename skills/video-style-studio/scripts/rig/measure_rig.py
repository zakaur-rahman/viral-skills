"""Measure a stick figure's limbs from its sprite and its split body part (split_rig.py).
Usage: python measure_rig.py <sprite.png> <body_part.png> [prop_part.png ...]
Prints JSON: body bbox, ink width, and per limb the joint (where the stroke meets the body), the far end
(hand / foot) and the length, sorted as arms (upper body) then legs. Removed strokes = sprite minus body minus props."""
import sys, json
import numpy as np
from PIL import Image
from scipy import ndimage

sprite = np.asarray(Image.open(sys.argv[1]).convert('RGBA'))[..., 3] > 40
body = np.asarray(Image.open(sys.argv[2]).convert('RGBA'))[..., 3] > 40
props = np.zeros_like(body)
for p in sys.argv[3:]:
    props |= np.asarray(Image.open(p).convert('RGBA'))[..., 3] > 40
strokes = sprite & ~body & ~props
ys, xs = np.nonzero(body)
x0, y0, x1, y1 = int(xs.min()), int(ys.min()), int(xs.max()), int(ys.max())
near_body = ndimage.binary_dilation(body, iterations=3)
lab, n = ndimage.label(strokes)
ink = float(np.median(ndimage.distance_transform_edt(strokes)[strokes]) * 2 + 1) if strokes.any() else 6.0
limbs = []
for i in range(1, n + 1):
    comp = lab == i
    if comp.sum() < 60:
        continue
    contact = comp & near_body
    if not contact.any():
        continue
    jy, jx = ndimage.center_of_mass(contact)
    cy, cx = np.nonzero(comp)
    d = np.hypot(cx - jx, cy - jy)
    k = int(d.argmax())
    limbs.append({'joint': [round(jx, 1), round(jy, 1)], 'end': [int(cx[k]), int(cy[k])], 'length': round(float(d[k]), 1),
                  'kind': 'arm' if jy < y0 + (y1 - y0) * 0.8 else 'leg'})
limbs.sort(key=lambda l: (l['kind'] != 'arm', l['joint'][0]))
print(json.dumps({'size': list(sprite.shape[::-1]), 'body': [x0, y0, x1, y1], 'ink': round(ink, 1), 'limbs': limbs}))
