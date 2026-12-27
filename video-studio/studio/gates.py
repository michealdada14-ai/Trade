"""The pass marks. One function per stage: gate(job) -> (problems, measurements). An empty list of problems means the next agent gets the work.
Numbers come from the video the user approved (studio/references/approved_fake_nap.json) and their reference video."""
import difflib, glob, hashlib, json, os, re, subprocess, sys
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__))); sys.path.insert(0, ROOT + '/pipeline'); sys.path.insert(0, ROOT + '/studio')
J = lambda f: json.load(open(f))
story = lambda j: J(f"stories/daily/{j['id']}.json")
words = lambda t: re.findall(r"[a-z']+", t.lower())
SWEAR = re.compile(r'\b(fuck\w*|shit\w*|hell|damn|dumbass|asshole|bastard|bullshit|ass|goddamn)\b', re.I)
BANNED = ["here's the thing", 'little did', 'plot twist', 'you won\'t believe', 'wait for it', 'moral of the story', 'it was all a dream', 'just a prank', 'long story short']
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
    if d.get('engine') != 'qwen' or d.get('style') != 'lowpoly' or d.get('narration') != 'natural': bad.append('must use the approved voice and look (engine qwen, style lowpoly, narration natural)')
    mine = grams(t); close = []
    for f, o in others(j).items():
        ot = ' '.join(b['line'] for b in o['beats']); same = mine & grams(ot); r = difflib.SequenceMatcher(None, words(d['title']), words(o.get('title', ''))).ratio()
        if len(same) >= 3: close.append(f'{os.path.basename(f)}: shares {len(same)} six-word phrases such as "{sorted(same)[0]}"')
        if r > 0.7: close.append(f'title nearly the same as {o.get("title")}')
        if ' '.join(words(L[0])[:4]) == ' '.join(words(o['beats'][0]['line'])[:4]): close.append(f'opens with the same four words as {os.path.basename(f)}')
    return bad + close, {'lines': len(L), 'words': len(w), 'swears': swears, 'you': you, 'first_line_words': len(words(L[0]))}


def facts(j):
    d = J(f"studio/jobs/{j['id']}.facts.json"); bad = []; C = d.get('claims', []); text = ' '.join(b['line'] for b in story(j)['beats'])
    if d.get('script_sha') != sha(f"stories/daily/{j['id']}.json"): bad.append('checked an older version of the script: read it again (script_sha does not match)')
    if j['true_story']:
        if len(C) < 5: bad.append('a true story needs at least 5 checked claims')
        for c in C:
            hosts = {re.sub(r'^www\.', '', s.split('/')[2]) for s in c.get('sources', []) if s.startswith('http')}
            if c.get('verdict') != 'verified' or len(hosts) < 2: bad.append(f'not backed by two separate sources: {c.get("claim")}')
    if len(d.get('searches', [])) < 3: bad.append('fewer than 3 searches for an existing version of this story')
    for k in ('real_person', 'brand', 'slur', 'sexual', 'dangerous_to_copy', 'cruelty_to_children', 'copied_story'):
        if d.get('safety', {}).get(k) is not False: bad.append(f'{k}: ' + str(d.get('safety', {}).get(k, 'not checked')))
    return bad, {'claims': len(C), 'searches': len(d.get('searches', [])), 'nearest_existing': (d.get('nearest_existing') or '')[:200], 'words_checked': len(words(text))}


def sha(f):
    """for a story: only the words people hear and read, so a change to a pause or a sound does not undo the fact check"""
    b = open(f, 'rb').read()
    if f.endswith('.json') and 'stories/' in f: d = json.loads(b); b = json.dumps([d['title'], d.get('post'), [x['line'] for x in d['beats']]], ensure_ascii=False).encode()
    return hashlib.sha256(b).hexdigest()[:16]


