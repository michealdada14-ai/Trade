"""Rough timings from the script alone, so scenes can be looked at before the voice is recorded: draft_timeline.py story.json out.json"""
import json, sys, re
s = json.load(open(sys.argv[1])); t = 0.1; words = []; beats = []
for b in s['beats']:
    a = t; ws = []
    for w in b['line'].split():
        d = 0.12 + 0.045 * len(re.sub(r'\W', '', w)); ws.append(dict(w=re.sub('shit', 'sh*t', re.sub('fuck', 'f*ck', w)) if re.search('fuck|shit', w, re.I) else w, s=round(t, 3), e=round(t + d, 3))); t += d + (0.4 if w[-1] in '.!?"' else 0.2 if w[-1] in ',;:' else 0.02)
    t += b.get('pause', 0); beats.append(dict(start=round(a, 3), end=round(t, 3), voice='natural')); words += ws
json.dump(dict(duration=round(t + s.get('tail', 1), 3), beats=beats, words=words, env=[round(0.5 * any(w['s'] <= i / 30 < w['e'] for w in words[max(0, int(i / 30 * 2) - 40):int(i / 30 * 6) + 5]), 2) for i in range(int(t * 30) + 60)]), open(sys.argv[2], 'w'))
