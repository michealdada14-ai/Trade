"""Makes the background song loop from the user's clip: song.py clip.mp4 [start] [loop seconds]   -> build/song.wav
The defaults fit the user's screen recording of Voyage Voyage. The song stays on this machine: never commit it."""
import os, subprocess, sys
import numpy as np
import soundfile as sf

clip, start, loop = sys.argv[1], float(sys.argv[2]) if len(sys.argv) > 2 else 0.5, float(sys.argv[3]) if len(sys.argv) > 3 else 19.4284
b = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'build'); os.makedirs(b, exist_ok=True); sr = 48000
raw = subprocess.run(['ffmpeg', '-v', 'error', '-i', clip, '-vn', '-ar', str(sr), '-ac', '2', '-f', 'f32le', '-'], capture_output=True, check=True).stdout
a = np.frombuffer(raw, np.float32).reshape(-1, 2); s, L, f = int(start * sr), int(loop * sr), int(.12 * sr)
x = a[s:s + L + f]
if len(x) < L + f: raise SystemExit('the clip is too short for this loop')
k = np.linspace(0, 1, f)[:, None]; y = x[:L].copy(); y[:f] = x[:f] * np.sqrt(k) + x[L:] * np.sqrt(1 - k)   # the end fades into the start
sf.write(os.path.join(b, 'song.wav'), (y / np.sqrt((y ** 2).mean()) * .1).mean(1), sr); print('build/song.wav', round(L / sr, 1), 's loop')