PASS = 8   # out of 10, set by the user on 27 Dec
def scored(j, q, need, review):
    """under 8 goes back, at most twice. After two rounds, 7 is enough if nothing a viewer would notice is left"""
    done = j.get('sent_back', {}).get(review, 0) >= 2; mark = 7 if done else PASS; S = q.get('scores', {}); bad = [f'{k} {S.get(k, 0)}/10, needs {mark}' for k in need if S.get(k, 0) < mark]
    bad += [f'{i.get("at")}: {i.get("problem") or i.get("what")} -> {i.get("fix", "")} [{i.get("stage")}]' for i in q.get('issues', []) if i.get('must_fix')]
    if any(S.get(k, 0) < PASS for k in need) and not all(i.get('fix') for i in q.get('issues', [])): bad.append('every problem needs a specific fix')
    return bad


def review_script(j):
    q = J(f"studio/jobs/{j['id']}.review_script.json"); bad = scored(j, q, ('hook', 'story', 'jokes', 'freshness', 'can_be_shown', 'ending'), 'review_script')
    if q.get('sha') != sha(f"stories/daily/{j['id']}.json"): bad.append('the review is of an older script')
    return bad, {'scores': q.get('scores')}


def review_art(j):
    q = J(f"studio/jobs/{j['id']}.review_art.json"); bad = scored(j, q, ('richness', 'same_look', 'characters', 'readable', 'light'), 'review_art')
    if q.get('sha') != sha(f"renderer/lowpoly/stories/{j['slug']}.js"): bad.append('the review is of older scenes')
    return bad, {'scores': q.get('scores')}


def direction(j):
    d = J(f"studio/jobs/{j['id']}.shots.json"); b = J('studio/bible.json'); st = story(j); n = len(st['beats']); S = d['shots']; bad = []; new = {a['name'] for a in d.get('new_assets', [])}
    gaps = [i for i in range(1, n + 1) if not any(s['line'] == i for s in S)]
    if gaps: bad.append(f'lines with no picture: {gaps}')
    if len(S) < n * 1.5: bad.append(f'{len(S)} shots for {n} lines: needs about {round(n * 1.5)}, a new picture every 1.5 seconds')
    for i, s in enumerate(S):
        if s['set'] not in b['sets'] and s['set'] not in new: bad.append(f'shot {i + 1}: set "{s["set"]}" is not in the bible or the list of new things')
        for p in s.get('who', []):
            if p not in d['cast'] and not p.startswith('x'): bad.append(f'shot {i + 1}: {p} is not in the cast')
        if not s.get('see'): bad.append(f'shot {i + 1}: says nothing about what we see')
        a = s.get('at'); line = words(st['beats'][s['line'] - 1]['line']) if 1 <= s['line'] <= n else []
        if a and words(a) and words(a)[0] not in line: bad.append(f'shot {i + 1}: cut word "{a}" is not in line {s["line"]}')
    for k, v in d['cast'].items():
        if v == 'bible' and k not in b['cast']: bad.append(f'{k} is not in the bible')
    if 'you' not in d['cast']: bad.append('the hero "you" is missing')
    sets = {s['set'] for s in S}; same = sum(S[i]['set'] == S[i + 1]['set'] and S[i]['frame'] == S[i + 1]['frame'] and S[i].get('who') == S[i + 1].get('who') for i in range(len(S) - 1))
    if len(sets) > 6: bad.append(f'{len(sets)} places is too many to dress well: use 2 to 5')
    if same > len(S) * 0.2: bad.append(f'{same} cuts change nothing: vary the framing')
    if len(d.get('running_jokes', [])) < 1: bad.append('no returning object or background joke')
    return list(dict.fromkeys(bad))[:12], {'shots': len(S), 'places': len(sets), 'cast': len(d['cast']), 'new_things': len(new), 'reused_from_bible': sum(v == 'bible' for v in d['cast'].values())}


