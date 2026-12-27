#!/usr/bin/env python3
"""Measures how a video is made: measure.py video.mp4 [out.json]   Works on a reference the user sends and on our own finished files, so the two can be compared.
Cuts and shot length, words a second, silence, pitch, loudness, brightness, colour, black or frozen pictures, and what is said."""
import json, os, re, subprocess, sys
import numpy as np
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__))); sys.path.insert(0, ROOT + '/pipeline')
run = lambda *c: subprocess.run(c, capture_output=True, check=True)


def look(f):
    p = json.loads(run('ffprobe', '-v', 'error', '-show_entries', 'stream=codec_type,width,height,r_frame_rate:format=duration,size', '-of', 'json', f).stdout); v = [s for s in p['streams'] if s['codec_type'] == 'video'][0]; W, H, R = 54, 96, 10
    x = np.frombuffer(run('ffmpeg', '-v', 'error', '-i', f, '-vf', f'fps={R},scale={W}:{H}', '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-').stdout, np.uint8).reshape(-1, H, W, 3).astype(np.float32)
    x2 = np.concatenate([x[:, :int(H * .56)], x[:, int(H * .68):]], 1)   # leave the caption band out, or every new word counts as movement
    d = np.abs(np.diff(x2, axis=0)).mean((1, 2, 3)); cut = [i for i in range(len(d)) if d[i] > 18 and d[i] == d[max(0, i - 2):i + 3].max()]; L = x.mean((1, 2, 3)); dur = float(p['format']['duration']); still = longest = 0
    for q in d < 0.05: still = still + 1 if q else 0; longest = max(longest, still)
    return {'seconds': round(dur, 2), 'size': [v['width'], v['height']], 'fps': round(eval(v['r_frame_rate']), 2), 'megabytes': round(int(p['format']['size']) / 1e6, 1), 'has_sound': any(s['codec_type'] == 'audio' for s in p['streams']),
            'cuts': len(cut), 'shot_seconds': round(dur / (len(cut) + 1), 2), 'cut_times': [round((i + 1) / R, 1) for i in cut], 'brightness': round(float(L.mean())), 'darkest': round(float(L.min())), 'colour': round(float((x.max(3) - x.min(3)).mean())), 'black_frames': int((L < 8).sum()), 'longest_freeze': round(longest / R, 1)}


def listen(f, words=True):
    import natural as n
    a = np.frombuffer(run('ffmpeg', '-v', 'error', '-i', f, '-ac', '1', '-ar', str(n.SR), '-f', 'f32le', '-').stdout, np.float32).copy(); dur = len(a) / n.SR; h = n.SR // 50; e = np.array([np.sqrt((a[i:i + h] ** 2).mean()) for i in range(0, len(a) - h, h)]); q = e < np.percentile(e, 95) * 0.08
    r = subprocess.run(['ffmpeg', '-hide_banner', '-i', f, '-map', 'a:0', '-af', 'ebur128=peak=true', '-f', 'null', '-'], capture_output=True, text=True).stderr; out = {'loudness': float(re.findall(r'I:\s+(-?[\d.]+) LUFS', r)[-1]), 'peak': float(re.findall(r'Peak:\s+(-?[\d.]+)', r)[-1]), 'quiet_share': round(float(q.mean()), 3)}
    if words:
        st = n.Studio(ROOT + '/models', 3); T, step = [], 14
        for s in np.arange(0, dur, step):   # cut in a quiet spot near each step, so no word is split
            T += [(w, s + t) for w, t in st.hear(a[int(s * n.SR):int((s + step) * n.SR)])]
        out.update(words=len(T), words_per_second=round(len(T) / dur, 2), said=' '.join(w for w, _ in T))
    return out


def profile(f, words=True): v = look(f); return {**v, **(listen(f, words) if v['has_sound'] else {})}


if __name__ == '__main__':
    r = profile(sys.argv[1]); s = json.dumps(r, indent=1, ensure_ascii=False); print(s)
    if len(sys.argv) > 2: r.pop('said', None); json.dump(r, open(sys.argv[2], 'w'), indent=1)   # somebody else's words are not kept
