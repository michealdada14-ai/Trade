#!/usr/bin/env python3
"""Prepares what the dashboard shows. sync.py  writes one file per changed record to build/board/ and prints the "files" list for db_write_files.
After the write: sync.py ack        (every write raises a record's version by one; if a write is refused, db_list gives the real versions: sync.py ack '{"videos/x": 3}')"""
import glob, hashlib, json, os, re, sys
HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.dirname(os.path.dirname(HERE)); os.chdir(ROOT); sys.path.insert(0, ROOT + '/studio')
import studio as st, eta
B = ROOT + '/build/board'; os.makedirs(B, exist_ok=True); J = lambda f, d=None: json.load(open(f)) if os.path.exists(f) else d
VER, LAST = J(B + '/versions.json', {}), J(B + '/last.json', {})
VERB = {'script-writer': 'Writing', 'fact-checker': 'Checking', 'creative-director': 'Planning the shots of', 'voice-audio': 'Recording', 'scene-artist': 'Building the scenes of', 'animator': 'Animating', 'video-editor': 'Rendering', 'quality-control': 'Watching'}
DID = {'script-writer': 'Wrote', 'fact-checker': 'Cleared', 'creative-director': 'Planned', 'voice-audio': 'Recorded', 'scene-artist': 'Built the scenes of', 'animator': 'Animated', 'video-editor': 'Finished', 'quality-control': 'Passed'}
SHARED = {'trends': 'Found new trends', 'ideas': 'Added new ideas', 'growth': 'Read your results', 'optimise': 'Measured the production line'}


def records():
    jobs, L, out = st.jobs(), st.read_ledger(), {}; check = J(B + '/settings.json', {}).get('check')
    E = eta.ready_at(jobs, L)
    for j in jobs:
        n = j['id']; d = J(f'stories/daily/{n}.json', {}); q = J(f'studio/jobs/{n}.qc.json', {}); c = st.totals([r for r in L if r.get('job') == n]); t = J(f'build/{n}/timeline.json', {})
        out['videos/' + n] = {'title': d.get('title') or j['title'], 'state': j['state'], 'round': j.get('round', 1), 'created': j['created'], 'finished': j.get('finished', ''), 'script': [b['line'] for b in d.get('beats', [])], 'caption': d.get('post', {}).get('caption', ''), 'hashtags': d.get('post', {}).get('hashtags', ''),
            'wait_script': bool(check and j['state'] == 'making' and 'approval' in st.ready(j)), 'seconds': t.get('duration', 0), 'notes': j['notes'][-3:], 'ready_at': E.get(n, ''), 'cost': {k: c[k] for k in ('minutes', 'tokens', 'failures')},
            'stages': {s: {'state': v['state'], 'tries': v['tries'], 'minutes': round(v.get('seconds', 0) / 60, 1)} for s, v in j['stages'].items() if s != 'release'}, 'qc': {k: q[k] for k in ('scores', 'summary') if k in q and j['state'] == 'done'}}
    team, busy = {}, J(B + '/busy.json', {})
    for r in L:
        if r['agent'] == 'user' or (r['agent'] == 'quality-control' and r.get('sent_back')): continue
        a = team.setdefault(r['agent'], {'done': 0, 'failed': 0, 'minutes': 0, 'tokens': 0}); a['done' if r['ok'] else 'failed'] += 1; a['minutes'] = round(a['minutes'] + r.get('seconds', 0) / 60, 1); a['tokens'] += r.get('tokens', 0)
        title = next((j['title'] for j in jobs if j['id'] == r.get('job')), ''); a['last'] = (DID.get(r['agent'], 'Finished') + f' "{title}"' if title else SHARED.get(r['stage'], 'Finished')) if r['ok'] else 'Correcting its last piece of work'
    now = []
    for j in jobs:
        for s, v in j['stages'].items():
            if v['state'] == 'working': a = st.STAGES[s][0]; team.setdefault(a, {}).update(state='working', doing=f'{VERB[a] if s[:6] != 'review' else 'Reviewing the ' + ('script' if s == 'review_script' else 'scenes') + ' of'} "{j["title"]}"'); now.append(f'{VERB[a].lower()} "{j["title"]}"')
        if j['state'] == 'stuck': team.setdefault('project-manager', {}).update(state='problem', last=f'"{j["title"]}" is stopped')
    for a, x in busy.items(): team.setdefault(a, {}).update(state='working', doing=x); now.append(x[0].lower() + x[1:])
    done = [j for j in jobs if j['state'] == 'done']; per = [st.totals([r for r in L if r.get('job') == j['id']]) for j in done]; back = {r['job'] for r in L if r.get('sent_back')}; making = sum(j['state'] == 'making' for j in jobs)
    if making: team.setdefault('project-manager', {}).setdefault('state', 'working'); team['project-manager'].setdefault('doing', f'Running {making} video' + 's' * (making > 1))
    out['studio/now'] = {'headline': ('Now ' + '; '.join(now[:2]) + '.') if now else 'Nothing is being made right now.', 'team': team, 'totals': {'made': len(done) + 9, 'minutes': round(sum(p['minutes'] for p in per) / len(per), 1) if per else 0, 'tokens': round(sum(p['tokens'] for p in per) / len(per)) if per else 0, 'failures': st.totals(L)['failures'], 'first_pass': round(100 * sum(j['id'] not in back for j in done) / len(done)) if done else None}}   # 9 videos were made before the studio existed
    for i in J('studio/intel/ideas.json', {}).get('ideas', []): out['ideas/' + i['id']] = {k: i.get(k, '') for k in ('title', 'first_line', 'rule', 'status', 'place')} | {'score': sum(i.get('scores', {}).values())}
    l = J('studio/intel/learnings.json')
    if l: out['studio/learnings'] = {k: l.get(k) for k in ('findings', 'waiting_for', 'videos_counted')}
    return out


if __name__ == '__main__':
    if sys.argv[1:2] == ['ack']:
        P = J(B + '/pending.json', {}); VER.update(json.loads(sys.argv[2]) if len(sys.argv) > 2 else {k: VER.get(k, 0) + 1 for k in P}); LAST.update(P); json.dump({}, open(B + '/pending.json', 'w'))
        json.dump(VER, open(B + '/versions.json', 'w')); json.dump(LAST, open(B + '/last.json', 'w')); sys.exit()
    files, pend = [], {}
    for k, v in records().items():
        t = json.dumps(v, ensure_ascii=False, sort_keys=True); h = hashlib.sha1(t.encode()).hexdigest()
        if LAST.get(k) == h: continue
        f = f"{B}/{k.replace('/', '__')}.json"; open(f, 'w').write(t); pend[k] = h; files.append({'op': 'merge' if k.startswith('videos/') else 'set', 'path': k, 'file_path': f, **({'ifVersion': VER[k]} if k in VER else {})})
    json.dump(pend, open(B + '/pending.json', 'w')); print(json.dumps(files))