def voice(j):
    import numpy as np, soundfile as sf, natural as n, check_mix
    N = j['id']; B = f'build/{N}'; r = J(B + '/voice.json') if os.path.exists(B + '/voice.json') else None; t = J(B + '/timeline.json'); d = story(j); bad = []; W = sum(len(b['line'].split()) for b in d['beats'])
    if not r: return ['no voice report: run pipeline/voice.py'], {}
    if r['lines'] != [b['line'] for b in d['beats']]: bad.append('recorded from an older script: run voice.py again')
    miss = [w for p in r['passages'] for w in p['misheard']]; extra = sum(p['extra'] for p in r['passages'])
    if len(miss) > 3: bad.append(f'the listener did not hear these words: {miss}')
    if extra: bad.append(f'{extra} words said that are not in the script')
    wps = round(W / (t['duration'] - d.get('tail', 1.2)), 2); a, sr = sf.read(B + '/voice.wav', dtype='float32'); h = sr // 50; e = np.array([np.sqrt((a[i:i + h] ** 2).mean()) for i in range(0, len(a) - h, h)]); quiet = round(float((e < np.percentile(e, 95) * 0.05).mean()), 3); mel = round(float(np.mean([p['melody'] for p in r['passages']])), 1)
    if not 3.7 <= wps <= 4.7: bad.append(f'{wps} words a second: the approved pace is about 4')
    if quiet > 0.16: bad.append(f'{round(quiet * 100)}% silence, needs under 16% (approved video: 12%)')
    if mel < 2.5: bad.append(f'flat delivery (melody {mel}, needs 2.5 or more)')
    if not 65 <= t['duration'] <= 95: bad.append(f'{t["duration"]} seconds, needs 65 to 95')
    cov = [c for c in check_mix.covered(B) if float(re.findall(r'\((\d+)%', c)[0]) >= 60]
    if cov: bad.append(f'sound effects sit on top of words: {cov}')
    return bad, {'seconds': t['duration'], 'words_per_second': wps, 'silence': quiet, 'melody': mel, 'misheard': miss, 'extra_words': extra}


def stills(j): return sorted(glob.glob(f"build/{j['id']}/stills/*.jpg"))


def frames(fs):
    import numpy as np
    out = []
    for f in fs: out.append(np.frombuffer(subprocess.run(['ffmpeg', '-v', 'error', '-i', f, '-vf', 'scale=54:117', '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-'], capture_output=True, check=True).stdout, np.uint8).reshape(117, 54, 3).astype(np.float32))
    return out


def art(j):
    N, M = j['id'], j['slug']; d = J(f'studio/jobs/{N}.shots.json'); bad = []; log = open(f'build/{N}/stills.log').read() if os.path.exists(f'build/{N}/stills.log') else 'missing'; src = open(f'renderer/lowpoly/stories/{M}.js').read(); S = stills(j); b = J('studio/bible.json')
    if log.strip(): bad.append('the page reported errors while drawing: ' + log.strip()[:300])
    need = {s['set'] for s in d['shots']} | {a['name'] for a in d.get('new_assets', [])}; have = {os.path.basename(f)[3:-4] for f in S}; gone = sorted(n for n in need if n not in have)
    if gone: bad.append(f'no still for: {gone}')
    if os.path.exists(f'renderer/lowpoly/stories/{M}.js') and S and min(map(os.path.getmtime, S)) < os.path.getmtime(f'renderer/lowpoly/stories/{M}.js') and j['stages']['animation']['tries'] == 0: bad.append('stills are older than the scene file: run pipeline/stills.sh again')
    dark = [os.path.basename(f) for f, x in zip(S, frames(S)) if not 45 <= x.mean() <= 215]
    if dark: bad.append(f'too dark or washed out: {dark}')
    for k, v in d['cast'].items():
        if v == 'bible' and not re.search(r"from '\.\./cast\.js'", src): bad.append('the regular characters must be imported from cast.js, never retyped'); break
    return bad, {'stills': len(S), 'things_drawn': len(have), 'brightness': [round(float(x.mean())) for x in frames(S)]}


