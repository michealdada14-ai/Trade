"""Checks a cartoon story against what the renderer can actually draw. Vocabulary is read from the JS so it never drifts."""
import os, re
HERE = os.path.dirname(os.path.abspath(__file__))
SRC = {n: open(os.path.join(HERE, '..', 'renderer', 'cartoon', n + '.js')).read() for n in ('people', 'props', 'world')}


def listing(src, name):
    return set(re.findall(r"'([^']+)'", re.search(r'export const %s = \[(.*?)\];' % name, SRC[src], re.S).group(1)))


OUTFITS, HATS, HAIR, HEADS, FACES, POSES, ANIMALS = (listing('people', n) for n in ('OUTFITS', 'HATS', 'HAIR', 'HEADS', 'FACES', 'POSES', 'ANIMALS'))
SETS = listing('world', 'SETS')
PROPS = set(re.findall(r'^  (\w+): \{ (?:w: [\d.]+, )?h:', SRC['props'], re.M))
TIMES = {'day', 'sunset', 'night', 'dawn', 'storm', 'space'}
FX = {'flash', 'shake', 'confetti', 'coins', 'cash', 'rain', 'snow', 'dark', 'redflash', 'speed', 'sepia'}
SFX = {'whoosh', 'cash', 'pop', 'boom', 'fail', 'sparkle', 'ding', 'gasp', 'heartbeat', 'none'}
CAMS = {'wide', 'med', 'close', 'face', 'low', 'high', 'two', 'group', 'prop', 'tilt', 'extreme'}
MOVES = {'push', 'push2', 'pull', 'left', 'right', 'up', 'down', 'crash', 'none'}
ANIMS = {'pop', 'drop', 'spin', 'swing', 'float', 'shake', 'rise', 'drive', 'sink', 'tip'}


def check(s):
    e = []
    if not s.get('hook') or len(s['hook'].split()) > 12: e.append('hook: needed, 12 words max')
    if not s.get('post', {}).get('caption') or not s.get('post', {}).get('hashtags'): e.append('post: needs caption and hashtags')
    if s.get('true_story', True) and len(s.get('sources', [])) < 2: e.append('sources: a true story needs at least 2 source links')
    words = sum(len(b['line'].split()) for b in s['beats'])
    if not 60 <= words <= 260: e.append(f'length: {words} words (aim for 85-190)')
    sprites = s.get('sprites', {})
    for n, sp in sprites.items():
        if n in PROPS: e.append(f'sprite {n}: name already used by a built-in prop')
        if not sp.get('h') or not sp.get('shapes'): e.append(f'sprite {n}: needs h and shapes')
    for cid, c in s['cast'].items():
        for key, ok in (('outfit', OUTFITS), ('hat', HATS), ('hair', HAIR), ('head', HEADS), ('species', ANIMALS)):
            if c.get(key) and c[key] not in ok: e.append(f'cast {cid}: {key} "{c[key]}" (choose from {", ".join(sorted(ok))})')
        for key in ('skin', 'color', 'hairColor', 'hatColor', 'pants', 'shirt'):
            if c.get(key) and not re.fullmatch(r'#[0-9a-fA-F]{6}', c[key]): e.append(f'cast {cid}: {key} must be #rrggbb')
    for i, b in enumerate(s['beats']):
        w = f'beat {i+1}'
        if b.get('set') not in SETS: e.append(f'{w}: set {b.get("set")}')
        if b.get('time') and b['time'] not in TIMES: e.append(f'{w}: time {b["time"]}')
        if re.search(r'\d', b['line']): e.append(f'{w}: write numbers as words in the spoken line')
        if len(b['line'].split()) > 26: e.append(f'{w}: line over 26 words, split it')
        ids = []
        for a in b.get('actors', []):
            if isinstance(a, str): p = a.split(':'); a = {'id': p[0], 'face': (p + ['', ''])[1] or 'neutral', 'pose': (p + ['', ''])[2] or 'idle'}
            ids.append(a['id'])
            if a['id'] not in s['cast']: e.append(f'{w}: actor {a["id"]} not in cast')
            if a.get('face', 'neutral') not in FACES: e.append(f'{w}: face {a["face"]}')
            if a.get('pose', 'idle') not in POSES: e.append(f'{w}: pose {a["pose"]}')
        props = [{'type': p} if isinstance(p, str) else p for p in b.get('props', [])]
        for p in props:
            if p.get('type') not in PROPS and p.get('type') not in sprites: e.append(f'{w}: prop {p.get("type")}')
            if p.get('anim') and p['anim'] not in ANIMS: e.append(f'{w}: anim {p["anim"]}')
            at = p.get('at')
            if isinstance(at, str) and at.split(':')[0] in ('hand', 'carry') and at.split(':')[1] not in ids: e.append(f'{w}: {at} but that actor is not in the shot')
        cams = b.get('cam', [])
        for c in [cams] if isinstance(cams, str) else cams:
            base, _, mv = c.partition('>'); k, _, arg = base.partition(':')
            if k not in CAMS: e.append(f'{w}: cam {c}')
            if mv and mv not in MOVES: e.append(f'{w}: camera move {mv}')
            if k in ('med', 'close', 'face', 'low', 'high') and arg and arg not in ids: e.append(f'{w}: cam target {arg} not in the shot')
            if k == 'prop' and int(arg or 0) >= len(props): e.append(f'{w}: prop cam without that prop')
        for f in b.get('fx', []):
            if f not in FX: e.append(f'{w}: fx {f}')
        for f in b.get('sfx', []):
            if f.split('@')[0] not in SFX: e.append(f'{w}: sfx {f}')
        if b.get('speaker') and b['speaker'] not in s['cast']: e.append(f'{w}: speaker not in cast')
        if b.get('crowd') and b['set'] in ('space', 'sky', 'sea'): e.append(f'{w}: a crowd cannot stand in {b["set"]}')
    return e
