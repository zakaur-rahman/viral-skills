"""Split a stick-figure sprite into rig parts: solid shapes (body, props) stay, thin limb strokes go.
Usage: python split_rig.py <sprite.png> <out-prefix> [open-radius=6]
Writes <out-prefix>_partN.png (full sprite size, transparent elsewhere) and prints each part's bbox and area.
Thin strokes (limbs, ~5 px) vanish under a morphological opening; heads, coats, hats, mugs, muskets and horse heads
survive. Each surviving piece is grown back by the radius so it keeps its own outline."""
import sys
import numpy as np
from PIL import Image
from scipy import ndimage

src, prefix = sys.argv[1], sys.argv[2]
r = int(sys.argv[3]) if len(sys.argv) > 3 else 6
im = Image.open(src).convert('RGBA')
a = np.asarray(im)
alpha = a[..., 3] > 40
yy, xx = np.mgrid[-r:r + 1, -r:r + 1]
disk = xx * xx + yy * yy <= r * r
solid = ndimage.binary_opening(alpha, structure=disk)
lab, n = ndimage.label(solid)
parts = []
for i in range(1, n + 1):
    comp = lab == i
    area = int(comp.sum())
    if area < 150:
        continue
    grown = ndimage.binary_dilation(comp, structure=disk, iterations=1) & alpha
    ys, xs = np.nonzero(grown)
    parts.append((area, grown, (xs.min(), ys.min(), xs.max(), ys.max())))
parts.sort(key=lambda p: -p[0])
for k, (area, mask, box) in enumerate(parts, 1):
    out = a.copy()
    out[..., 3] = np.where(mask, a[..., 3], 0)
    Image.fromarray(out).save(f'{prefix}_part{k}.png')
    print(f'{prefix}_part{k}.png area={area} bbox={box}')
