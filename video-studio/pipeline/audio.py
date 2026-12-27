"""Procedural background music + sound effects, timed from the story and timeline.

Usage: python3 pipeline/audio.py stories/x.json build/x/
Writes music.wav and sfx.wav (44.1 kHz mono) into the build dir.
"""
import json, os, sys
import numpy as np
import soundfile as sf
from scipy.signal import butter, sosfilt

SR = 44100
rng = np.random.default_rng(7)


def lp(x, hz, order=2):
    return sosfilt(butter(order, hz, 'low', fs=SR, output='sos'), x)


def hp(x, hz, order=2):
    return sosfilt(butter(order, hz, 'high', fs=SR, output='sos'), x)


def bp(x, lo, hi, order=2):
    return sosfilt(butter(order, [lo, hi], 'band', fs=SR, output='sos'), x)


def t_(d):
    return np.arange(int(d * SR)) / SR


def env(n, a=0.005, d=0.2):
    t = np.arange(n) / SR
    e = np.minimum(1, t / max(a, 1e-4)) * np.exp(-t / d)
    return e


def note_hz(midi):
    return 440.0 * 2 ** ((midi - 69) / 12)


# ------------------------------------------------------------------ SFX
def sfx_whoosh(d=0.45):
    n = int(d * SR); x = rng.standard_normal(n)
    t = np.arange(n) / n
    sweep = np.zeros(n)
    for i, (a, b) in enumerate([(300, 900), (900, 2500), (2500, 5000)]):
        sweep += bp(x, a, b) * np.exp(-((t - (0.3 + i * 0.15)) ** 2) / 0.02)
    return sweep * np.sin(np.pi * t) * 0.9


def sfx_flush():
    """a toilet flush: handle clunk, rush of water, then the bowl draining with a gurgle"""
    d = 2.1; n = int(d * SR); t = np.arange(n) / SR; x = rng.standard_normal(n); out = np.zeros(n)
    k = int(0.05 * SR); out[:k] += bp(rng.standard_normal(k), 300, 1800) * env(k, 0.001, 0.012) * 1.6
    rush = np.clip((t - 0.06) / 0.18, 0, 1) * np.exp(-np.clip(t - 0.5, 0, None) / 0.42)
    out += (bp(x, 350, 1400) * 1.1 + bp(x, 1400, 4200) * 0.55) * rush * (1 + 0.25 * np.sin(2 * np.pi * 7 * t + 2 * np.sin(2 * np.pi * 1.7 * t)))
    g = np.exp(-((t - 1.35) / 0.3) ** 2); f = 330 - 150 * np.clip((t - 0.9) / 0.9, 0, 1) + 45 * np.sin(2 * np.pi * 11 * t)
    out += np.sin(2 * np.pi * np.cumsum(f) / SR) * g * (0.5 + 0.5 * np.sin(2 * np.pi * 12.5 * t)) ** 2 * 0.4
    return out * 0.9


def sfx_cash():
    out = np.zeros(int(0.9 * SR))
    click = hp(rng.standard_normal(int(0.04 * SR)), 2000) * env(int(0.04 * SR), 0.001, 0.01)
    out[:len(click)] += click * 0.6
    for start, freqs in [(0.05, [2093, 3136, 4186]), (0.16, [2637, 3951, 5274])]:
        tt = t_(0.7); s = sum(np.sin(2 * np.pi * f * tt) / (k + 1) for k, f in enumerate(freqs))
        s *= env(len(tt), 0.002, 0.18)
        i = int(start * SR); out[i:i + len(s)] += s[:len(out) - i] * 0.5
    return out


def sfx_pop():
    tt = t_(0.12); f = 900 * np.exp(-tt * 18) + 250
    return np.sin(2 * np.pi * np.cumsum(f) / SR) * env(len(tt), 0.001, 0.05) * 0.4   # louder than this it covers the end of the word it lands on


def sfx_boom():
    tt = t_(1.2); f = 90 * np.exp(-tt * 3) + 35
    s = np.sin(2 * np.pi * np.cumsum(f) / SR) * env(len(tt), 0.003, 0.45)
    s += lp(rng.standard_normal(len(tt)), 400) * env(len(tt), 0.001, 0.12) * 0.6
    return s * 0.9


def sfx_fail():
    out = []
    for i, m in enumerate([62, 61, 60, 59]):
        d = 0.32 if i < 3 else 0.8
        tt = t_(d); f = note_hz(m - 12) * (1 - 0.03 * tt / d if i == 3 else 1)
        s = np.sign(np.sin(2 * np.pi * np.cumsum(np.full(len(tt), f)) / SR)) * 0.3
        s = lp(s, 1200) * np.minimum(1, tt / 0.02) * np.exp(-tt * (1.5 if i == 3 else 3))
        out.append(s)
    return np.concatenate(out) * 0.6