def animation(j):
    import numpy as np
    N, M = j['id'], j['slug']; B = f'build/{N}'; n = len(story(j)['beats']); src = open(f'renderer/lowpoly/stories/{M}.js').read(); got = len(re.findall(r'^  (?:c|\(c\)) => ', src[src.find('export const beats'):], re.M)); bad = []; err = open(B + '/shots.log').read().strip() if os.path.exists(B + '/shots.log') else 'missing'
    if got != n: bad.append(f'{got} scenes for {n} lines')
    if err: bad.append('the page reported errors while drawing: ' + err[:300])
    F = sorted(glob.glob(B + '/sh/*.jpg')); t = J(B + '/timeline.json')
    if not F: return bad + ['no preview: run pipeline/shots.sh DATE_slug 0.5'], {}
    if min(map(os.path.getmtime, F)) < os.path.getmtime(f'renderer/lowpoly/stories/{M}.js'): bad.append('the preview is older than the scenes: run pipeline/shots.sh again')
    if len(F) < t['duration'] / 0.55: bad.append('preview too coarse to judge: use a step of 0.5 seconds')
    x = frames(F); g = [np.concatenate([q[:65], q[80:]]) for q in x]; cut = sum(float(np.abs(a - b).mean()) > 17 for a, b in zip(g, g[1:])); shot = round(t['duration'] / (cut + 1), 2); lum = [float(q.mean()) for q in x]; flat = [f'{i * t["duration"] / len(x):.1f}s' for i, q in enumerate(x) if q.std() < 14 or q.mean() < 32]
    if shot > 2.2: bad.append(f'a new picture only every {shot} seconds: needs 2.2 or less (approved video: 1.2)')
    if flat: bad.append(f'empty or very dark pictures at {flat[:6]}')
    return bad, {'scenes': got, 'pictures_checked': len(F), 'seconds_per_shot': shot, 'brightness': round(float(np.mean(lum)))}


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
    """checks the finished file again by itself, then holds the reviewer to it: the review must be of this exact file"""
    import measure
    N = j['id']; f = f'output/{N}.mp4'; q = J(f'studio/jobs/{N}.qc.json'); bad = []; m = measure.profile(f); want = words(' '.join(b['line'] for b in story(j)['beats'])); got = words(m['said']); same = sum(b.size for b in difflib.SequenceMatcher(None, want, got, autojunk=False).get_matching_blocks()) / len(want)
    if q.get('file_sha') != sha(f): bad.append('the review is of a different file: watch the current one')
    if len(q.get('times_looked_at', [])) < 30: bad.append('looked at fewer than 30 moments of the video')
    if not q.get('story_as_understood'): bad.append('did not write down the story as a first-time viewer understood it')
    S = q.get('scores', {}); bad += scored(j, q, ('hook', 'clarity', 'jokes', 'pace', 'pictures', 'same_look', 'sound', 'ending'), 'qc')
    must = [i for i in q.get('issues', []) if i.get('must_fix')]
    if same < 0.93: bad.append(f'only {same:.0%} of the script can be heard in the finished file -> voice')
    if q.get('verdict') != 'pass' and not bad: bad.append('the reviewer did not pass it')
    return bad, {'heard': round(same, 3), 'scores': S, 'cuts': m['cuts'], 'words_per_second': m['words_per_second'], 'loudness': m['loudness'], 'must_fix': len(must), 'small_things': len(q.get('issues', [])) - len(must)}


