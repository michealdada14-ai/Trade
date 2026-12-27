"""Generate narration audio + word-level timeline from a story JSON.

Usage: python3 pipeline/voice.py stories/x.json build/x/
Writes voice.wav and timeline.json into the build dir.
"""
import json, re, sys, os
import numpy as np
import soundfile as sf

HERE = os.path.dirname(os.path.abspath(__file__))
MODELS = os.path.join(HERE, '..', 'models')
SR = 24000


def trim(a, thr=0.012):
    idx = np.where(np.abs(a) > thr)[0]
    if len(idx) == 0:
        return a
    s = max(0, idx[0] - int(0.02 * SR))
    e = min(len(a), idx[-1] + int(0.06 * SR))
    return a[s:e]


def syllables(w):
    w = w.lower()
    if re.search(r'\d', w):
        return 3
    n = len(re.findall(r'[aeiouy]+', w))
    if w.endswith('e') and n > 1 and not w.endswith('le'):
        n -= 1
    return max(1, n)


def word_times(text, start, dur):
    words = text.split()
    weights = []
    for w in words:
        wt = syllables(w) + 0.6
        if re.search(r'[,;:]$', w):
            wt += 1.2
        elif re.search(r'[.!?]$', w):
            wt += 1.6
        weights.append(wt)
    total = sum(weights)
    out, t = [], start
    for w, wt in zip(words, weights):
        d = dur * wt / total
        # pause weight is after the word, so the visible word ends earlier
        speak = d * (syllables(w) + 0.6) / wt
        out.append({'w': w, 's': round(t, 3), 'e': round(t + speak, 3)})
        t += d
    return out


def bleep(d=0.30):
    t = np.arange(int(d * SR)) / SR
    return (0.11 * np.sin(2 * np.pi * 1000 * t) * np.minimum(1, np.minimum(t, d - t) / 0.008)).astype(np.float32)


def speak(k, text, start, **kw):
    """Audio + word times for a line. A {F***ING} token becomes a bleep with that caption; the word is never spoken."""
    out, words, t = [], [], start
    for part in re.split(r'(\{[^}]+\}[.,!?]?)', text):
        if not part.strip(' .,!?'):
            continue
        if part.startswith('{'):
            a = bleep(); w = [{'w': part.replace('{', '').replace('}', ''), 's': round(t, 3), 'e': round(t + len(a) / SR, 3)}]
        else:
            a, sr = k.create(part.strip(), lang='en-us', **kw)
            assert sr == SR
            a = trim(a.astype(np.float32)); a = a * min(1.6, 0.6 / max(1e-6, np.abs(a).max())); w = word_times(part.strip(), t, len(a) / SR)
        out.append(a); words += w; t += len(a) / SR
    return np.concatenate(out), words


def resolve_voice(k, v):
    """'am_fenrir*0.6+am_puck*0.4' -> blended style vector; plain name -> name."""
    if '+' not in v and '*' not in v:
        return v
    style = None
    for part in v.split('+'):
        name, _, w = part.partition('*')
        vec = k.get_voice_style(name.strip()) * float(w or 1)
        style = vec if style is None else style + vec
    return style


def auto_pace(text, base):
    """Vary delivery: punchy lines slower with a beat after, long lines faster."""
    n = len(text.split())
    speed, pause = base, 0.08
    if n <= 5:
        speed, pause = base - 0.08, 0.32
    elif n <= 9:
        speed, pause = base - 0.03, 0.16
    elif n >= 18:
        speed = base + 0.06
    if text.endswith('!'):
        speed += 0.03
    if text.endswith('?'):
        pause = max(pause, 0.22)
    return speed, pause


def post_chain(pitch=1.03):
    return (f"asetrate={int(24000 * pitch)},aresample=24000,atempo={1 / pitch:.10f},highpass=f=80,"
            "equalizer=f=180:t=q:w=1:g=2,equalizer=f=3500:t=q:w=1.2:g=4,equalizer=f=7500:t=q:w=1:g=1.5,"
            "acompressor=threshold=0.08:ratio=3:attack=5:release=80:makeup=2")


