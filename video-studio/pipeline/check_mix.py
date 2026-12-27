"""Listens back: check_mix.py build/N audio-or-video   prints what speech recognition hears per line, and the pause after every punctuation mark."""
import json, os, re, subprocess, sys
import numpy as np
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import natural
SR = 24000
load = lambda f: np.frombuffer(subprocess.run(['ffmpeg', '-v', 'error', '-i', f, '-ac', '1', '-ar', str(SR), '-f', 'f32le', '-'], capture_output=True, check=True).stdout, np.float32)


def covered(B):
    """words where the effects are nearly as loud as the voice itself: measured, so it does not depend on the recogniser"""
    if not os.path.exists(B + '/sfx.wav'): return []
    t, v = json.load(open(B + '/timeline.json')), load(B + '/voice.wav')
    fx = load(B + '/sfx.wav') * 0.5; r = lambda a: 20 * np.log10(float(np.sqrt((a ** 2).mean())) + 1e-5) if len(a) else -99
    def speech(x):   # keep 300 Hz to 5 kHz, where words live: a deep boom does not hide them
        F = np.fft.rfft(x); f = np.fft.rfftfreq(len(x), 1 / SR); F[(f < 300) | (f > 5000)] = 0; return np.fft.irfft(F, len(x))
    fx, vo = speech(fx), speech(v); out = []
    n = SR // 50; top = np.percentile(np.abs(vo), 99)
    for w in t['words']:
        a, b = int(w['s'] * SR), int(w['e'] * SR); m = max(1, (b - a) // n); V, X = [np.array([np.sqrt((y[a + k * n:a + (k + 1) * n] ** 2).mean() + 1e-12) for k in range(m)]) for y in (vo * 2.2, fx)]
        on = V > max(V.max() * 0.15, top * 0.1)   # only while the word is sounding, not the pause after it
        if on.sum() < 2: continue
        hid = (X[on] > V[on]).mean()
        if hid > 0.4: out.append(f"{w['w']} at {w['s']:.1f}s ({hid * 100:.0f}% of it)")
    return out


def main(B, F):
    t = json.load(open(B + '/timeline.json'))
    x, v = load(F), load(B + '/voice.wav'); st = natural.Studio(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'models'))
    for i, b in enumerate(t['beats']):
        for lo, hi in ((0.1, 0), (-0.05, 0), (0.3, 0.1), (0.6, 0.3)):   # the recogniser sometimes returns nothing for a clear line, so a blank gets three more tries with a different start
            h = ' '.join(w for w, _ in st.hear(x[max(0, int((b['start'] - lo) * SR)):int((b['end'] + hi) * SR)]))
            if h: break
        print(f"{i + 1:2} {b['start']:5.1f}s {h or '*** NOTHING HEARD: buried? ***'}")
    e = np.sqrt(np.convolve(v ** 2, np.ones(480) / 480, 'same')); q = e < np.percentile(e, 95) * 0.06; W = t['words']; G = {}
    for a, b in zip(W, W[1:]):
        m = natural.mark(a['w']); lo, hi = int((a['s'] + 0.08) * SR), int((b['s'] + 0.08) * SR); c = best = 0
        for z in q[lo:hi]: c = c + 1 if z else 0; best = max(best, c)
        G.setdefault(m if m in natural.MARK else 'none', []).append(best / SR)
    for m, g in G.items(): print(f'after {m!r:6} n {len(g):3} least {min(g):.2f} middle {np.median(g):.2f} most {max(g):.2f}')
    print('covered words:', covered(B) or 'none')


if __name__ == '__main__': main(sys.argv[1], sys.argv[2])