def sfx_sparkle():
    out = np.zeros(int(1.2 * SR))
    for i, m in enumerate([84, 88, 91, 96, 100, 103]):
        tt = t_(0.5); s = np.sin(2 * np.pi * note_hz(m) * tt) * env(len(tt), 0.002, 0.12)
        j = int(i * 0.06 * SR); out[j:j + len(s)] += s * 0.35
    return out


def sfx_ding():
    tt = t_(1.0)
    return (np.sin(2 * np.pi * 1318 * tt) + 0.4 * np.sin(2 * np.pi * 2636 * tt)) * env(len(tt), 0.002, 0.3) * 0.4


def sfx_gasp():
    n = int(0.5 * SR); x = bp(rng.standard_normal(n), 800, 3000)
    t = np.arange(n) / n
    return x * np.sin(np.pi * np.minimum(1, t * 1.3)) ** 2 * 0.5


def sfx_tick():
    out = np.zeros(int(2.6 * SR))   # five clock ticks, soft enough to sit under speech
    for k in range(5):
        tt = t_(0.03); c = np.sin(2 * np.pi * (2400 if k % 2 else 1900) * tt) * env(len(tt), 0.0005, 0.006); i = int(k * 0.5 * SR); out[i:i + len(c)] += c
    return out * 0.45


def sfx_whistle():
    tt = t_(0.55); f = 2350 + 130 * np.sin(2 * np.pi * 32 * tt)
    return np.sin(2 * np.pi * np.cumsum(f) / SR) * np.minimum(1, np.minimum(tt / 0.02, (0.55 - tt) / 0.06)) * 0.3


def sfx_heartbeat():
    out = np.zeros(int(1.0 * SR))
    for st in (0.0, 0.25):
        tt = t_(0.2); s = np.sin(2 * np.pi * 55 * tt) * env(len(tt), 0.002, 0.06)
        i = int(st * SR); out[i:i + len(s)] += s
    return out * 0.9


def sfx_pencil():
    out = np.zeros(int(1.1 * SR))
    for at, g in [(0, 1), (0.16, .6), (0.27, .4), (0.35, .28), (0.41, .2), (0.46, .14)]:
        tt = t_(0.05); s = (np.sin(2 * np.pi * 2300 * tt) + .6 * np.sin(2 * np.pi * 3700 * tt)) * env(len(tt), 0.0005, 0.010)
        i = int(at * SR); out[i:i + len(s)] += s * g
    return out * 0.9


def sfx_chime():
    out = np.zeros(int(1.0 * SR))
    for i, m in enumerate([79, 76, 72]):
        tt = t_(0.5); s = np.sin(2 * np.pi * note_hz(m) * tt) * env(len(tt), 0.004, 0.2); j = int(i * 0.17 * SR); out[j:j + len(s)] += s * .45
    return out


def sfx_crash():
    tt = t_(0.9); n = rng.standard_normal(len(tt)); s = hp(n, 1500) * env(len(tt), .001, .18) + bp(n, 200, 900) * env(len(tt), .001, .1)
    for f in (1870, 2930, 4210): s += np.sin(2 * np.pi * f * tt) * env(len(tt), .001, .15) * .3
    return s * .5


def sfx_punch():
    tt = t_(0.22); f = 160 * np.exp(-tt * 14) + 50
    return (np.sin(2 * np.pi * np.cumsum(f) / SR) + bp(rng.standard_normal(len(tt)), 500, 2500) * .7) * env(len(tt), .001, .05)


def recorded(name):
    """a real recording from pipeline/sounds (human sounds must never be synthesized: they come out creepy)"""
    return lambda: sf.read(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'sounds', name + '.ogg'))[0]


SFX = {'flush': sfx_flush, 'pencil': sfx_pencil, 'chime': sfx_chime, 'crash': sfx_crash, 'punch': sfx_punch, 'laugh': recorded('laugh'), 'laugh_man': recorded('laugh_man'), 'whoosh': sfx_whoosh, 'cash': sfx_cash, 'pop': sfx_pop, 'boom': sfx_boom, 'fail': sfx_fail,
       'sparkle': sfx_sparkle, 'ding': sfx_ding, 'gasp': sfx_gasp, 'heartbeat': sfx_heartbeat, 'tick': sfx_tick, 'whistle': sfx_whistle}


# ------------------------------------------------------------------ MUSIC
PROGS = {
    'tense': [(57, 'm'), (53, 'M'), (48, 'M'), (55, 'M')],     # Am F C G
    'upbeat': [(48, 'M'), (55, 'M'), (57, 'm'), (53, 'M')],    # C G Am F
    'mystery': [(50, 'm'), (46, 'M'), (53, 'M'), (52, 'm')],   # Dm Bb F Em
    'epic': [(57, 'm'), (57, 'm'), (53, 'M'), (52, 'M')],      # Am Am F E
    'sad': [(53, 'M'), (55, 'M'), (52, 'm'), (57, 'm')],       # F G Em Am
    'funny': [(48, 'M'), (57, 'm'), (50, 'm'), (55, 'M')],     # C Am Dm G
}


