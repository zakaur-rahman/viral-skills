"""Run still-to-film's prep_plate.py (AI 4x upscale + depth map) safely on any GPU.

Usage: python -I plate.py <same arguments as still-to-film/scripts/prep_plate.py> [--fp32]

prep_plate.py switches to half precision (fp16) on every CUDA GPU. GTX 16-series cards and GPUs older than compute
capability 7.0 produce NaNs in fp16, so the upscaled plate comes out black. On those cards (or with --fp32) this
wrapper keeps everything in full precision, which is about twice as slow on the GPU but correct, then runs
prep_plate.py unchanged (it is a bundled third-party skill, kept as its authors wrote it).
"""
import os, runpy, sys
import torch

here = os.path.dirname(os.path.abspath(__file__))
script = os.path.normpath(os.path.join(here, '..', '..', 'still-to-film', 'scripts', 'prep_plate.py'))
force = '--fp32' in sys.argv
sys.argv = [script] + [a for a in sys.argv[1:] if a != '--fp32']
if torch.cuda.is_available():
    name, (major, _) = torch.cuda.get_device_name(0), torch.cuda.get_device_capability(0)
    if force or 'GTX 16' in name or major < 7:
        print(f'{name}: fp16 is unreliable here, running in full precision (fp32)')
        torch.nn.Module.half = lambda self: self
        torch.Tensor.half = lambda self, *a, **k: self
runpy.run_path(script, run_name='__main__')
