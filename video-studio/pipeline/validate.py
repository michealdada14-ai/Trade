"""Check a story JSON for mistakes before rendering. Usage: python3 pipeline/validate.py stories/x.json ..."""
import json, sys
SETS = {'hallway', 'auditorium', 'pawnshop', 'courtyard', 'street', 'office', 'bedroom', 'gala'}
FACES = {'neutral', 'smile', 'happy', 'laugh', 'shock', 'sad', 'cry', 'angry', 'smirk', 'worried', 'determined', 'excited', 'sleepy', 'shy'}
POSES = {'idle', 'hold', 'present', 'point', 'cheer', 'wave', 'crossed', 'shrug', 'facepalm', 'think', 'shocked', 'sad', 'angry', 'laugh', 'phone', 'walk', 'run', 'celebrate', 'counting', 'kneel'}
PROPS = set('glasses bag cash bill wallet phone rock geode crate goldbar goldpile coin car trophy envelope watch laptop painting sneaker ring chest card giftbox key locker safe pedestal sign box sandwich stand pizza bus'.split())
FX = {'flash', 'shake', 'confetti', 'coins', 'rain', 'dark', 'redflash'}
SFX = {'whoosh', 'cash', 'pop', 'boom', 'fail', 'sparkle', 'ding', 'gasp', 'heartbeat', 'flush', 'tick', 'whistle', 'none'}
CAMS = {'wide', 'close', 'face', 'med', 'low', 'high', 'two', 'group', 'ots', 'prop', 'screen'}
bad = 0
for path in sys.argv[1:]:
    errs = []
    s = json.load(open(path))
    if s.get('style') == 'cartoon':
        from validate_cartoon import check
        errs = check(s)
        print(f'{path}: {"OK" if not errs else str(len(errs)) + " problems"}  ({len(s["beats"])} beats, cartoon)')
        for e in errs: print('   ', e)
        bad += len(errs); continue
    if s.get('style') == 'lowpoly':   # staging lives in renderer/lowpoly/stories/<module>.js, one function per beat
        import os, re
        js = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'renderer', 'lowpoly', 'stories', s['module'] + '.js')
        src = open(js).read() if os.path.exists(js) else ''; n = len(re.findall(r'^  (?:c|\(c\)) => ', src[src.find('export const beats'):], re.M)) or len(re.findall(r'^  // beat ', src, re.M))   # one top-level function per beat
        ok = n == len(s['beats']); bad += not ok
        print(f'{path}: {"OK" if ok else "staging has %d beats" % n}  ({len(s["beats"])} beats, lowpoly)'); continue
    cast = set(s['cast'])
    for i, b in enumerate(s['beats']):
        w = f'beat {i+1}'
        if b.get('set') not in SETS: errs.append(f'{w}: set {b.get("set")}')
        ids = []
        for a in b.get('actors', []):
            if isinstance(a, str):
                p = a.split(':'); a = {'id': p[0], 'face': p[1] if len(p) > 1 else 'neutral', 'pose': p[2] if len(p) > 2 else 'idle'}
            ids.append(a['id'])
            if a['id'] not in cast: errs.append(f'{w}: actor {a["id"]} not in cast')
            if a.get('face', 'neutral') not in FACES: errs.append(f'{w}: face {a.get("face")}')
            if a.get('pose', 'idle') not in POSES: errs.append(f'{w}: pose {a.get("pose")}')
            if isinstance(a.get('pos'), str) and a['pos'] not in ('counter', 'desk'): errs.append(f'{w}: pos {a["pos"]}')
            if a.get('facing') and a['facing'] not in [x if isinstance(x, str) else x['id'] for x in b.get('actors', [])] and a['facing'] not in ids: pass
        props = b.get('props', [])
        for p in props:
            if p.get('type') not in PROPS: errs.append(f'{w}: prop {p.get("type")}')
            at = p.get('at')
            if isinstance(at, str) and at.startswith('hand:') and at[5:] not in ids: errs.append(f'{w}: hand of absent {at}')
        cams = b.get('cam', [])
        for c in ([cams] if isinstance(cams, str) else cams):
            k, _, arg = c.partition(':')
            if k not in CAMS: errs.append(f'{w}: cam {c}')
            if k in ('close', 'face', 'med', 'low', 'high') and arg and arg not in ids: errs.append(f'{w}: cam target {arg} absent')
            if k == 'ots' and any(x not in ids for x in arg.split('>')): errs.append(f'{w}: ots {arg}')
            if k == 'two' and arg and any(x not in ids for x in arg.split(',')): errs.append(f'{w}: two {arg}')
            if k == 'prop' and int(arg or 0) >= len(props): errs.append(f'{w}: prop cam without prop')
            if k == 'screen' and b['set'] != 'auditorium': errs.append(f'{w}: screen cam outside auditorium')
        for f in b.get('fx', []):
            if f not in FX: errs.append(f'{w}: fx {f}')
        for f in b.get('sfx', []):
            if f.split('@')[0] not in SFX: errs.append(f'{w}: sfx {f}')
        for pu in b.get('popups', []):
            t = pu.get('target', '')
            if t.startswith('prop') and int(t[4:] or 0) >= len(props): errs.append(f'{w}: popup on missing prop')
            elif t and not t.startswith('prop') and t not in ids: errs.append(f'{w}: popup target {t} absent')
        if b.get('speaker') and b['speaker'] not in cast: errs.append(f'{w}: speaker')
        if any(ch.isdigit() for ch in b['line']): errs.append(f'{w}: digits in spoken line: {b["line"][:40]}')
    print(f'{path}: {"OK" if not errs else str(len(errs)) + " problems"}  ({len(s["beats"])} beats)')
    for e in errs: print('   ', e)
    bad += len(errs)
sys.exit(1 if bad else 0)
