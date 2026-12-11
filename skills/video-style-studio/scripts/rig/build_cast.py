"""Rig a cast of stick-figure / cartoon sprites in one go, for lib/puppet.js and lib/stage.js.

Usage:
  python build_cast.py <sheet.png> <out-dir> --grid ROWSxCOLS --names a,b,c,...    # a character sheet
  python build_cast.py <sprite.png> [<sprite.png> ...] <out-dir> --names a,b         # single sprites

For each character it writes <out-dir>/<name>/:
  body.png   the art without its limb strokes (head, hat, clothes stay as drawn)
  face.png   the body with eyes and mouth painted over, when a face was found (live eyes/mouth are drawn on it)
  prop_N.png anything solid held in a hand (mug, musket, flag...), drawn in the hand at its grip
  rig.json   size, ink width, shoulders, hips, arm/leg length, footY, props (grip + rest angle), face (eyes, mouth)

How it works:
  - limbs are thin strokes: a morphological opening removes them, solid shapes survive (body, props)
  - each removed stroke that touches the body gives a joint (where it meets the body) and a length (its far end)
  - the hip goes higher than where the leg stroke meets the body (clothing hides the thigh): without this the
    leg swings from the hem and reads as "moving from the knee"
  - faces: the largest skin-coloured region; its holes (eyes, mouth, brows) are painted over
Check the result with a walk test before using a new character (see references/stage.md, "Rig check").
Needs numpy, scipy, pillow (the reverse-video venv has them).
"""
import argparse, json, math, os, sys
import numpy as np
from PIL import Image, ImageFilter
from scipy import ndimage


def alpha_of(im):
    return np.asarray(im)[..., 3] > 40


