"""The pass marks. One function per stage: gate(job) -> (problems, measurements). An empty list of problems means the next agent gets the work.
Numbers come from the video the user approved (studio/references/approved_fake_nap.json) and their reference video."""
import difflib, glob, hashlib, json, os, re, subprocess, sys
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__))); sys.path.insert(0, ROOT + '/pipeline'); sys.path.insert(0, ROOT + '/studio')
J = lambda f: json.load(open(f))
story = lambda j: J(f"stories/daily/{j['id']}.json")
words = lambda t: re.findall(r"[a-z']+", t.lower())
SWEAR = re.compile(r'\b(fuck\w*|shit\w*|hell|damn|dumbass|asshole|bastard|bullshit|ass|goddamn)\b', re.I)
BANNED = ["here's the thing", 'little did', 'plot twist', 'you won\'t believe', 'wait for it', 'moral of the story', 'it was all a dream', 'just a prank', 'long story short']
MAX_KB = 60   # scene code: the approved video has 39. Code is most of what a video costs in tokens
TIKTOK_LIMIT = 31.5   # MB the dashboard can hold for one file


def others(j): return {f: J(f) for f in glob.glob('stories/daily/*.json') if j['id'] not in f}
def grams(t, n=6): w = words(t); return {' '.join(w[i:i + n]) for i in range(len(w) - n + 1)}


def script(j):
    d = story(j); L = [b['line'] for b in d['beats']]; t = ' '.join(L); w = words(t); bad = []; true = j['true_story']; swears = len(SWEAR.findall(t)); you = sum(x in ('you', 'your', "you're", "you've") for x in w)
    if not (16 <= len(L) <= 30): bad.append(f'{len(L)} lines, needs 16 to 30')
    if not (190 <= len(w) <= 345): bad.append(f'{len(w)} words, needs 190 to 345 (about 45 to 85 seconds; aim for 190 to 260)')
    if not true and you < 14: bad.append(f'only {you} uses of "you": the story must happen to the viewer')
    if re.match(r'(this|a|one) (man|guy|dude|woman|family|kid|boy|girl|dad|mom)\b', L[0], re.I): bad.append('opens with "This man" style, which the user is tired of')
    if len(words(L[0])) > 17: bad.append('first line is too long to land in three seconds')
    if not (4 <= swears <= 16): bad.append(f'{swears} swear words, needs 4 to 16')
    for x in BANNED:
        if x in t.lower(): bad.append(f'banned phrase: {x}')
    if re.search(r'\d', t): bad.append('numbers must be written as words, or the voice stumbles')
    if re.search(r'[\[\](){}*]', t): bad.append('brackets or stage directions in a spoken line')
    long = [i + 1 for i, x in enumerate(L) if len(words(x)) > 26]
    if long: bad.append(f'lines too long to show in one go: {long}')
    if len(words(d['title'])) > 14: bad.append('title over 14 words')
    if not d.get('post', {}).get('caption') or d.get('post', {}).get('hashtags', '').count('#') < 5: bad.append('caption or hashtags missing')
    if d.get('lead') not in ('white', 'black', 'south_asian', 'east_asian', 'latino'): bad.append('needs "lead": white, black, south_asian, east_asian or latino, not the same as the video before')
    if d.get('engine') != 'qwen' or d.get('style') != 'lowpoly' or d.get('narration') != 'natural': bad.append('must use the approved voice and look (engine qwen, style lowpoly, narration natural)')
    if true:   # only real events need sources
        q = f"studio/jobs/{j['id']}.facts.json"; C = J(q).get('claims', []) if os.path.exists(q) else []
        if len(C) < 5 or any(len(c.get('sources', [])) < 2 for c in C): bad.append(f'a true story needs 5 claims with 2 sources each in {q}')
    mine = grams(t); close = []
    for f, o in others(j).items():
        ot = ' '.join(b['line'] for b in o['beats']); same = mine & grams(ot); r = difflib.SequenceMatcher(None, words(d['title']), words(o.get('title', ''))).ratio()
        if len(same) >= 3: close.append(f'{os.path.basename(f)}: shares {len(same)} six-word phrases such as "{sorted(same)[0]}"')
        if r > 0.7: close.append(f'title nearly the same as {o.get("title")}')
        if ' '.join(words(L[0])[:4]) == ' '.join(words(o['beats'][0]['line'])[:4]): close.append(f'opens with the same four words as {os.path.basename(f)}')
    return bad + close, {'lines': len(L), 'words': len(w), 'swears': swears, 'you': you, 'first_line_words': len(words(L[0]))}


