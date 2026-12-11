"""Cut a white-background character sheet into transparent sprites, one per figure.
Usage: python cut_sprites.py <sheet.png> <out-dir> <prefix> <rows> <cols>
Background = near-white pixels connected to the border (inner whites like eyes and teeth stay opaque).
Each connected piece of ink goes to the grid cell holding its centre; cell borders sit at the emptiest line
near the even split, so figures that overlap a neighbour's band (raised hands, plumes) stay whole."""
import sys
import numpy as np
from PIL import Image, ImageFilter
from scipy import ndimage

sheet, out, prefix, rows, cols = sys.argv[1], sys.argv[2], sys.argv[3], int(sys.argv[4]), int(sys.argv[5])
im = Image.open(sheet).convert('RGB')
a = np.asarray(im).astype(np.int16)
near_white = (a.min(axis=2) > 228) & ((a.max(axis=2) - a.min(axis=2)) < 22)
lab, _ = ndimage.label(near_white)
border = set(np.unique(np.concatenate([lab[0], lab[-1], lab[:, 0], lab[:, -1]]))) - {0}
fg = ndimage.binary_opening(~np.isin(lab, list(border)), iterations=1)  # drop grain specks
H, W = fg.shape


def splits(profile, n):
    """n-1 split positions: the emptiest line within +-30% of a cell around each even split."""
    size = len(profile) / n
    out = []
    for k in range(1, n):
        lo, hi = int((k - 0.3) * size), int((k + 0.3) * size)
        out.append(lo + int(np.argmin(profile[lo:hi])))
    return [0] + out + [len(profile)]


ys_split = splits(fg.sum(axis=1), rows)
comp, nc = ndimage.label(fg)
objs = ndimage.find_objects(comp)
cent = ndimage.center_of_mass(fg, comp, range(1, nc + 1))
sizes = ndimage.sum(fg, comp, range(1, nc + 1))
cells = {}
for r in range(rows):
    band = fg[ys_split[r]:ys_split[r + 1]]
    xs_split = splits(band.sum(axis=0), cols)
    for i, (cy, cx) in enumerate(cent):
        if sizes[i] < 40 or not (ys_split[r] <= cy < ys_split[r + 1]):
            continue
        c = int(np.searchsorted(xs_split, cx, side='right')) - 1
        cells.setdefault((r, c), []).append(i + 1)

base = Image.fromarray(np.asarray(im))
for n, key in enumerate(sorted(cells), 1):
    ids = cells[key]
    mask = np.isin(comp, ids)
    ys, xs = np.nonzero(mask)
    pad = 8
    x0, y0, x1, y1 = max(0, xs.min() - pad), max(0, ys.min() - pad), min(W, xs.max() + pad + 1), min(H, ys.max() + pad + 1)
    alpha = Image.fromarray((mask[y0:y1, x0:x1] * 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(0.8))
    sprite = base.crop((x0, y0, x1, y1)); sprite.putalpha(alpha)
    sprite.save(f'{out}/{prefix}{n}.png')
    print(f'{prefix}{n}.png {x1 - x0}x{y1 - y0}')
assert len(cells) == rows * cols, f'found {len(cells)} figures, wanted {rows * cols}'