def chord(root, q):
    return [root, root + (3 if q == 'm' else 4), root + 7]


def music(duration, mood='tense', bpm=100, shift=0):
    beat = 60 / bpm
    bar = beat * 4
    n = int(duration * SR) + SR
    out = np.zeros(n)
    prog = [(r + shift, q) for r, q in PROGS.get(mood, PROGS['tense'])]
    bars = int(duration / bar) + 2
    kick = np.sin(2 * np.pi * np.cumsum(60 + 90 * np.exp(-t_(0.3) * 30)) / SR) * env(int(0.3 * SR), 0.001, 0.12)
    snare = bp(rng.standard_normal(int(0.2 * SR)), 1200, 6000) * env(int(0.2 * SR), 0.001, 0.05) * 0.5
    hat = hp(rng.standard_normal(int(0.05 * SR)), 7000) * env(int(0.05 * SR), 0.001, 0.015) * 0.35

    def put(sig, at, g=1.0):
        i = int(at * SR)
        if i >= n:
            return
        m = min(len(sig), n - i); out[i:i + m] += sig[:m] * g

    for b in range(bars):
        t0 = b * bar
        root, q = prog[b % len(prog)]
        notes = chord(root, q)
        drums = b >= 2
        # pad
        tt = t_(bar)
        pad = sum(sum(np.sin(2 * np.pi * note_hz(m) * dt * tt) for dt in (0.997, 1.003)) for m in notes)
        pad *= np.minimum(1, tt / 0.4) * np.minimum(1, (bar - tt) / 0.3)
        put(lp(pad, 1500) * 0.05, t0)
        # bass
        for k in range(8):
            bt = t_(beat / 2); f = note_hz(root - 12)
            bs = (np.sin(2 * np.pi * f * bt) + 0.3 * np.sin(4 * np.pi * f * bt)) * env(len(bt), 0.005, 0.18)
            put(bs * 0.22, t0 + k * beat / 2)
        # pluck arpeggio
        arp = [notes[0] + 12, notes[1] + 12, notes[2] + 12, notes[1] + 12, notes[0] + 24, notes[2] + 12, notes[1] + 12, notes[2] + 12]
        for k, m in enumerate(arp):
            pt = t_(0.4); s = (2 * np.abs(2 * ((note_hz(m) * pt) % 1) - 1) - 1) * env(len(pt), 0.002, 0.12)
            put(s * 0.07, t0 + k * beat / 2)
        if drums:
            for k in range(4):
                if k in (0, 2): put(kick, t0 + k * beat, 0.55)
                if k in (1, 3): put(snare, t0 + k * beat, 0.35)
            for k in range(8):
                put(hat, t0 + k * beat / 2, 0.5 if k % 2 else 0.3)
    out = out[:int(duration * SR)]
    fade = int(1.5 * SR)
    out[-fade:] *= np.linspace(1, 0, fade)
    return out / max(1e-6, np.abs(out).max()) * 0.8