def sha(f):
    """for a story: only the words people hear and read, so a change to a pause or a sound does not undo the fact check"""
    b = open(f, 'rb').read()
    if f.endswith('.json') and 'stories/' in f: d = json.loads(b); b = json.dumps([d['title'], d.get('post'), [x['line'] for x in d['beats']]], ensure_ascii=False).encode()
    return hashlib.sha256(b).hexdigest()[:16]


def voice(j):
    import numpy as np, soundfile as sf, natural as n, check_mix
    N = j['id']; B = f'build/{N}'; r = J(B + '/voice.json') if os.path.exists(B + '/voice.json') else None; t = J(B + '/timeline.json'); d = story(j); bad = []; W = sum(len(b['line'].split()) for b in d['beats'])
    if not r: return ['no voice report: run pipeline/voice.py'], {}
    if r['lines'] != [b['line'] for b in d['beats']]: bad.append('recorded from an older script: run voice.py again')
    miss = [w for p in r['passages'] for w in p['misheard']]; extra = sum(p['extra'] for p in r['passages'])
    if len(miss) > 3: bad.append(f'the listener did not hear these words: {miss}')
    if extra: bad.append(f'{extra} words said that are not in the script')
    wps = round(W / (t['duration'] - d.get('tail', 1.2)), 2); a, sr = sf.read(B + '/voice.wav', dtype='float32'); h = sr // 50; e = np.array([np.sqrt((a[i:i + h] ** 2).mean()) for i in range(0, len(a) - h, h)]); quiet = round(float((e < np.percentile(e, 95) * 0.05).mean()), 3); mel = round(float(np.mean([p['melody'] for p in r['passages']])), 1)
    easy = d.get('pace') == 'easy'; lo, hi, most = (2.6, 3.9, .3) if easy else (3.7, 4.7, .16)   # easy: the relaxed "geeked" stories
    if not lo <= wps <= hi: bad.append(f'{wps} words a second, needs {lo} to {hi}')
    if quiet > most: bad.append(f'{round(quiet * 100)}% silence, needs under {round(most * 100)}%')
    if mel < 2.5: bad.append(f'flat delivery (melody {mel}, needs 2.5 or more)')
    if not 42 <= t['duration'] <= 95: bad.append(f'{t["duration"]} seconds, needs 42 to 95')
    cov = [c for c in check_mix.covered(B) if float(re.findall(r'\((\d+)%', c)[0]) >= 60]
    if cov: bad.append(f'sound effects sit on top of words: {cov}')
    return bad, {'seconds': t['duration'], 'words_per_second': wps, 'silence': quiet, 'melody': mel, 'misheard': miss, 'extra_words': extra}


def frames(fs):
    import numpy as np
    out = []
    for f in fs: out.append(np.frombuffer(subprocess.run(['ffmpeg', '-v', 'error', '-i', f, '-vf', 'scale=54:117', '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-'], capture_output=True, check=True).stdout, np.uint8).reshape(117, 54, 3).astype(np.float32))
    return out