def cut_sheet(path, rows, cols):
    """Split a white-background sheet into transparent sprites (same method as cut_sprites.py)."""
    im = Image.open(path).convert('RGB'); a = np.asarray(im).astype(np.int16)
    near_white = (a.min(axis=2) > 228) & ((a.max(axis=2) - a.min(axis=2)) < 22)
    lab, _ = ndimage.label(near_white)
    border = set(np.unique(np.concatenate([lab[0], lab[-1], lab[:, 0], lab[:, -1]]))) - {0}
    fg = ndimage.binary_opening(~np.isin(lab, list(border)), iterations=1)
    H, W = fg.shape

    def splits(profile, n):
        size = len(profile) / n; out = [0]
        for k in range(1, n):
            lo, hi = int((k - 0.3) * size), int((k + 0.3) * size); out.append(lo + int(np.argmin(profile[lo:hi])))
        return out + [len(profile)]
    ys = splits(fg.sum(axis=1), rows)
    comp, nc = ndimage.label(fg)
    cent = ndimage.center_of_mass(fg, comp, range(1, nc + 1)); sizes = ndimage.sum(fg, comp, range(1, nc + 1))
    cells = {}
    for r in range(rows):
        xs = splits(fg[ys[r]:ys[r + 1]].sum(axis=0), cols)
        for i, (cy, cx) in enumerate(cent):
            if sizes[i] >= 40 and ys[r] <= cy < ys[r + 1]:
                cells.setdefault((r, int(np.searchsorted(xs, cx, side='right')) - 1), []).append(i + 1)
    sprites = []
    for key in sorted(cells):
        mask = np.isin(comp, cells[key]); yy, xx = np.nonzero(mask); p = 8
        x0, y0, x1, y1 = max(0, xx.min() - p), max(0, yy.min() - p), min(W, xx.max() + p + 1), min(H, yy.max() + p + 1)
        s = im.crop((x0, y0, x1, y1)); s.putalpha(Image.fromarray((mask[y0:y1, x0:x1] * 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(0.8)))
        sprites.append(s)
    return sprites


def split_parts(sprite, r=6):
    """Solid pieces (body first, then props) with the thin limb strokes removed."""
    a = np.asarray(sprite); al = a[..., 3] > 40
    yy, xx = np.mgrid[-r:r + 1, -r:r + 1]; disk = xx * xx + yy * yy <= r * r
    lab, n = ndimage.label(ndimage.binary_opening(al, structure=disk))
    parts = []
    for i in range(1, n + 1):
        comp = lab == i
        if comp.sum() >= 150:
            parts.append((int(comp.sum()), ndimage.binary_dilation(comp, structure=disk) & al))
    parts.sort(key=lambda p: -p[0])
    return al, parts


def measure(al, body, props):
    strokes = al & ~body & ~props
    near = ndimage.binary_dilation(body, iterations=3)
    ys, xs = np.nonzero(body); y0, y1 = ys.min(), ys.max()
    lab, n = ndimage.label(strokes)
    ink = float(np.median(ndimage.distance_transform_edt(strokes)[strokes]) * 2 + 1) if strokes.any() else 7.0
    limbs = []
    for i in range(1, n + 1):
        comp = lab == i
        if comp.sum() < 60 or not (comp & near).any(): continue
        jy, jx = ndimage.center_of_mass(comp & near); cy, cx = np.nonzero(comp)
        d = np.hypot(cx - jx, cy - jy); k = int(d.argmax())
        limbs.append({'joint': [float(jx), float(jy)], 'end': [float(cx[k]), float(cy[k])], 'len': float(d[k]),
                      'kind': 'arm' if jy < y0 + (y1 - y0) * 0.8 else 'leg'})
    return round(ink, 1), limbs


def face_of(rgba):
    """Blank face (eyes + mouth painted with skin) and the feature positions, or None if no clear face."""
    a = rgba.astype(int); r, g, b, al = a[..., 0], a[..., 1], a[..., 2], a[..., 3]
    skin = (al > 200) & (r > 200) & (g > 140) & (g < 225) & (b > 100) & (b < 200) & (r - b > 40)
    lab, n = ndimage.label(skin)
    if n == 0: return None
    face = lab == (int(np.argmax(ndimage.sum(skin, lab, range(1, n + 1)))) + 1)
    if face.sum() < 800: return None
    filled = ndimage.binary_fill_holes(ndimage.binary_closing(face, iterations=6))
    feat = filled & ~face & (al > 0)
    # facial hair (brown, not black ink) stays in the art and is drawn again over the live mouth
    brown = (r > 90) & (r < 200) & (g > 50) & (g < 145) & (b < 110) & (r - b > 35) & (al > 150)
    # facial hair overlaps the lower face (a moustache, a beard): next to the skin, between the eyes and the chin
    fy, _ = np.nonzero(face); rows = np.arange(face.shape[0])[:, None]
    around = ndimage.binary_dilation(filled, iterations=10) & (rows < fy.max() - 3) & (rows > fy.min() + 0.45 * (fy.max() - fy.min()))
    hair = ndimage.binary_dilation(ndimage.binary_opening(brown & around, iterations=1), iterations=2) & (al > 0)
    feat &= ~hair
    fl, fn = ndimage.label(feat); ys, xs = np.nonzero(face); mid = ys.min() + (ys.max() - ys.min()) * 0.55
    parts = []
    for i in range(1, fn + 1):
        m = fl == i
        if m.sum() < 25: continue
        cy, cx = ndimage.center_of_mass(m); yy, xx = np.nonzero(m)
        parts.append((int(m.sum()), cx, cy, xx.max() - xx.min() + 1, yy.max() - yy.min() + 1))
    upper = sorted([p for p in parts if p[2] < mid], key=lambda p: -p[0])[:2]
    lower = sorted([p for p in parts if p[2] >= mid], key=lambda p: -p[0])[:1]
    if len(upper) < 2: return None
    # an eye that sticks out of the head outline can't be painted over cleanly: keep the drawn face
    if min(p[0] for p in upper) < 0.35 * max(p[0] for p in upper): return None
    skin_rgb = [int(np.median(c[face])) for c in (r, g, b)]
    out = a.copy(); paint = ndimage.binary_dilation(feat, iterations=2) & filled
    for c in range(3): out[..., c][paint] = skin_rgb[c]
    eyes = sorted([[round(p[1], 1), round(p[2], 1), round(max(p[3], p[4]) / 2, 1)] for p in upper])
    mouth = [round(lower[0][1], 1), round(lower[0][2] + 2, 1), int(lower[0][3])] if lower else None
    if hair.sum() > 150:  # facial hair hides the features' edges: keep the drawn face (rig the mouth by hand, see stage.md)
        return 'hair'
    return out.astype(np.uint8), {'skin': '#%02x%02x%02x' % tuple(skin_rgb), 'eyes': eyes, 'mouth': mouth}, None


def rig(sprite, outdir, name):
    os.makedirs(outdir, exist_ok=True)
    a = np.asarray(sprite.convert('RGBA'))
    al, parts = split_parts(sprite)
    body = parts[0][1]
    props_masks = [m for area, m in parts[1:] if area > 1200]
    props_all = np.zeros_like(body)
    for m in props_masks: props_all |= m
    ink, limbs = measure(al, body, props_all)
    save = lambda mask, fn: Image.fromarray(np.where(mask[..., None], a, 0).astype(np.uint8)).save(os.path.join(outdir, fn))
    save(body, 'body.png')
    arms = sorted([l for l in limbs if l['kind'] == 'arm'], key=lambda l: l['joint'][0])
    legs = sorted([l for l in limbs if l['kind'] == 'leg'], key=lambda l: l['joint'][0])
    ys, xs = np.nonzero(body); cx = float(xs.mean())
    # legs: feet at the lowest leg end; hips raised into the clothing by ~0.3 leg; leg length bends the knee slightly
    if legs:
        foot_y = max(l['end'][1] for l in legs); hip_y = min(l['joint'][1] for l in legs) - 0.3 * max(l['len'] for l in legs)
        hips = [[round(l['joint'][0], 1), round(hip_y, 1)] for l in legs[:2]]
    else:
        foot_y = float(ys.max()); hip_y = foot_y - 1; hips = [[cx - 10, hip_y], [cx + 10, hip_y]]
    if len(hips) == 1: hips.append([round(2 * cx - hips[0][0], 1), hips[0][1]])
    leg = round(max(10.0, (foot_y - hip_y) * 1.12), 1)
    if arms:
        shoulders = [[round(l['joint'][0], 1), round(l['joint'][1], 1)] for l in arms[:2]]
        if len(shoulders) == 1: shoulders.append([round(2 * cx - shoulders[0][0], 1), shoulders[0][1]])
        arm = round(max(48.0, max(l['len'] for l in arms) * 0.95), 1)
    else:  # arms are part of the art (e.g. hands cupped at the mouth)
        shoulders, arm = [[cx - 30, float(ys.min()) + 0.55 * (foot_y - ys.min())], [cx + 30, float(ys.min()) + 0.55 * (foot_y - ys.min())]], 0
    props = {}
    for k, m in enumerate(props_masks, 1):
        my, mx = ndimage.center_of_mass(m)
        near = min(arms, key=lambda l: math.hypot(l['end'][0] - mx, l['end'][1] - my), default=None)
        if not near: continue
        save(m, f'prop_{k}.png')
        props[f'prop_{k}'] = {'img': f'prop_{k}.png', 'grip': [round(near['end'][0], 1), round(near['end'][1], 1)],
                              'rest': round(math.atan2(near['end'][1] - near['joint'][1], near['end'][0] - near['joint'][0]), 3),
                              'arm': 'armR' if near is arms[-1] else 'armL'}
    out = {'name': name, 'size': list(sprite.size), 'ink': ink, 'body': 'body.png', 'shoulders': shoulders, 'hips': hips,
           'arm': arm, 'leg': leg, 'footY': round(float(foot_y), 1), 'props': props}
    body_rgba = np.where(body[..., None], a, 0).astype(np.uint8)
    # hat: whatever sits above the top of the face (skin). It becomes its own layer that lags and pops (secondary motion).
    ra, ga, ba = (body_rgba[..., c].astype(int) for c in range(3))
    skin = body & (ra > 200) & (ga > 140) & (ga < 225) & (ba > 100) & (ba < 200) & (ra - ba > 40)
    sl, sn = ndimage.label(skin)
    if sn:
        head = sl == (int(np.argmax(ndimage.sum(skin, sl, range(1, sn + 1)))) + 1); hy, hx = np.nonzero(head)
        line = int(hy.min()) + 3
        if body[:line].sum() > 0.25 * head.sum():  # enough art above the face to be a hat/helmet/turban
            out['hat'] = {'line': line, 'pivot': [round(float(hx.mean()), 1), line]}
    f = face_of(body_rgba)
    out['face_note'] = 'facial hair: drawn face kept' if f == 'hair' else None
    if f == 'hair': f = None
    if f:
        Image.fromarray(f[0]).save(os.path.join(outdir, 'face.png')); out['face'] = {'blank': 'face.png', **f[1]}
        if f[2] is not None: Image.fromarray(f[2]).save(os.path.join(outdir, 'face_overlay.png')); out['face']['overlay'] = 'face_overlay.png'
    with open(os.path.join(outdir, 'rig.json'), 'w') as fh: json.dump(out, fh, indent=1)
    return out


def main():
    ap = argparse.ArgumentParser(); ap.add_argument('inputs', nargs='+'); ap.add_argument('--grid'); ap.add_argument('--names', required=True)
    o = ap.parse_args(); *ins, outdir = o.inputs; names = o.names.split(',')
    sprites = cut_sheet(ins[0], *map(int, o.grid.lower().split('x'))) if o.grid else [Image.open(p).convert('RGBA') for p in ins]
    if len(names) != len(sprites): sys.exit(f'{len(sprites)} figures found but {len(names)} names given')
    for name, s in zip(names, sprites):
        if name in ('-', 'skip'): continue
        r = rig(s, os.path.join(outdir, name), name)
        print(f"{name}: arms {len([1 for _ in r['shoulders']]) if r['arm'] else 0}, arm {r['arm']}, leg {r['leg']}, props {list(r['props'])}, face {'live' if 'face' in r else 'drawn'}{' (' + r['face_note'] + ')' if r.get('face_note') else ''}, hat {'yes' if 'hat' in r else 'no'}")
    assert all(os.path.exists(os.path.join(outdir, n, 'rig.json')) for n in names if n not in ('-', 'skip'))


if __name__ == '__main__':
    main()
