"""Performed narration: whole passages in one breath, with directed pitch and pace. Used by voice.py when a story has "perform": true.

Kokoro plans its own durations and pitch curve inside the ONNX graph. We expose both, so a first pass gives exact word times and
the natural melody, and a second pass speaks a re-directed melody. Beat fields:
  "mood": name in MOODS      "act": {"some words": "mood or [semitones, gain, speed]"}   "pause": seconds after the line
A {F***ING} token is spoken as "freaking" so the sentence flows, then replaced by a bleep of exactly that length.
"""
import os, re
import numpy as np
SR = 24000; HOP = 600   # 40 duration frames per second; the pitch curve has 2 values per frame
#            semitones, melody gain, speed
MOODS = {'tell': (0, 1.45, 1.0), 'up': (2.0, 1.6, 1.06), 'rush': (2.6, 1.45, 1.2), 'panic': (4.2, 1.7, 1.16), 'dead': (-2.6, 0.75, 0.9), 'low': (-3.2, 1.0, 0.86),
         'shout': (5.0, 1.55, 0.94), 'prissy': (5.2, 1.8, 0.92), 'pa': (-1.5, 0.45, 0.88), 'hush': (-1.6, 1.0, 0.86), 'punch': (1.8, 1.7, 0.74), 'grand': (1.0, 1.8, 0.92)}


def patched(models):
    """Two graphs from the stock model: one that reports durations + pitch, one that accepts a pitch curve."""
    a, b, src = (os.path.join(models, n) for n in ('kokoro_probe.onnx', 'kokoro_drive.onnx', 'kokoro-v1.0.onnx'))
    if not (os.path.exists(a) and os.path.exists(b)):
        import onnx
        from onnx import helper as h, TensorProto as T
        f0 = '/encoder/Squeeze_output_0'
        for path in (a, b):
            m = onnx.load(src); g = m.graph
            for i in g.input:
                if i.name == 'speed': i.type.tensor_type.shape.dim[0].dim_param = 'speeds'
            if path == a: g.output.extend([h.make_tensor_value_info('/encoder/Clip_output_0', T.FLOAT, None), h.make_tensor_value_info(f0, T.FLOAT, None)])
            else:
                g.input.append(h.make_tensor_value_info('f0_in', T.FLOAT, ['pitch']))
                for n in g.node:
                    for j, x in enumerate(n.input):
                        if x == f0: n.input[j] = 'f0_in'
            onnx.save(m, path)
    return a, b


def smooth(x, sd):
    r = int(sd * 3); k = np.exp(-0.5 * (np.arange(-r, r + 1) / sd) ** 2); k /= k.sum()
    return np.convolve(np.pad(x, r, mode='edge'), k, 'valid')


class Voice:
    def __init__(self, models, voice, resolve):
        import onnxruntime as ort
        from kokoro_onnx import Kokoro
        self.k = Kokoro(os.path.join(models, 'kokoro-v1.0.onnx'), os.path.join(models, 'voices-v1.0.bin'))
        v = resolve(self.k, voice); self.style = self.k.get_voice_style(v) if isinstance(v, str) else v
        a, b = patched(models); self.probe, self.drive = ort.InferenceSession(a), ort.InferenceSession(b)

    def phon(self, words):
        """Phonemes per word, keeping natural weak forms where the phonemizer agrees on word count."""
        t = self.k.tokenizer; full = t.phonemize(' '.join(words), 'en-us').split(' ')
        return full if len(full) == len(words) else [t.phonemize(w, 'en-us') for w in words]

    def passage(self, items, base):
        """items: [(word, (st, gain, speed)), ...] -> audio, [(start, end)] per word"""
        tok, owner = [], []
        sent, i0 = [], 0
        for i, (w, _) in enumerate(items):
            sent.append(w)
            if re.search(r'[.!?]$', w) or i == len(items) - 1:
                for j, p in enumerate(self.phon(sent)):
                    ids = self.k.tokenizer.tokenize(p); tok += ids + self.k.tokenizer.tokenize(' '); owner += [i0 + j] * len(ids) + [-1]
                sent, i0 = [], i + 1
        tok, owner = tok[:-1], owner[:-1]; n = len(tok); assert n <= 508, f'passage too long: {n} tokens'
        sp = np.ones(n + 2, np.float32) * base; last = 0
        for q, o in enumerate(owner):
            last = o if o >= 0 else last; sp[q + 1] = base * items[last][1][2]
        marks = {i for c in '.,!?;:' for i in self.k.tokenizer.tokenize(c)}   # breathe less at punctuation than a careful reader would
        for q, x in enumerate(tok):
            if x in marks: sp[q + 1] *= 2.6; sp[q + 2] *= 1.8
        sty = np.asarray(self.style)[min(n, 509)].reshape(1, 256).astype(np.float32)
        feed = {'tokens': np.array([[0, *tok, 0]], np.int64), 'style': sty, 'speed': smooth(sp, 0.5).astype(np.float32)}
        _, dur, f0 = self.probe.run(None, feed); dur, f0 = dur.reshape(-1), f0.reshape(-1); edge = np.concatenate([[0], np.cumsum(dur)])
        st, gain = np.zeros(len(f0)), np.ones(len(f0)); last = 0
        for q in range(n + 2):
            o = owner[q - 1] if 0 < q <= n else -1; last = o if o >= 0 else last; a, b = int(edge[q] * 2), int(edge[q + 1] * 2); st[a:b], gain[a:b] = items[last][1][:2]
        st, gain = smooth(st, 5), smooth(gain, 5); v = f0 > 20; med = np.median(f0[v]); new = f0.copy()
        semi = 12 * np.log2(np.maximum(f0, 21) / med); new[v] = np.clip(med * 2 ** ((semi * gain + st)[v] / 12), 68, 330)
        audio = self.drive.run(None, {**feed, 'f0_in': new.astype(np.float32)})[0].reshape(-1)
        ow = np.array([-1] + owner + [-1]); t = edge * (len(audio) / edge[-1]) / SR; t = np.maximum(0, t - 0.06)   # measured: the sound leads its duration frames by 60 ms
        # squeeze dead air to a natural breath; intended silences are added later from the beat's "pause"
        h = 120; e = np.sqrt(np.convolve(audio ** 2, np.ones(480) / 480, 'same')[::h]); quiet = e < np.percentile(e, 95) * 0.035; keep = np.ones(len(audio), bool); i = 0
        while i < len(quiet):
            j = i
            while j < len(quiet) and quiet[j]: j += 1
            if (j - i) * h > 0.15 * SR and i > 0 and j < len(quiet): keep[int(i * h + 0.075 * SR):int(j * h - 0.075 * SR)] = False
            i = j + 1
        pos = np.cumsum(keep); t = np.array([pos[min(len(pos) - 1, int(x * SR))] for x in t]) / SR; cutat = np.where(np.diff(keep.astype(int)) == -1)[0]; joined = audio[keep]
        for c in cutat: p0 = pos[c]; f = 72; joined[max(0, p0 - f):p0] *= np.linspace(1, 0, min(f, p0)); joined[p0:p0 + f] *= np.linspace(0, 1, len(joined[p0:p0 + f]))
        audio = joined
        return audio, [(t[np.where(ow == i)[0][0]], t[np.where(ow == i)[0][-1] + 1]) for i in range(len(items))]


