# What the narrator really says, with times: python transcribe.py clip.mp4 [--from 12 --to 16] [--model small.en]
# Use it on the model's footage (did it speak every VO line, once, in order?) and on the finished video.
import argparse, subprocess
import numpy as np
from faster_whisper import WhisperModel

ap = argparse.ArgumentParser(); ap.add_argument('file'); ap.add_argument('--from', dest='a', type=float); ap.add_argument('--to', dest='b', type=float)
ap.add_argument('--model', default='small.en', help='small.en for English; small for other languages'); a = ap.parse_args()
cut = (['-ss', str(a.a)] if a.a is not None else []) + (['-to', str(a.b)] if a.b is not None else [])
pcm = subprocess.run(['ffmpeg', '-v', 'error', *cut, '-i', a.file, '-f', 'f32le', '-ac', '1', '-ar', '16000', '-'], capture_output=True, check=True).stdout
segs, _ = WhisperModel(a.model, device='cpu', compute_type='int8').transcribe(np.frombuffer(pcm, np.float32))  # a 16 kHz array: opening the file directly fails on some systems
for s in segs: print(f'{s.start + (a.a or 0):6.2f}-{s.end + (a.a or 0):6.2f}  {s.text.strip()}')