def main(story_path, out_dir):
    from kokoro_onnx import Kokoro
    os.makedirs(out_dir, exist_ok=True)
    story = json.load(open(story_path))
    if story.get('narration') == 'natural':   # whole passages, natural melody, see natural.py
        import subprocess
        from natural import narrate
        full, words, beats = narrate(story, MODELS, out_dir)
        tail = story.get('tail', 1.2); full = np.concatenate([full, np.zeros(int(tail * SR), np.float32)]); beats[-1]['end'] = round(len(full) / SR, 3)
        raw = os.path.join(out_dir, 'voice_raw.wav'); sf.write(raw, full / max(1e-6, np.abs(full).max()) * 0.92, SR)
        subprocess.run(['ffmpeg', '-y', '-v', 'error', '-i', raw, '-af', 'acompressor=threshold=0.08:ratio=2.5:attack=6:release=120,alimiter=limit=0.95' if story.get('engine') == 'qwen' else 'highpass=f=75,equalizer=f=3500:t=q:w=1.2:g=1.5,acompressor=threshold=0.25:ratio=1.6:attack=10:release=150', '-ar', str(SR), os.path.join(out_dir, 'voice.wav')], check=True)
        h = SR // 50; e = np.array([np.sqrt((full[i:i + h] ** 2).mean()) for i in range(0, len(full), h)]); e = np.clip(e / max(1e-6, np.percentile(e, 97)), 0, 1)   # loudness, drives lips and gestures
        json.dump({'duration': round(len(full) / SR, 3), 'beats': beats, 'words': words, 'env': [round(float(x), 2) for x in e]}, open(os.path.join(out_dir, 'timeline.json'), 'w'), indent=1)
        print(f'total {len(full)/SR:.1f}s'); return
    k = Kokoro(os.path.join(MODELS, 'kokoro-v1.0.onnx'), os.path.join(MODELS, 'voices-v1.0.bin'))
    narrator = story.get('voice', 'am_fenrir*0.6+am_puck*0.4')
    speed = story.get('speed', 1.15)
    pace = story.get('pace', 'auto')
    cast = story.get('cast', {})
    lead_in = 0.35
    chunks = [np.zeros(int(lead_in * SR), dtype=np.float32)]
    t = lead_in
    beats, words = [], []
    for i, b in enumerate(story['beats']):
        text = b['line'].strip()
        voice = b.get('voice') or (cast.get(b.get('speaker'), {}).get('voice') if b.get('speaker') else None) or narrator
        sp, pz = auto_pace(text, speed) if pace == 'auto' else (speed, 0.14)
        if pace == 'fast':   # comedy: no air between lines; set "pause" on the punchlines
            sp, pz = speed + (0.06 if len(text.split()) > 12 else 0), 0.05
        if '{' in text:
            audio, ws = speak(k, text, t, voice=resolve_voice(k, voice), speed=b.get('speed', sp))
        else:
            audio, sr = k.create(text, voice=resolve_voice(k, voice), speed=b.get('speed', sp), lang='en-us')
            assert sr == SR
            audio, ws = trim(audio.astype(np.float32)), None
            if pace == 'fast':
                audio = audio * min(1.6, 0.6 / max(1e-6, np.abs(audio).max()))
        dur = len(audio) / SR
        pause = b.get('pause', pz)
        start = t
        words += ws or word_times(text, start, dur)
        chunks.append(audio)
        chunks.append(np.zeros(int(pause * SR), dtype=np.float32))
        t += dur + pause
        beats.append({'start': round(start if i else 0.0, 3), 'end': round(t, 3), 'voice': voice})
        print(f'[{i+1}/{len(story["beats"])}] {dur:5.2f}s  {text[:60]}')
    tail = story.get('tail', 1.2)
    chunks.append(np.zeros(int(tail * SR), dtype=np.float32))
    beats[-1]['end'] = round(t + tail, 3)
    full = np.concatenate(chunks)
    full = full / max(1e-6, np.abs(full).max()) * 0.92
    raw = os.path.join(out_dir, 'voice_raw.wav')
    sf.write(raw, full, SR)
    if story.get('voicePost', True):
        import subprocess
        subprocess.run(['ffmpeg', '-y', '-v', 'error', '-i', raw, '-af', post_chain(story.get('pitch', 1.03)), '-ar', str(SR), os.path.join(out_dir, 'voice.wav')], check=True)
    else:
        os.replace(raw, os.path.join(out_dir, 'voice.wav'))
    json.dump({'duration': round(len(full) / SR, 3), 'beats': beats, 'words': words},
              open(os.path.join(out_dir, 'timeline.json'), 'w'), indent=1)
    print(f'total {len(full)/SR:.1f}s')


if __name__ == '__main__':
    main(sys.argv[1], sys.argv[2])
