# Says what this computer has and what is missing for the ai-footage-shorts pipeline: python doctor.py
import importlib.util, os, shutil, subprocess, sys

here = os.path.dirname(os.path.abspath(__file__)); vss = os.path.normpath(os.path.join(here, '..', '..', 'video-style-studio', 'scripts'))
ok = lambda b: 'ok     ' if b else 'MISSING'
rows = [
    ('ffmpeg', shutil.which('ffmpeg'), 'install ffmpeg 6+ (winget install ffmpeg / brew install ffmpeg / apt install ffmpeg)'),
    ('node', shutil.which('node'), 'install Node 18+ (narration, sound mix, thumbnail render)'),
    ('narrate.mjs + mix_audio.mjs', os.path.exists(os.path.join(vss, 'narrate.mjs')) and os.path.exists(os.path.join(vss, 'mix_audio.mjs')), 'install the video-style-studio skill next to this one (same repo)'),
    ('their node packages', os.path.isdir(os.path.join(vss, 'node_modules')), f'cd "{vss}" && npm install'),
]
for mod, why in (('cv2', 'opencv-python: build.py, cuts.py'), ('numpy', 'numpy'), ('PIL', 'pillow: button.py, caption font name'),
                 ('faster_whisper', 'faster-whisper: transcribe.py'),
                 ('demucs', 'demucs + torch: sep.py, only to replace the model\'s narrator')):
    rows.append((f'python: {mod}', importlib.util.find_spec(mod) is not None, f'pip install -r "{os.path.join(here, "requirements.txt")}"  ({why})'))
# narrate.mjs runs edge-tts with the first of python / python3 / py that has it, not necessarily this interpreter
tts = next((c for c in ('python', 'python3', 'py') if shutil.which(c) and subprocess.run([c, '-c', 'import edge_tts'], capture_output=True).returncode == 0), None)
rows.append(('edge-tts (for narrate.mjs)', tts, 'pip install edge-tts  (the free narrator voice; needs an internet connection)'))
print(f'python {sys.version.split()[0]} at {sys.executable}')
for name, have, fix in rows: print(f'{ok(have)} {name}' + ('' if have else f'\n         -> {fix}'))
if shutil.which('ffmpeg'):
    v = subprocess.run(['ffmpeg', '-version'], capture_output=True, text=True).stdout.split('\n')[0]; print('        ', v[:60])