def build(j):
    import numpy as np
    N, M = j['id'], j['slug']; B = f'build/{N}'; n = len(story(j)['beats']); src = open(f'renderer/lowpoly/stories/{M}.js').read(); got = len(re.findall(r'^  (?:c|\(c\)) => ', src[src.find('export const beats'):], re.M)); bad = []; err = open(B + '/shots.log').read().strip() if os.path.exists(B + '/shots.log') else 'missing'
    kb = round(len(src.encode()) / 1000)
    if kb > MAX_KB and not os.path.exists(f'studio/jobs/{N}.shots.json'): bad.append(f'{kb} KB of code, at most {MAX_KB}: reuse places and helpers')   # videos planned the old way are let through
    if got != n: bad.append(f'{got} scenes for {n} lines')
    if err: bad.append('the page reported errors while drawing: ' + err[:300])
    F = sorted(glob.glob(B + '/sh/*.jpg')); t = J(B + '/timeline.json')
    if not F: return bad + ['no preview: run pipeline/shots.sh DATE_slug 0.5'], {}
    if min(map(os.path.getmtime, F)) < os.path.getmtime(f'renderer/lowpoly/stories/{M}.js'): bad.append('the preview is older than the scenes: run pipeline/shots.sh again')
    if len(F) < t['duration'] / 0.55: bad.append('preview too coarse to judge: use a step of 0.5 seconds')
    x = frames(F); g = [np.concatenate([q[:65], q[80:]]) for q in x]; cut = sum(float(np.abs(a - b).mean()) > 17 for a, b in zip(g, g[1:])); shot = round(t['duration'] / (cut + 1), 2); lum = [float(q.mean()) for q in x]; flat = [f'{i * t["duration"] / len(x):.1f}s' for i, q in enumerate(x) if q.std() < 14 or q.mean() < 32]
    if shot > 2.2: bad.append(f'a new picture only every {shot} seconds: needs 2.2 or less (approved video: 1.2)')
    if flat: bad.append(f'empty or very dark pictures at {flat[:6]}')
    return bad, {'scenes': got, 'code_kb': kb, 'pictures_checked': len(F), 'seconds_per_shot': shot, 'brightness': round(float(np.mean(lum)))}


def edit(j):
    import measure
    N = j['id']; f = f'output/{N}.mp4'; t = J(f'build/{N}/timeline.json'); m = measure.profile(f, words=False); bad = []; web = f'output/web/{N}.mp4'; mb = os.path.getsize(web) / 1e6
    if m['size'] != [1206, 2622] or m['fps'] != 30: bad.append(f'wrong size or speed: {m["size"]} at {m["fps"]}')
    if not m['has_sound']: bad.append('no sound')
    if abs(m['seconds'] - t['duration']) > 0.2: bad.append(f'{m["seconds"]} seconds, the voice is {t["duration"]}')
    if not -15.5 <= m.get('loudness', 0) <= -12.5: bad.append(f'loudness {m.get("loudness")}, needs about -14')
    if m['black_frames']: bad.append(f'{m["black_frames"]} black pictures')
    if m['longest_freeze'] > 1.5: bad.append(f'frozen for {m["longest_freeze"]} seconds')
    if mb > TIKTOK_LIMIT: bad.append(f'dashboard copy is {mb:.0f} MB, needs under {TIKTOK_LIMIT}')
    if os.path.getmtime(web) < os.path.getmtime(f): bad.append('dashboard copy is older than the video')
    return bad, {k: m.get(k) for k in ('seconds', 'cuts', 'shot_seconds', 'loudness', 'brightness', 'megabytes')} | {'web_mb': round(mb, 1)}


def qc(j):
    """the user's rule of 27 December: a video goes out if the audio sounds good and the picture matches the words. Small flaws in the picture are written down, not sent back.
    The audio is measured here from the finished file; one look at studio/quick.sh's sheet answers the rest."""
    import measure
    N = j['id']; f = f'output/{N}.mp4'; q = J(f'studio/jobs/{N}.qc.json'); bad = []; m = measure.profile(f); want = words(' '.join(b['line'] for b in story(j)['beats'])); got = words(m['said']); same = sum(b.size for b in difflib.SequenceMatcher(None, want, got, autojunk=False).get_matching_blocks()) / len(want)
    if q.get('file_sha') != sha(f): bad.append('the check is of a different file: look at the current one')
    if same < 0.93: bad.append(f'only {same:.0%} of the script can be heard in the finished file -> voice')
    if not -17 <= m['loudness'] <= -12: bad.append(f'loudness {m["loudness"]}, needs -17 to -12 -> edit')
    if q.get('picture_matches_words') is not True: bad.append(f'the picture does not match the words: {q.get("wrong", "not checked")} -> build')
    return bad, {'heard': round(same, 3), 'picture_matches_words': q.get('picture_matches_words'), 'cuts': m['cuts'], 'words_per_second': m['words_per_second'], 'loudness': m['loudness'], 'small_things': q.get('small_things', [])}