def bleep(n):
    t = np.arange(n) / SR; e = np.minimum(1, np.minimum(np.arange(n), np.arange(n)[::-1]) / (0.006 * SR)); return 0.13 * np.sin(2 * np.pi * 1000 * t) * e


def perform(story, models, resolve):
    vo = Voice(models, story.get('voice', 'am_fenrir*0.6+am_puck*0.4'), resolve); base = story.get('speed', 1.2)
    beats = []
    for b in story['beats']:
        ws = b['line'].split(); m = MOODS[b.get('mood', 'tell')]; ms = [m] * len(ws); plain = [re.sub(r'[^a-z\']', '', w.lower()) for w in ws]
        for phrase, a in b.get('act', {}).items():
            p = [re.sub(r'[^a-z\']', '', w.lower()) for w in phrase.split()]; hit = [i for i in range(len(ws)) if plain[i:i + len(p)] == p]; assert hit, f'act "{phrase}" not in line: {b["line"]}'
            for j in range(len(p)): ms[hit[0] + j] = MOODS[a] if isinstance(a, str) else tuple(a)
        beats.append((ws, ms))
    # a passage runs until a beat that asks for a real silence, so the melody carries across lines
    groups, cur = [], []
    for i, b in enumerate(story['beats']):
        cur.append(i)
        if b.get('pause', 0) >= 0.3 or sum(len(' '.join(beats[j][0])) for j in cur) > 330: groups.append(cur); cur = []
    if cur: groups.append(cur)
    lead = 0.12; out = [np.zeros(int(lead * SR))]; t = lead; B, W = [None] * len(beats), []
    for gi, g in enumerate(groups):
        items = [(re.sub(r'\{[^}]+\}', 'freaking', w), m) for i in g for w, m in zip(*beats[i])]
        au, tm = vo.passage(items, base); q = 0
        for x, i in enumerate(g):
            ws = beats[i][0]; a, b = tm[q][0], tm[q + len(ws) - 1][1]
            s0 = max(0, a - 0.05) if x == 0 else cut; nxt = tm[q + len(ws)][0] if x < len(g) - 1 else len(au) / SR
            # find the quietest point between this line and the next: cut there, never inside a word
            lo, hi = int((b - 0.02) * SR), int(min(nxt + 0.01, len(au) / SR) * SR); hi = max(hi, lo + 480); e = np.convolve(au[lo:hi] ** 2, np.ones(240), 'same'); cut = (lo + int(np.argmin(e))) / SR if x < len(g) - 1 else min(len(au) / SR, b + 0.12)
            if x == len(g) - 1:   # stop when the voice stops, the model pads the end
                ev = np.sqrt(np.convolve(au ** 2, np.ones(480) / 480, 'same')); cut = min(len(au) / SR, (np.where(ev > np.percentile(ev, 95) * 0.04)[0][-1]) / SR + 0.05); tm[q + len(ws) - 1] = (tm[q + len(ws) - 1][0], max(tm[q + len(ws) - 1][0] + 0.08, cut - 0.03))
            seg = au[int(s0 * SR):int(cut * SR)].copy(); f = 96; seg[:f] *= np.linspace(0, 1, f); seg[-f:] *= np.linspace(1, 0, f)
            for j, w in enumerate(ws):
                ws_, we_ = tm[q + j][0] - s0, tm[q + j][1] - s0
                if '{' in w:
                    c0, c1 = max(0, int((ws_ - 0.005) * SR)), min(len(seg), int((we_ + 0.005) * SR)); seg[c0:c1] = bleep(c1 - c0)
                W.append({'w': w.replace('{', '').replace('}', ''), 's': round(t + ws_, 3), 'e': round(t + we_, 3)})
            pause = story['beats'][i].get('pause', 0.0); out += [seg, np.zeros(int(pause * SR))]
            B[i] = {'start': round(t if i else 0.0, 3), 'end': round(t + len(seg) / SR + pause, 3), 'voice': 'performed'}; t += (len(seg) + int(pause * SR)) / SR; q += len(ws)
    return np.concatenate(out).astype(np.float32), W, B