# ------------------------------------------------------------------ EVENTS
def main(story_path, out_dir):
    story = json.load(open(story_path))
    tl = json.load(open(os.path.join(out_dir, 'timeline.json')))
    dur = tl['duration']
    song = os.path.join(out_dir, '..', story['song']) if story.get('song') else ''   # a looped song kept on this machine only (never in the public repo); without it our own music plays
    if song and os.path.exists(song):
        import soundfile, scipy.signal as ss
        x, r = soundfile.read(song); x = ss.resample_poly(x if x.ndim == 1 else x.mean(1), SR, r); n = int(dur * SR); m = np.tile(x, n // len(x) + 1)[:n] * 0.5   # about 17 dB under the voice
        f = int(1.2 * SR); m[-f:] *= np.linspace(1, 0, f)
    else:
        m = music(dur, story.get('music', 'tense'), story.get('bpm', 100),
                  sum(map(ord, story['title'])) % 7 - 3 if story.get('style') == 'cartoon' else 0)
    gain = np.ones(len(m))   # "quiet": true on a beat cuts the music, for awkward silences
    for b, tb in zip(story['beats'], tl['beats']):
        if b.get('quiet'): gain[int(tb['start'] * SR):int(tb['end'] * SR)] = 0
    if story['beats'][-1].get('quiet') and story.get('tail', 0) >= .8:   # never end on dead silence: the music comes back after the last word and rings out
        n = int((story['tail'] - .25) * SR); gain[-n:] = np.linspace(1, 0, n) ** .7
    k = int(.06 * SR); m = m * np.convolve(gain, np.ones(k) / k, 'same')
    sf.write(os.path.join(out_dir, 'music.wav'), m.astype(np.float32), SR)

    out = np.zeros(int((dur + 2) * SR))

    HIGH = ('whistle', 'pop', 'ding', 'sparkle', 'cash', 'chime', 'fail'); vp = os.path.join(out_dir, 'voice.wav'); V, VR = sf.read(vp, dtype='float32') if os.path.exists(vp) else (None, 1)

    def spoken_end(w):   # word times run on into the pause after them; the recording says where the sound stops
        if V is None: return w['e']
        x = np.abs(V[int(w['s'] * VR):int(w['e'] * VR)]); n = VR // 100; e = np.array([x[k:k + n].max() for k in range(0, max(1, len(x) - n), n)]); loud = np.nonzero(e > e.max() * 0.08)[0]
        return w['s'] + (loud[-1] + 1) / 100 if len(loud) else w['e']

    def put(name, at, g=1.0, until=None):
        s = SFX[name]()
        if until is not None and 0 < until - at < len(s) / SR:   # the next word is starting: step back, fast
            j = int((until - at) * SR); k = np.arange(len(s) - j) / SR; s = s.copy(); s[j:] *= 0.2 + 0.8 * np.exp(-k / 0.03)
        i = max(0, int(at * SR)); k = min(len(s), len(out) - i)
        out[i:i + k] += s[:k] * g

    prev_set, prev_money = None, None
    for b, tb in zip(story['beats'], tl['beats']):
        st, en = tb['start'], tb['end']; d = en - st
        if b.get('set') != prev_set and prev_set is not None:
            put('whoosh', st - 0.2, 0.7)
        prev_set = b.get('set')
        if 'money' in b and b['money'] != prev_money:
            if prev_money is not None:
                at = st + b.get('moneyAt', 0.15) * d
                snd = b.get('moneySfx') or ('cash' if b['money'] > prev_money else 'fail')
                if snd != 'none':
                    put(snd, at, 0.8)
            prev_money = b['money']
        for p in b.get('popups', []):
            p = p if isinstance(p, dict) else {}
            put('pop', st + p.get('at', 0.2) * d, 0.7)
        for p in b.get('props', []):
            if isinstance(p, dict) and p.get('anim') in ('pop', 'drop'):
                put('pop' if p['anim'] == 'pop' else 'boom', st + p.get('delay', 0) * d + (0.3 if p['anim'] == 'drop' else 0), 0.6)
        fx = set(b.get('fx', []))
        if fx & {'flash', 'shake', 'redflash'}:
            put('boom', st, 0.9)
        if fx & {'confetti', 'coins', 'cash'}:
            put('sparkle', st, 0.8)
        if b.get('label'):
            put('ding', st, 0.6)
        for s in b.get('sfx', []):
            s, _, v = s.partition('*'); v = float(v or 1); name, _, frac = s.partition('@')   # "cash@=tickets*0.5": half as loud
            if frac.startswith('='):   # "boom@=globe+0.1": on a spoken word, plus seconds
                word, _, off = frac[1:].partition('+'); hit = [w for w in tl['words'] if st - 0.01 <= w['s'] < en and ''.join(c for c in w['w'].lower() if c.isalpha()) == word]
                assert hit, f'sfx word "{word}" not in beat'; at = hit[0]['s'] + float(off or 0)
                if name in HIGH:   # high sounds cover speech, so they wait until the word being said has really ended, then step back when the next one starts
                    for w in tl['words']:
                        if w['s'] - 0.05 <= at < w['e']: at = max(at, spoken_end(w))
                    nxt = [w['s'] for w in tl['words'] if w['s'] - 0.05 > at]; put(name, at, v, until=max(at + 0.02, nxt[0] - 0.05) if nxt else None); continue
                put(name, at, v); continue
            put(name, st + (float(frac) if frac else 0.0) * d, v)
        if 'rain' in fx or (story.get('style') not in ('cartoon', 'lowpoly') and b.get('set') == 'street' and b.get('rain', True) is not False):
            n0, n1 = int(st * SR), int(en * SR)
            rain = bp(rng.standard_normal(n1 - n0), 1500, 8000) * 0.06
            rain *= np.minimum(1, np.minimum(np.arange(n1 - n0), np.arange(n1 - n0)[::-1]) / (0.2 * SR))
            out[n0:n1] += rain
    out = out[:int(dur * SR)]
    out = np.tanh(out * 1.1) * 0.9
    sf.write(os.path.join(out_dir, 'sfx.wav'), out.astype(np.float32), SR)
    print('music + sfx written')


if __name__ == '__main__':
    main(sys.argv[1], sys.argv[2])
