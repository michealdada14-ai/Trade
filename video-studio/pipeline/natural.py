"""Natural narration: whole passages in single takes with the voice's own melody (nothing forced). Used when a story has "narration": "natural".

Voice: Supertonic stock voice. Several takes per passage; speech recognition throws out any take with a wrong word, then supplies word times.
With "engine": "chat" the passages are spoken by Chatterbox Turbo instead (record), and every punctuation mark is given its rest (settle).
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
    def __init__(self, models, threads=4):
        import sherpa_onnx as s
        d, z = os.path.join(models, 'supertonic', ''), os.path.join(models, 'aligner', ''); self.s = s
        m = s.OfflineTtsModelConfig(num_threads=threads); m.supertonic = s.OfflineTtsSupertonicModelConfig(**{k: d + f for k, f in dict(duration_predictor='duration_predictor.int8.onnx', text_encoder='text_encoder.int8.onnx', vector_estimator='vector_estimator.int8.onnx', vocoder='vocoder.int8.onnx', tts_json='tts.json', unicode_indexer='unicode_indexer.bin', voice_style='voice.bin').items()})
        self.tts = s.OfflineTts(s.OfflineTtsConfig(model=m))
        k = os.path.join(models, 'parakeet', ''); self.good = os.path.exists(k + 'encoder.int8.weights') and os.path.exists(k + 'tokens.txt'); self.lag = PLAG if self.good else LAG   # Parakeet hears fast speech and swearing word for word
        self.asr = s.OfflineRecognizer.from_transducer(encoder=k + 'encoder.int8.onnx', decoder=k + 'decoder.int8.onnx', joiner=k + 'joiner.int8.onnx', tokens=k + 'tokens.txt', model_type='nemo_transducer', num_threads=threads) if self.good else s.OfflineRecognizer.from_transducer(encoder=z + 'encoder.onnx', decoder=z + 'decoder.onnx', joiner=z + 'joiner.onnx', tokens=z + 'tokens.txt', num_threads=threads, decoding_method='greedy_search')


    def say(self, text, sid, speed):
        g = self.s.GenerationConfig(); g.sid = sid; g.speed = speed; g.num_steps = 12; g.extra = {'lang': 'en'}
        r = self.tts.generate(text, g); return rs(np.array(r.samples, np.float32), r.sample_rate, SR)

    def hear(self, a):
        """[(word, start)] from recognition"""
        st = self.asr.create_stream(); st.accept_waveform(16000, np.concatenate([np.zeros(4800, np.float32), rs(a, SR, 16000), np.zeros(8000, np.float32)])); self.asr.decode_stream(st); out = []
        for tk, t in zip(st.result.tokens, st.result.timestamps):
            if tk[0] in ' ▁' or not out: out.append([tk.strip(' ▁').lower(), t - 0.3])
            else: out[-1][0] += tk.lower()
        full = []   # "40,000" is heard as "forty", "thousand", spread over the time it takes to say
        for i, (w, t) in enumerate(out):
            q = re.sub(r'^[^0-9a-z]+|[^0-9a-z]+$', '', w); ws = number(int(q.replace(',', ''))) if re.fullmatch(r'\d{1,3}(,\d{3})+|\d{1,6}', q) and re.sub(r'\D', '', q) not in NUM and len(q.replace(',', '')) < 7 else [NUM.get(re.sub(r'[^0-9]', '', w), w)]
            t1 = out[i + 1][1] if i + 1 < len(out) else t + 0.3 * len(ws); full += [[x, t + (min(t1, t + 0.45 * len(ws)) - t) * k / len(ws)] for k, x in enumerate(ws)]
        return [o for o in full if norm(o[0])]

    def align(self, a, words):
        """start/end per word: matched words anchor, the rest are spread between anchors by length"""
        h = self.hear(a); want = [norm(w) for w in words]; sm = difflib.SequenceMatcher(None, want, [x[0] for x in h], autojunk=False); st = [None] * len(words)
        for b in sm.get_matching_blocks():
            for q in range(b.size): st[b.a + q] = max(0, h[b.b + q][1] + self.lag)
        if self.good:   # a word heard a little differently ("you've" as "you") is not a slip
            for op, i1, i2, j1, j2 in sm.get_opcodes():
                if op == 'replace' and i2 - i1 == j2 - j1:
                    for q in range(i2 - i1):
                        if difflib.SequenceMatcher(None, want[i1 + q], norm(h[j1 + q][0])).ratio() >= 0.65: st[i1 + q] = max(0, h[j1 + q][1] + self.lag)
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
            if re.search(r'[.!?,]["\')]*$', words[i - 1]):
                lo, hi = int(max(st[i - 1] + 0.08, st[i] - 0.3) * SR), int(min(st[i + 1] - 0.09, st[i] + 0.03) * SR); r = np.where(qt[lo:hi])[0]
                if len(r): st[i] = (lo + r[-1]) / SR
        st = np.maximum.accumulate(np.array(st, float)); return [(st[i], max(st[i] + 0.05, st[i + 1])) for i in range(len(words))], miss


SWEAR = {'fuck': 'F*CK', 'fucking': 'F*CKING', 'shit': 'SH*T', 'bullshit': 'BULLSH*T', 'asshole': 'A**HOLE'}   # said out loud, softened only in the caption


def caption(w):
    w = w.replace('"', ''); k = norm(w); return re.sub(re.escape(k), SWEAR[k], w, flags=re.I) if k in SWEAR else w.replace('{', '').replace('}', '')


SPLIT = {'dumbass', 'fucking', 'bullshit', 'asshole', "o'clock"}   # heard as two words
LAG = 0.02   # measured against audio with known word times
PLAG = -0.02   # it reports words 0.04 s later than the first recogniser (446 words compared)
NUM = {'0': 'zero', '1': 'one', '2': 'two', '3': 'three', '4': 'four', '5': 'five', '6': 'six', '7': 'seven', '8': 'eight', '9': 'nine', '10': 'ten', '11': 'eleven', '12': 'twelve', '20': 'twenty', '30': 'thirty', '40': 'forty', '50': 'fifty', '100': 'hundred'}


def number(n):
    """[word, ...] for a whole number under a million, as it is said"""
    if n >= 1000: return number(n // 1000) + ['thousand'] + (number(n % 1000) if n % 1000 else [])
    if n >= 100: return number(n // 100) + ['hundred'] + (number(n % 100) if n % 100 else [])
    if n >= 20: return [['twenty', 'thirty', 'forty', 'fifty', 'sixty', 'seventy', 'eighty', 'ninety'][n // 10 - 2]] + (number(n % 10) if n % 10 else [])
    return ['zero one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen sixteen seventeen eighteen nineteen'.split()[n]]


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


def trim(a):
    e = np.sqrt(np.convolve(a ** 2, np.ones(480) / 480, 'same')); on = np.where(e > np.percentile(e, 95) * 0.04)[0]; return a[max(0, on[0] - 960):on[-1] + 2400].copy()


def tone(a, n):
    """n samples of the take's own quietest background, so a pause is a room and not a hole in the sound"""
    k = 1200; e = np.convolve(a ** 2, np.ones(k), 'valid')[::120]; i = int(e.argmin()) * 120; q = a[i:i + k]; q = np.concatenate([q, q[::-1]]); return np.tile(q, n // len(q) + 1)[:n].astype(np.float32)


MARK = {'.': (0.34, 0.48), '!': (0.32, 0.46), '?': (0.38, 0.54), ',': (0.13, 0.2), ':': (0.22, 0.3), ';': (0.22, 0.3), '-': (0.16, 0.26)}   # least rest after each mark, seconds
mark = lambda w: (re.sub(r"[\"')]+$", '', w) or ' ')[-1]


def settle(a, words, tm):
    """Every punctuation mark is honoured. The speaker's own pause stays when it is long enough; a mark that was run over gets the rest it is owed."""
    e = np.sqrt(np.convolve(a ** 2, np.ones(480) / 480, 'same')); q = e < np.percentile(e, 95) * 0.06; r = np.random.default_rng(len(a)); out, new, prev, shift = [], [], 0, 0.0
    for i, w in enumerate(words):
        new.append((tm[i][0] + shift, tm[i][1] + shift))
        if i == len(words) - 1 or mark(w) not in MARK: continue
        lo, hi = int(max(tm[i][0] + 0.08, tm[i + 1][0] - 0.8) * SR), int((tm[i + 1][0] + 0.06) * SR); best = (0, lo + int(np.argmin(e[lo:hi]))); c = 0
        for k in range(lo, hi):
            c = c + 1 if q[k] else 0
            if c > best[0]: best = (c, k - c // 2)
        add = int(max(0, r.uniform(*MARK[mark(w)]) * SR - best[0]))
        if add > 480:
            x = a[prev:best[1]].copy(); f = min(96, len(x)); x[-f:] *= np.linspace(1, 0.05, f); out += [x, tone(a, add)]; prev = best[1]; shift += add / SR
    return np.concatenate(out + [a[prev:]]), new


def extra(want, heard):
    """how many words were said that are not in the script: conversational engines sometimes repeat or add a phrase"""
    want = [norm(w) for w in want]; heard = [norm(h[0]) for h in heard]; sm = difflib.SequenceMatcher(None, want, heard, autojunk=False)
    ops = [(i1, i2, j1, j2) for op, i1, i2, j1, j2 in sm.get_opcodes() if op != 'equal' and not (i1 == i2 == j1 == 0 and j2 == 1)]   # a lone word before the start is the recogniser's
    same = lambda i1, i2, j1, j2: i2 > i1 and difflib.SequenceMatcher(None, ''.join(want[i1:i2]), ''.join(heard[j1:j2]), autojunk=False).ratio() >= 0.75   # one word written as two: "to day", "could have"
    return sum(max(0, (j2 - j1) - (i2 - i1) - sum(want[q] in SPLIT for q in range(i1, i2))) for i1, i2, j1, j2 in ops if not same(i1, i2, j1, j2))


PACE = 1.08   # the engine is a touch slow for shorts; pitch is untouched

GOOD = -1.0   # a first take with every word right, at the chosen pace and with a lively melody needs no second one


def tempo(a, sr, by):
    import subprocess
    r = subprocess.run(['ffmpeg', '-v', 'error', '-f', 'f32le', '-ar', str(sr), '-ac', '1', '-i', '-', '-af', f'atempo={by}', '-f', 'f32le', '-'], input=a.tobytes(), capture_output=True, check=True); return np.frombuffer(r.stdout, np.float32).copy()


def brisk(a, sr, words, target=4.3, gap=0.11):
    """The pace the user chose: gaps cut to a quick breath, then a little faster with the pitch and tone of the voice unchanged."""
    import subprocess
    h = sr // 100; e = np.array([np.sqrt((a[i:i + h] ** 2).mean()) for i in range(0, len(a) - h, h)]); q = e < np.percentile(e, 95) * 0.05; keep = np.ones(len(a), bool); i, B = 0, round(gap * 100)
    while i < len(q):
        j = i
        while j < len(q) and q[j]: j += 1
        if j - i > B: keep[(i + B // 2) * h:(j - (B - B // 2)) * h] = False
        i = max(j, i + 1)
    b = a[keep].copy(); pos = np.cumsum(keep); f = sr // 200
    for c in np.where(np.diff(keep.astype(int)) == -1)[0]:
        p = pos[c]; b[max(0, p - f):p] *= np.linspace(1, 0, min(f, p)); b[p:p + f] *= np.linspace(0, 1, len(b[p:p + f]))
    by = max(1, min(1.35, target / (words / (len(b) / sr))))
    r = subprocess.run(['ffmpeg', '-v', 'error', '-f', 'f32le', '-ar', str(sr), '-ac', '1', '-i', '-', '-af', f'rubberband=tempo={by}:formant=preserved', '-f', 'f32le', '-'], input=b.astype(np.float32).tobytes(), capture_output=True, check=True); return np.frombuffer(r.stdout, np.float32).copy()


def record(models, build, passages, takes, seed0, engine='chat', calm=()):
    """several takes of every passage from the voice engine, best one each: {first beat: (score, audio, word times, misheard, melody, extra words)}"""
    import hashlib, json, subprocess, soundfile as sf
    qwen = engine == 'qwen'; py = os.path.join(models, 'qwenenv' if qwen else 'cbenv', 'bin', 'python')
    if not os.path.exists(os.path.join(models, 'qwen/CustomVoice/ready' if qwen else 'chatterbox/ready')): raise SystemExit('voice engine missing: run ./setup.sh (needs huggingface.co allowed)')
    d = os.path.join(build, 'takes'); os.makedirs(d, exist_ok=True); name = lambda ws, k: f'{d}/{hashlib.md5(" ".join(ws).encode()).hexdigest()[:10]}_{k + seed0}.wav'   # unchanged lines keep their takes
    here = os.path.dirname(os.path.abspath(__file__)); st, best, never, bad, done = Studio(models), {}, {}, passages, 0
    base = min(takes, 2)
    while bad and done < max(takes, 6):   # one take of everything, a second where the first was not GOOD, then two more at a time of any passage that did not come out word for word
        ks = range(done, done + (1 if done < base else 2)); done = ks[-1] + 1
        jobs = [[' '.join(ws), 1000 + k + seed0, name(ws, k)] for k in ks for g, ws in bad if not os.path.exists(name(ws, k))]
        jobs.sort(key=lambda j: -len(j[0])); jobs = [x for i in range(0, len(jobs), 2) for x in (jobs[i:i + 2] if i % 4 == 0 else jobs[i:i + 2][::-1])]   # both processes get the same amount to say; seeds are fixed, so the order changes nothing you hear
        json.dump(jobs, open(d + '/jobs.json', 'w'))
        ps = [] if not jobs else [subprocess.Popen([py, '-W', 'ignore', here + ('/qwen_say.py' if qwen else '/chatterbox_say.py'), d + '/jobs.json', str(k), '2'], stdout=subprocess.DEVNULL, stderr=open(f'{d}/err{k}.txt', 'w')) for k in range(2)]
        if any([p.wait() for p in ps]): raise SystemExit('voice engine failed: ' + open(d + '/err0.txt').read()[-800:] + open(d + '/err1.txt').read()[-800:])
        for g, ws in bad:
            for k in ks:
                a, sr = sf.read(name(ws, k), dtype='float32'); a = (brisk(a, sr, len(ws), 3.2, 0.34) if g in calm else brisk(a, sr, len(ws))) if qwen else tempo(a, sr, PACE); a = trim(rs(a, sr, SR) if sr != SR else a); tm, miss = st.align(a, ws); a, tm = lead(a, tm); m = melody(a); x = extra(ws, st.hear(a)); slow = max(0, (3.2 if g in calm else 4.3) - len(ws) / (len(a) / SR)) if qwen else 0; r = (-len(miss) * 3 - x * 4 - max(0, 4.5 - m) - slow * 4, a, tm, miss, m, x)   # a take that drags loses to one at the chosen pace
                if g not in best or r[0] > best[g][0]: best[g] = r
                never[g] = set(miss) & never.get(g, set(miss))
        bad = [(g, ws) for g, ws in bad if (done < base and best[g][0] < GOOD) or best[g][5] or (best[g][3] and not (done >= 4 and set(best[g][3]) <= never[g]))]   # a word missed in every take is one the recogniser does not know, so more takes will not help
    return best


def lead(a, tm):
    """the engine sometimes breathes or mumbles for a second or two before the first word: cut to the quietest spot just before it"""
    if not tm or tm[0][0] < 0.3: return a, tm
    e = np.convolve(a ** 2, np.ones(480), 'same'); lo, hi = int((tm[0][0] - 0.25) * SR), int((tm[0][0] + 0.02) * SR); c = lo + int(e[lo:hi].argmin())
    return a[c:], [(max(0, u - c / SR), v - c / SR) for u, v in tm]


def melody(a):
    x = rs(a, SR, 16000); v = []
    for i in range(0, len(x) - 640, 320):
        s = x[i:i + 640] * np.hanning(640)
        if (s ** 2).mean() < 2e-4: continue
        r = np.fft.irfft(np.abs(np.fft.rfft(s, 2048)) ** 2); k = 50 + r[50:228].argmax()
        if r[k] > 0.5 * r[0]: v.append(16000 / k)
    return float(np.std(12 * np.log2(np.array(v) / np.median(v)))) if len(v) > 10 else 0


def narrate(story, models, build='build'):
    st = Studio(models); qwen = story.get('engine') == 'qwen'; chat = qwen or story.get('engine') == 'chat'; sid, speed = story.get('sid', 5), story.get('speed', 1.35); groups, cur = [], []
    for i, b in enumerate(story['beats']):
        cur.append(i)
        if b.get('pause', 0) >= 0.3 or sum(len(story['beats'][j]['line']) for j in cur) >  (330 if qwen else 170 if chat else 185): groups.append(cur); cur = []
    if cur: groups.append(cur)
    text_of = lambda g: [w for i in g for w in story['beats'][i]['line'].split()]
    if chat:
        ready = record(models, build, [(g[0], text_of(g)) for g in groups], story.get('takes', 3), story.get('take_seed', 0), story['engine'], {g[0] for g in groups if story.get('pace') == 'easy' or all(story['beats'][i].get('quiet') or story['beats'][i].get('calm') for i in g)})   # quiet passages (a countdown, a whisper, the reveal) keep room to breathe
        bad = [text_of(g) for g in groups if ready[g[0]][5] > 1]
        if bad: raise SystemExit(f'narrator keeps repeating or adding words, reword these lines: {[" ".join(b) for b in bad]}')
    report = []; t = 0.1; out = [np.zeros(int(t * SR), np.float32)]; B, W = [None] * len(story['beats']), []
    for g in groups:
        ws = [w for i in g for w in story['beats'][i]['line'].split()]; text = ' '.join(re.sub(r'\{[^}]+\}', 'freaking', w) for w in ws); say = text.split(); best = None
        for take in range(0 if chat else story.get('takes', 6)):
            a = tighten(st.say(text, sid, speed * story['beats'][g[0]].get('rate', 1))); tm, miss = st.align(a, say); m = melody(a); score = -len(miss) * 3 - abs(m - 3.8)
            if best is None or score > best[0]: best = (score, a, tm, miss, m)
        if chat: best = ready[g[0]]; say = text.split()
        _, a, tm, miss, m = best[:5]; report.append({'text': text, 'seconds': round(len(a) / SR, 2), 'misheard': miss, 'extra': best[5] if chat else 0, 'melody': round(m, 1)}); print(f'{len(a)/SR:5.1f}s melody {m:.1f} extra {best[5] if chat else "-"} misheard {miss}  {text[:50]}'); a = a / np.sqrt((a ** 2).mean()) * 0.12; a, tm = (a, tm) if qwen else settle(a, say, tm) if chat else breathe(a, ws, tm, story.get('rest', 1)); quiet = (lambda n: tone(a, n)) if chat else (lambda n: np.zeros(n, np.float32)); gap = 0.08 if qwen else 0.3 if chat else 0.4
        q = 0; s0 = 0.0
        for x, i in enumerate(g):
            n = len(story['beats'][i]['line'].split()); pause = story['beats'][i].get('pause', 0.0) + (gap if x == len(g) - 1 and i < len(story['beats']) - 1 else 0); s1 = tm[q + n][0] if x < len(g) - 1 else len(a) / SR
            if x < len(g) - 1:   # cut in the quietest spot next to the boundary
                lo = int(max(tm[q + n - 1][0] + 0.06, s1 - 0.12) * SR); hi = int((s1 + 0.02) * SR); e = np.convolve(a[lo:hi] ** 2, np.ones(240), 'same'); s1 = (lo + int(e.argmin())) / SR
            seg = a[int(s0 * SR):int(s1 * SR)].copy()
            for j in range(n):
                w = ws[q + j]; u, v = tm[q + j][0] - s0, min(tm[q + j][1], s1) - s0; u = max(0, u)
                if '{' in w:
                    c0, c1 = max(0, int((u - 0.03) * SR)), min(len(seg), int((v - 0.005) * SR)); k = np.arange(c1 - c0); seg[c0:c1] = 0.16 * np.sin(2 * np.pi * 1000 * k / SR) * np.minimum(1, np.minimum(k, k[::-1]) / 144)
                W.append({'w': caption(w), 's': round(t + u, 3), 'e': round(t + v, 3)})
            out += [seg, quiet(int(pause * SR))]; d = (len(seg) + int(pause * SR)) / SR; B[i] = {'start': round(t if i else 0.0, 3), 'end': round(t + d, 3), 'voice': 'natural'}; t += d; q += n; s0 = s1
    import json; json.dump({'lines': [b['line'] for b in story['beats']], 'passages': report}, open(os.path.join(build, 'voice.json'), 'w'), indent=1, ensure_ascii=False)   # read by the studio's voice check
    return np.concatenate(out), W, B