# ---- work that belongs to no single video ----
def trends(_=None):
    import datetime
    d = J('studio/intel/trends.json'); T = d.get('trends', []); bad = []; today = datetime.date.today()
    if len(T) < 8: bad.append(f'{len(T)} trends, needs 8 or more')
    for t in T:
        if not str(t.get('source', '')).startswith('http'): bad.append(f'no source: {t.get("what")}')
        try: old = (today - datetime.date.fromisoformat(t['seen_on'])).days
        except Exception: old = 999
        if old > 60: bad.append(f'not recent (needs a date within 60 days): {t.get("what")}')
        if t.get('kind') not in ('topic', 'format', 'sound', 'moment', 'hook'): bad.append(f'kind missing: {t.get("what")}')
        if not t.get('how_we_could_use_it'): bad.append(f'no use for us: {t.get("what")}')
    if len({t['source'].split('/')[2] for t in T if str(t.get('source', '')).startswith('http')}) < 4: bad.append('needs at least 4 different sites')
    return bad[:12], {'trends': len(T), 'fits_us': sum(t.get('fit', 0) >= 7 for t in T)}


def ideas(_=None):
    d = J('studio/intel/ideas.json'); I = [i for i in d['ideas'] if i['status'] == 'new']; bad = []; used = [x.split('|')[1] if '|' in x else x for x in open('stories/used_titles.txt')] + [J(f).get('title', '') for f in glob.glob('stories/daily/*.json') + glob.glob('stories/*.json')]; keys = ('id', 'title', 'first_line', 'rule', 'last_line', 'place', 'engine', 'returning_object')
    if len(I) < 5: bad.append(f'{len(I)} unused ideas, needs 5 or more')
    for i in I:
        gone = [k for k in keys if not i.get(k)]
        if gone: bad.append(f'{i.get("id")}: missing {gone}')
        near = max(((difflib.SequenceMatcher(None, words(i.get('title', '')), words(u)).ratio(), u.strip()) for u in used), default=(0, ''))
        if near[0] > 0.62: bad.append(f'{i["id"]}: too close to "{near[1][:70]}"')
        S = i.get('scores', {}); low = [k for k in ('everyone_knows_it', 'surprise', 'can_be_shown', 'ending') if S.get(k, 0) < 7]
        if low: bad.append(f'{i["id"]}: weak on {low}')
    for a, b in ((a, b) for n, a in enumerate(I) for b in I[n + 1:]):
        if a['place'] == b['place'] and a['engine'] == b['engine']: bad.append(f'{a["id"]} and {b["id"]} are the same kind of story')
    return bad[:12], {'unused_ideas': len(I), 'places': len({i['place'] for i in I}), 'engines': len({i['engine'] for i in I})}


def growth(_=None):
    d = J('studio/intel/learnings.json'); bad = []; n = d.get('videos_counted', 0)
    for f in d.get('findings', []):
        if len(f.get('videos', [])) < 3: bad.append(f'fewer than 3 videos behind: {f.get("claim")}')
        if not re.search(r'\d', str(f.get('evidence', ''))): bad.append(f'no number behind: {f.get("claim")}')
        if not f.get('do_next'): bad.append(f'no action: {f.get("claim")}')
    if n < 3 and d.get('findings'): bad.append('too few videos with numbers to conclude anything')
    if n < 3 and not d.get('waiting_for'): bad.append('must say what numbers are missing')
    if re.search(r'\b\d{4,}\b|\d,\d{3}', json.dumps(d.get('findings', []))): bad.append('raw view counts do not belong in a public file: write "2.3 times the usual" instead')
    return bad, {'videos_counted': n, 'findings': len(d.get('findings', []))}


def optimise(_=None):
    d = J('studio/intel/improvements.json'); bad = []
    for i in d['improvements']:
        if not isinstance(i.get('before'), (int, float)): bad.append(f'no measured starting point: {i.get("problem")}')
        if i.get('status') == 'done' and not isinstance(i.get('after'), (int, float)): bad.append(f'called done without measuring again: {i.get("problem")}')
        if i.get('status') == 'done' and i.get('same_quality') is not True: bad.append(f'not shown that quality stayed the same: {i.get("problem")}')
    return bad, {'open': sum(i.get('status') != 'done' for i in d['improvements']), 'done': sum(i.get('status') == 'done' for i in d['improvements'])}
