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


def main(story_path, out_dir):
    from kokoro_onnx import Kokoro
    os.makedirs(out_dir, exist_ok=True)
    story = json.load(open(story_path))
    k = Kokoro(os.path.join(MODELS, 'kokoro-v1.0.onnx'), os.path.join(MODELS, 'voices-v1.0.bin'))
    narrator = story.get('voice', 'am_puck')
    speed = story.get('speed', 1.12)
    cast = story.get('cast', {})
    lead_in = 0.35
    chunks = [np.zeros(int(lead_in * SR), dtype=np.float32)]
    t = lead_in
    beats, words = [], []
    for i, b in enumerate(story['beats']):
        text = b['line'].strip()
        voice = b.get('voice') or (cast.get(b.get('speaker'), {}).get('voice') if b.get('speaker') else None) or narrator
        audio, sr = k.create(text, voice=voice, speed=b.get('speed', speed), lang='en-us')
        assert sr == SR
        audio = trim(audio.astype(np.float32))
        dur = len(audio) / SR
        pause = b.get('pause', 0.14)
        start = t
        words += word_times(text, start, dur)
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
    sf.write(os.path.join(out_dir, 'voice.wav'), full, SR)
    json.dump({'duration': round(len(full) / SR, 3), 'beats': beats, 'words': words},
              open(os.path.join(out_dir, 'timeline.json'), 'w'), indent=1)
    print(f'total {len(full)/SR:.1f}s')


if __name__ == '__main__':
    main(sys.argv[1], sys.argv[2])
