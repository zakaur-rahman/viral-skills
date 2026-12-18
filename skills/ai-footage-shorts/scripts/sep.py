# Removes the video model's own narrator but keeps its sound effects: each clip -> fxN.mp4 (same picture, sound without the voice).
# Usage, in the project folder: python sep.py [clip.mp4 ...]   (default: every part-*.mp4, in name order -> fx1.mp4, fx2.mp4, ...)
# Needs demucs (pip install demucs) and ffmpeg. Uses the GPU when torch sees one.
import glob, subprocess, sys
import numpy as np, torch
from demucs.apply import apply_model
from demucs.pretrained import get_model

files = sys.argv[1:] or sorted(glob.glob('part-*.mp4'))
if not files: sys.exit('No clips: name them part-1-*.mp4, part-2-*.mp4, ... or pass them as arguments')
m = get_model('htdemucs').eval(); dev = 'cuda' if torch.cuda.is_available() else 'cpu'
for n, f in enumerate(files, 1):
    a = np.frombuffer(subprocess.run(['ffmpeg', '-loglevel', 'error', '-i', f, '-vn', '-ar', '44100', '-ac', '2', '-f', 'f32le', '-'], capture_output=True).stdout, np.float32).reshape(-1, 2).T.copy()
    x = torch.tensor(a); r = x.mean(0)
    with torch.no_grad(): s = apply_model(m, ((x - r.mean()) / r.std())[None], device=dev, split=True)[0]
    s = (s * r.std() + r.mean()).cpu().numpy(); b = sum(s[i] for i, k in enumerate(m.sources) if k != 'vocals')
    subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-i', f, '-f', 'f32le', '-ar', '44100', '-ac', '2', '-i', '-', '-map', '0:v', '-map', '1:a', '-c:v', 'copy', '-c:a', 'aac', '-b:a', '256k', f'fx{n}.mp4'], input=b.T.astype(np.float32).tobytes(), check=True)
    h = 22050; print(f, '->', f'fx{n}.mp4', 'effects dB per 0.5 s', [round(float(20 * np.log10(np.sqrt((b[:, k:k + h] ** 2).mean()) + 1e-6))) for k in range(0, b.shape[1] - h, h)])
