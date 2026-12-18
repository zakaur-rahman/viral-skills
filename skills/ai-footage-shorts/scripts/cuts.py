# Finds the source clips' own shot changes inside edit.json segments. Near a segment's start or end they flash one wrong
# frame, which contact sheets miss. Run in the project folder: python cuts.py   (edit.json "fps" sets the clips' rate, default 24)
import json, cv2, numpy as np
E = json.load(open('edit.json', encoding='utf8')); S = E['segments']; F = E.get('fps', 24); cuts = {}
for p in {s[0] for s in S}:
    c = cv2.VideoCapture(p); prev = None; l = []; i = 0
    while True:
        ok, f = c.read()
        if not ok: break
        g = cv2.resize(f, (90, 160)).astype(np.float32)
        if prev is not None and float(np.abs(g - prev).mean()) > 28: l.append(i)
        prev = g; i += 1
    cuts[p] = l; print(p, 'shot changes at', [round(x / F, 2) for x in l])
for s in S:
    a = int(s[1] * F + .5); b = int((s[2] - (s[2] - s[1]) / (s[4] - s[3]) / F) * F + .5)
    for k in cuts[s[0]]:
        if a < k <= b:
            out = round(s[3] + (k / F - s[1]) * (s[4] - s[3]) / (s[2] - s[1]), 2)
            edge = min(k / F - s[1], s[2] - k / F) < 0.3
            print(('MOVE EDGE ' if edge else 'cut inside ') + str(s[:5]), 'at', round(k / F, 2), '-> out', out)
