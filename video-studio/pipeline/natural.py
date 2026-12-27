"""Natural narration: whole passages in single takes with the voice's own melody (nothing forced). Used when a story has "narration": "natural".

Voice: Supertonic stock voice. Several takes per passage; speech recognition throws out any take with a wrong word, then supplies word times.
A {F***ING} token is spoken as "freaking" so the sentence flows, then covered by a bleep. Beat field "pause" (0.3+) starts a new passage;
"rate" on the first beat of a passage speeds it up or slows it down. Swear words written plainly are spoken; "cue" is a note, never read aloud.
"""
import difflib, os, re
import numpy as np
SR = 24000
norm = lambda w: re.sub(r"[^a-z']", '', w.lower())


def rs(a, sr, to):
    from scipy.signal import resample_poly
    from math import gcd
    g = gcd(sr, to); return resample_poly(a, to // g, sr // g).astype(np.float32)


class Studio:
    def __init__(self, models):
        import sherpa_onnx as s
        d, z = os.path.join(models, 'supertonic', ''), os.path.join(models, 'aligner', ''); self.s = s
        m = s.OfflineTtsModelConfig(num_threads=4); m.supertonic = s.OfflineTtsSupertonicModelConfig(**{k: d + f for k, f in dict(duration_predictor='duration_predictor.int8.onnx', text_encoder='text_encoder.int8.onnx', vector_estimator='vector_estimator.int8.onnx', vocoder='vocoder.int8.onnx', tts_json='tts.json', unicode_indexer='unicode_indexer.bin', voice_style='voice.bin').items()})
        self.tts = s.OfflineTts(s.OfflineTtsConfig(model=m))
        self.asr = s.OfflineRecognizer.from_transducer(encoder=z + 'encoder.onnx', decoder=z + 'decoder.onnx', joiner=z + 'joiner.onnx', tokens=z + 'tokens.txt', num_threads=4, decoding_method='greedy_search')

    def say(self, text, sid, speed):
        g = self.s.GenerationConfig(); g.sid = sid; g.speed = speed; g.num_steps = 12; g.extra = {'lang': 'en'}
        r = self.tts.generate(text, g); return rs(np.array(r.samples, np.float32), r.sample_rate, SR)

    def hear(self, a):
        """[(word, start)] from recognition"""
        st = self.asr.create_stream(); st.accept_waveform(16000, np.concatenate([np.zeros(4800, np.float32), rs(a, SR, 16000), np.zeros(8000, np.float32)])); self.asr.decode_stream(st); out = []
        for tk, t in zip(st.result.tokens, st.result.timestamps):
            if tk[0] in ' ▁' or not out: out.append([tk.strip(' ▁').lower(), t - 0.3])
            else: out[-1][0] += tk.lower()
        return [o for o in out if o[0]]

    def align(self, a, words):
        """start/end per word: matched words anchor, the rest are spread between anchors by length"""
        h = self.hear(a); want = [norm(w) for w in words]; sm = difflib.SequenceMatcher(None, want, [x[0] for x in h], autojunk=False); st = [None] * len(words)
        for b in sm.get_matching_blocks():
            for q in range(b.size): st[b.a + q] = max(0, h[b.b + q][1] + LAG)
        miss = [want[i] for i in range(len(want)) if st[i] is None and want[i] not in SWEAR]   # the recogniser does not know swear words
        e = np.sqrt(np.convolve(a ** 2, np.ones(480) / 480, 'same')); on = np.where(e > np.percentile(e, 95) * 0.05)[0]; first, last = on[0] / SR, on[-1] / SR
        if st[0] is None: st[0] = first
        st.append(last); i = 0
        while i < len(st):
            if st[i] is None:
                j = next(q for q in range(i, len(st)) if st[q] is not None); L = np.cumsum([len(want[q]) + 1 for q in range(i - 1, j)]); t0, t1 = st[i - 1], st[j]
                for q in range(i, j): st[q] = t0 + (t1 - t0) * L[q - i] / L[-1]
                i = j
            i += 1
        qt = e < np.percentile(e, 95) * 0.05   # a new sentence starts where the sound starts, right after the breath
        for i in range(1, len(words)):
            if re.search(r'[.!?,]$', words[i - 1]):
                lo, hi = int(max(st[i - 1] + 0.08, st[i] - 0.3) * SR), int(min(st[i + 1] - 0.09, st[i] + 0.03) * SR); r = np.where(qt[lo:hi])[0]
                if len(r): st[i] = (lo + r[-1]) / SR
        st = np.maximum.accumulate(np.array(st, float)); return [(st[i], max(st[i] + 0.05, st[i + 1])) for i in range(len(words))], miss


SWEAR = {'fuck': 'F*CK', 'fucking': 'F*CKING', 'shit': 'SH*T', 'bullshit': 'BULLSH*T', 'asshole': 'A**HOLE'}   # said out loud, softened only in the caption


def caption(w):
    k = norm(w); return re.sub(re.escape(k), SWEAR[k], w, flags=re.I) if k in SWEAR else w.replace('{', '').replace('}', '')


LAG = 0.02   # measured against audio with known word times


def tighten(a, breath=0.15):
    """shorten dead air inside a take to a quick breath; returns audio and a time map"""
    h = 120; e = np.sqrt(np.convolve(a ** 2, np.ones(480) / 480, 'same')[::h]); q = e < np.percentile(e, 95) * 0.04; keep = np.ones(len(a), bool); on = np.where(~q)[0]; keep[:max(0, on[0] * h - 480)] = False; keep[on[-1] * h + 1200:] = False; i = on[0]
    while i < on[-1]:
        j = i
        while q[j]: j += 1
        if (j - i) * h > breath * SR: keep[int(i * h + breath * SR * 0.5):int(j * h - breath * SR * 0.5)] = False
        i = j + 1
    pos = np.cumsum(keep); out = a[keep].copy()
    for c in np.where(np.diff(keep.astype(int)) == -1)[0]:
        p = pos[c]; f = 96; out[max(0, p - f):p] *= np.linspace(1, 0, min(f, p)); out[p:p + f] *= np.linspace(0, 1, len(out[p:p + f]))
    return out


REST = {'.': 0.46, '!': 0.46, '?': 0.55, ',': 0.2, ':': 0.3}   # seconds of quiet a relaxed speaker leaves


def breathe(a, words, tm, scale=1):
    """Give every punctuation mark its own rest. A long sentence earns a longer one, a quick list a shorter one, and no two are identical."""
    e = np.sqrt(np.convolve(a ** 2, np.ones(480) / 480, 'same')); q = e < np.percentile(e, 95) * 0.05; r = np.random.default_rng(len(a)); out, shift, prev, since = [], 0.0, 0, 0; new = []
    for i, w in enumerate(words):
        new.append((tm[i][0] + shift, tm[i][1] + shift)); since += 1
        if i == len(words) - 1 or w[-1] not in REST: continue
        lo, hi = int(max(tm[i][0] + 0.08, tm[i + 1][0] - 0.3) * SR), int(min(len(a) / SR, tm[i + 1][0] + 0.08) * SR); run = best = (0, lo + int(np.argmin(e[lo:hi]))); c = 0
        for k in range(lo, hi):   # longest quiet stretch at this boundary
            c = c + 1 if q[k] else 0
            if c > best[0]: best = (c, k - c // 2)
        n, mid = best; rest = REST[w[-1]] * (1 if w[-1] == ',' else 0.86 + 0.028 * min(since, 10)) * r.uniform(0.92, 1.1) * scale; add = max(0, rest - n / SR); since = 0 if w[-1] != ',' else since
        seg = a[prev:mid].copy(); f = min(120, len(seg)); seg[-f:] *= np.linspace(1, 0, f); out += [seg, np.zeros(int(add * SR), np.float32)]; prev = mid; shift += int(add * SR) / SR
    seg = a[prev:].copy(); f = min(120, len(seg)); seg[:f] *= np.linspace(0, 1, f) if prev else 1; return np.concatenate(out + [seg]), new


def melody(a):
    x = rs(a, SR, 16000); v = []
    for i in range(0, len(x) - 640, 320):
        s = x[i:i + 640] * np.hanning(640)
        if (s ** 2).mean() < 2e-4: continue
        r = np.fft.irfft(np.abs(np.fft.rfft(s, 2048)) ** 2); k = 50 + r[50:228].argmax()
        if r[k] > 0.5 * r[0]: v.append(16000 / k)
    return float(np.std(12 * np.log2(np.array(v) / np.median(v)))) if len(v) > 10 else 0


def narrate(story, models):
    st = Studio(models); sid, speed = story.get('sid', 5), story.get('speed', 1.35); groups, cur = [], []
    for i, b in enumerate(story['beats']):
        cur.append(i)
        if b.get('pause', 0) >= 0.3 or sum(len(story['beats'][j]['line']) for j in cur) > 185: groups.append(cur); cur = []
    if cur: groups.append(cur)
    t = 0.1; out = [np.zeros(int(t * SR), np.float32)]; B, W = [None] * len(story['beats']), []
    for g in groups:
        ws = [w for i in g for w in story['beats'][i]['line'].split()]; text = ' '.join(re.sub(r'\{[^}]+\}', 'freaking', w) for w in ws); say = text.split(); best = None
        for take in range(story.get('takes', 6)):
            a = tighten(st.say(text, sid, speed * story['beats'][g[0]].get('rate', 1))); tm, miss = st.align(a, say); m = melody(a); score = -len(miss) * 3 - abs(m - 3.8)
            if best is None or score > best[0]: best = (score, a, tm, miss, m)
        _, a, tm, miss, m = best; print(f'{len(a)/SR:5.1f}s melody {m:.1f} misheard {miss}  {text[:50]}'); a = a / np.sqrt((a ** 2).mean()) * 0.12; a, tm = breathe(a, ws, tm, story.get('rest', 1))
        q = 0; s0 = 0.0
        for x, i in enumerate(g):
            n = len(story['beats'][i]['line'].split()); pause = story['beats'][i].get('pause', 0.0) + (0.4 if x == len(g) - 1 and i < len(story['beats']) - 1 else 0); s1 = tm[q + n][0] if x < len(g) - 1 else len(a) / SR
            if x < len(g) - 1:   # cut in the quietest spot next to the boundary
                lo = int(max(tm[q + n - 1][0] + 0.06, s1 - 0.12) * SR); hi = int((s1 + 0.02) * SR); e = np.convolve(a[lo:hi] ** 2, np.ones(240), 'same'); s1 = (lo + int(e.argmin())) / SR
            seg = a[int(s0 * SR):int(s1 * SR)].copy()
            for j in range(n):
                w = ws[q + j]; u, v = tm[q + j][0] - s0, min(tm[q + j][1], s1) - s0; u = max(0, u)
                if '{' in w:
                    c0, c1 = max(0, int((u - 0.03) * SR)), min(len(seg), int((v - 0.005) * SR)); k = np.arange(c1 - c0); seg[c0:c1] = 0.16 * np.sin(2 * np.pi * 1000 * k / SR) * np.minimum(1, np.minimum(k, k[::-1]) / 144)
                W.append({'w': caption(w), 's': round(t + u, 3), 'e': round(t + v, 3)})
            out += [seg, np.zeros(int(pause * SR), np.float32)]; d = (len(seg) + int(pause * SR)) / SR; B[i] = {'start': round(t if i else 0.0, 3), 'end': round(t + d, 3), 'voice': 'natural'}; t += d; q += n; s0 = s1
    return np.concatenate(out), W, B
