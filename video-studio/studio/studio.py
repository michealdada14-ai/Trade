#!/usr/bin/env python3
"""The studio's production line. Holds every video's stage, checks each deliverable before the next agent gets it, and logs time, tokens and failures.

  studio.py new SLUG "Title" [--idea ID] [--request ID] [--true]   start a video
  studio.py next [--json]                    what can be worked on now, by which agent, with which files
  studio.py start JOB STAGE                  an agent picks a stage up
  studio.py finish JOB STAGE [--tokens N]    hand in: runs that stage's checks, then passes it on or fails it
  studio.py tokens JOB|- STAGE N             adds the token count when it arrives after the work
  studio.py stop JOB STAGE                   its agent is not running any more, so stop showing it as working
  studio.py back JOB STAGE "reason" [--review review_script|review_art|qc]          send a video back to an earlier stage (quality control does this)
  studio.py approve JOB script|release [--by user|auto]     studio.py drop JOB "reason"
  studio.py log STAGE SECONDS [--tokens N] [--ok 0|1] [--note ..]   work that belongs to no single video (trends, ideas, analytics)
  studio.py check trends|ideas|growth|optimise [SECONDS] [--tokens N]   the same for shared work: checks the file and logs it
  studio.py busy AGENT ["what it is doing"]    shown on the dashboard until called again without a text
  studio.py tip FROM TO "what to do" "evidence" [--after ID]   one agent passes a finding on to another (--after: what it learned from tip ID)
  studio.py tips AGENT                       the open tips for an agent, newest first
  studio.py used ID JOB "what I did with it"   |   tip-drop ID "why"     closes the loop: final scores are added to used tips by themselves
  studio.py sha FILE | status | costs            (the dashboard itself: studio/dashboard/sync.py)
"""
import argparse, datetime, json, os, sys, time
HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.dirname(HERE); sys.path.insert(0, HERE); os.chdir(ROOT)
JOBS, LEDGER = HERE + '/jobs', HERE + '/ledger.jsonl'
# stage: (agent, what must be finished first, what it hands over)
STAGES = {
    'script': ('script-writer', [], ['stories/daily/{N}.json']),
    'facts': ('fact-checker', ['script'], ['studio/jobs/{N}.facts.json']),
    'review_script': ('quality-control', ['script'], ['studio/jobs/{N}.review_script.json']),
    'approval': ('you', ['facts', 'review_script'], []),
    'direction': ('creative-director', ['approval'], ['studio/jobs/{N}.shots.json']),
    'voice': ('voice-audio', ['approval'], ['build/{N}/voice.wav', 'build/{N}/timeline.json', 'build/{N}/music.wav', 'build/{N}/sfx.wav']),
    'art': ('scene-artist', ['direction'], ['renderer/lowpoly/stories/{M}.js', 'build/{N}/stills.jpg']),
    'review_art': ('quality-control', ['art'], ['studio/jobs/{N}.review_art.json']),
    'animation': ('animator', ['review_art', 'voice'], ['renderer/lowpoly/stories/{M}.js', 'build/{N}/shots1.jpg']),
    'edit': ('video-editor', ['animation'], ['output/{N}.mp4', 'output/web/{N}.mp4', 'output/web/{N}.jpg']),
    'qc': ('quality-control', ['edit'], ['studio/jobs/{N}.qc.json']),
    'release': ('you', ['qc'], []),
}
LIMIT = 3   # failed checks in a row at one stage before the video is parked
MAX_BACK = 2   # how often each review may send work back
IN_PROGRESS = 3   # videos in production at the same time
now = lambda: datetime.datetime.now(datetime.timezone.utc).isoformat(timespec='seconds')
path = lambda n: f'{JOBS}/{n}.json'


def load(n):
    hits = [f[:-5] for f in sorted(os.listdir(JOBS)) if f.endswith('.json') and f.count('.') == 1 and (f[:-5] == n or f[11:-5] == n)]
    if not hits: sys.exit(f'no video called {n}')
    return json.load(open(path(hits[-1])))


def save(j): j['updated'] = now(); json.dump(j, open(path(j['id']), 'w'), indent=1, ensure_ascii=False)
def jobs(): return [json.load(open(f'{JOBS}/{f}')) for f in sorted(os.listdir(JOBS)) if f.endswith('.json') and f.count('.') == 1]
def ledger(**k): open(LEDGER, 'a').write(json.dumps({'at': now(), **k}, ensure_ascii=False) + '\n')
def read_ledger(): return [json.loads(x) for x in open(LEDGER)] if os.path.exists(LEDGER) else []
def files(j, s): return [f.format(N=j['id'], M=j['slug']) for f in STAGES[s][2]]


def downstream(s):
    out, grew = {s}, True
    while grew:
        more = {k for k, v in STAGES.items() if set(v[1]) & out} | out; grew = more != out; out = more
    return [k for k in STAGES if k in out]


def ready(j):
    if j['state'] != 'making': return []
    return [s for s, v in STAGES.items() if j['stages'][s]['state'] in ('waiting', 'failed') and all(j['stages'][d]['state'] == 'passed' for d in v[1])]


def cmd_new(a):
    n = f'{datetime.date.today()}_{a.slug}'
    if os.path.exists(path(n)): sys.exit(f'{n} exists')
    j = {'id': n, 'slug': a.slug, 'title': a.title, 'state': 'making', 'true_story': a.true, 'idea': a.idea, 'request': a.request, 'created': now(), 'stages': {s: {'state': 'waiting', 'tries': 0} for s in STAGES}, 'notes': []}
    save(j); print(n)


def cmd_next(a):
    out = []
    for j in jobs():
        for s in ready(j):
            who = STAGES[s][0]; need = [f for d in STAGES[s][1] for f in files(j, d)]
            out.append({'job': j['id'], 'stage': s, 'agent': who, 'reads': need, 'hands_over': files(j, s), 'try': j['stages'][s]['tries'] + 1, 'fix': j['stages'][s].get('why', [])})
        for s, x in j['stages'].items():
            if x['state'] == 'working': out.append({'job': j['id'], 'stage': s, 'agent': STAGES[s][0], 'already': 'working since ' + x['since']})
    print(json.dumps(out, indent=1, ensure_ascii=False) if a.json else '\n'.join(f"{o['job']}  {o['stage']:<10} {o['agent']:<18} {o.get('already') or 'try ' + str(o['try'])}" + ''.join(f'\n     fix: {f}' for f in o.get('fix', [])) for o in out) or 'nothing to do')


def cmd_start(a):
    j = load(a.job); x = j['stages'][a.stage]
    if a.stage not in ready(j): sys.exit(f'{a.stage} cannot start: it is {x["state"]}, and needs {STAGES[a.stage][1]}')
    mine = set(files(j, a.stage)); clash = [f'{o["id"]} {s}' for o in jobs() for s, v in o['stages'].items() if v['state'] == 'working' and mine & set(files(o, s))]
    if clash: sys.exit(f'{clash[0]} is writing the same file: wait for it')
    x.update(state='working', since=now(), t0=time.time(), tries=x['tries'] + 1); save(j); print(f'{j["id"]} {a.stage}: working, try {x["tries"]}')


def cmd_finish(a):
    import gates
    j = load(a.job); x = j['stages'][a.stage]
    if x['state'] != 'working': sys.exit(f'{a.stage} was not started')
    miss = [f for f in files(j, a.stage) if not os.path.exists(f)]
    bad, facts = (['missing ' + f for f in miss], {}) if miss else getattr(gates, a.stage)(j)
    secs = round(time.time() - x.pop('t0')); x.pop('since', None); x['seconds'] = x.get('seconds', 0) + secs; x['tokens'] = x.get('tokens', 0) + a.tokens; x['measured'] = facts
    if a.note: x['note'] = a.note
    x['state'] = 'failed' if bad else 'passed'; x['why'] = bad
    ledger(job=j['id'], stage=a.stage, agent=STAGES[a.stage][0], attempt=x['tries'], seconds=secs, tokens=a.tokens, ok=not bad, why=bad)
    if a.stage == 'qc': tip_scores(j)
    if a.stage == 'qc' and not bad: j['state'], j['finished'] = 'done', now()   # it goes to the user; releasing it is their decision
    if bad and x['tries'] >= LIMIT: j['state'] = 'stuck'; j['notes'].append(f'{a.stage} failed {x["tries"]} times: {bad[0]}')
    save(j); print(json.dumps({'passed': not bad, 'problems': bad, 'measured': facts}, indent=1, ensure_ascii=False)); sys.exit(1 if bad else 0)


def cmd_stop(a):
    """the agent is no longer running (usage limit, crash): the dashboard must not say Working. Its files stay"""
    j = load(a.job); x = j['stages'][a.stage]
    if x['state'] != 'working': sys.exit('not working')
    x['seconds'] = x.get('seconds', 0) + round(time.time() - x.pop('t0')); x.pop('since', None); x.update(state='waiting', tries=x['tries'] - 1); save(j); print('stopped')


def cmd_tokens(a):
    """an agent's token count often arrives after its work was handed in: puts it on that stage's last entry"""
    L = read_ledger(); r = [x for x in L if x['stage'] == a.stage and (x.get('job') or '-') == a.job][-1]; add = a.n - r['tokens']; r['tokens'] = a.n; open(LEDGER, 'w').write(''.join(json.dumps(x, ensure_ascii=False) + '\n' for x in L))
    if a.job != '-': j = load(a.job); j['stages'][a.stage]['tokens'] = j['stages'][a.stage].get('tokens', 0) + add; save(j)


def cmd_back(a):
    j = load(a.job); j['notes'].append(f'back to {a.stage}: {a.reason}'); j['state'] = 'making'
    if a.by == 'user': j['round'] = j.get('round', 1) + 1; j['stages'][a.stage]['tries'] = 0   # a new version of a finished video: the user judges it again
    ledger(job=j['id'], stage=a.stage, agent='quality-control' if a.by == 'qc' else 'user', sent_back=True, ok=False, seconds=0, tokens=0, why=[a.reason])
    for s in downstream(a.stage): j['stages'][s].update(state='waiting', why=[a.reason] if s == a.stage else [])
    j['stages'][a.stage]['tries'] = 0
    if a.by == 'qc':
        c = j.setdefault('sent_back', {}); c[a.review] = c.get(a.review, 0) + 1
        if c[a.review] > MAX_BACK: j['state'] = 'stuck'; j['notes'].append(f'{a.review} sent it back more than {MAX_BACK} times')
    save(j); print('will be redone:', ', '.join(downstream(a.stage)))


def cmd_approve(a):
    j = load(a.job); s = {'script': 'approval', 'release': 'release'}[a.what]
    if s not in ready(j) and not (s == 'release' and j['state'] == 'done'): sys.exit(f'not ready for that: {j["stages"][s]["state"]}')
    j['stages'][s].update(state='passed', by=a.by)
    save(j); print(j['id'], a.what, 'approved by', a.by)


def cmd_drop(a): j = load(a.job); j['state'] = 'dropped'; j['notes'].append(a.reason); save(j); print('dropped', j['id'])
def cmd_log(a): ledger(job=None, stage=a.stage, agent=a.stage, attempt=1, seconds=a.seconds, tokens=a.tokens, ok=bool(a.ok), why=[a.note] if a.note else [])


def cmd_check(a):
    import gates
    bad, facts = getattr(gates, a.what)()
    if a.seconds: ledger(job=None, stage=a.what, agent={'trends': 'trend-researcher', 'ideas': 'idea-developer', 'growth': 'growth-analyst', 'optimise': 'production-optimiser'}[a.what], attempt=1, seconds=a.seconds, tokens=a.tokens, ok=not bad, why=bad)
    print(json.dumps({'passed': not bad, 'problems': bad, 'measured': facts}, indent=1, ensure_ascii=False)); sys.exit(1 if bad else 0)


def cmd_sha(a):
    import gates; print(gates.sha(a.file))


def totals(rows): return {'minutes': round(sum(r.get('seconds', 0) for r in rows) / 60, 1), 'tokens': sum(r.get('tokens', 0) for r in rows), 'failures': sum(not r['ok'] for r in rows), 'paid_apis': 0}


def cmd_costs(a):
    L = read_ledger(); by = {}
    for r in L: by.setdefault(r['stage'], []).append(r)
    for s, rows in by.items(): t = totals(rows); print(f"{s:<11} runs {len(rows):>3}  avg {t['minutes'] / len(rows):5.1f} min  tokens {t['tokens']:>9,}  failures {t['failures']}")
    print('all', totals(L))


def cmd_status(a):
    for j in jobs(): print(f"{j['id']:<34} {j['state']:<8} " + ' '.join({'passed': '+', 'working': '>', 'failed': 'x', 'waiting': '.'}[v['state']] + k for k, v in j['stages'].items()))


class Tips:
    """what agents tell each other. Locked, because several agents write at the same time"""
    F = HERE + '/intel/tips.json'
    def __enter__(s):
        import fcntl
        s.k = open('/tmp/studio_tips.lock', 'w'); fcntl.flock(s.k, fcntl.LOCK_EX); s.d = json.load(open(s.F)) if os.path.exists(s.F) else []; return s.d
    def __exit__(s, kind, *_):
        if kind is None: json.dump(s.d, open(s.F, 'w'), indent=1, ensure_ascii=False)
        s.k.close()


AGENTS = {v[0] for v in STAGES.values()} - {'you'} | {'trend-researcher', 'idea-developer', 'growth-analyst', 'production-optimiser', 'project-manager'}
OPEN_TIPS = 4   # per agent: more would cost tokens and nobody can follow ten rules at once


def cmd_tip(a):
    for w in (a.sender, a.to):
        if w not in AGENTS: sys.exit(f'no agent called {w}. Agents: {", ".join(sorted(AGENTS))}')
    if a.sender == a.to: sys.exit('a tip goes to another agent')
    if len(a.do) > 240 or len(a.why) > 240: sys.exit('240 characters at most for each part')
    with Tips() as T:
        if a.after and not any(t['id'] == a.after for t in T): sys.exit(f'no tip {a.after}')
        n = max([int(t['id'][1:]) for t in T] or [0]) + 1
        T.append({'id': f't{n}', 'at': now(), 'from': a.sender, 'to': a.to, 'do': a.do, 'why': a.why, 'after': a.after, 'state': 'open', 'used': []})
        mine = [t for t in T if t['to'] == a.to and t['state'] == 'open']
        for t in mine[:-OPEN_TIPS]: t['state'] = 'replaced'
    print(f't{n}')


def cmd_tips(a):
    if a.agent not in AGENTS: sys.exit(f'no agent called {a.agent}')
    with Tips() as T: out = [t for t in T if t['to'] == a.agent and t['state'] == 'open'][::-1]
    for t in out: print(f"{t['id']} from {t['from']}: {t['do']}\n   why: {t['why']}" + ''.join(f"\n   {u['job']}: {u['did']}" + (f", final scores {u['scores']}" if u.get('scores') else '') for u in t['used'][-2:]))
    if not out: print('no open tips')


def cmd_used(a):
    j = load(a.job)
    with Tips() as T:
        t = next((t for t in T if t['id'] == a.id), None) or sys.exit(f'no tip {a.id}')
        t['used'] = [u for u in t['used'] if u['job'] != j['id']] + [{'job': j['id'], 'did': a.did}]
    print('noted')


def cmd_tip_drop(a):
    with Tips() as T:
        t = next((t for t in T if t['id'] == a.id), None) or sys.exit(f'no tip {a.id}')
        t.update(state='dropped', dropped=a.why)
    print('dropped')


def tip_scores(j):
    f = f'{JOBS}/{j["id"]}.qc.json'; sc = json.load(open(f)).get('scores') if os.path.exists(f) else None
    if sc and os.path.exists(Tips.F):
        with Tips() as T:
            for t in T:
                for u in t['used']:
                    if u['job'] == j['id']: u['scores'] = sc


def cmd_busy(a):
    """shared work has no video, so it says here what it is doing (shown on the dashboard)"""
    f = 'build/board/busy.json'; os.makedirs('build/board', exist_ok=True); b = json.load(open(f)) if os.path.exists(f) else {}
    if a.doing: b[a.agent] = a.doing
    else: b.pop(a.agent, None)
    json.dump(b, open(f, 'w'))


if __name__ == '__main__':
    p = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter); q = p.add_subparsers(dest='cmd', required=True)
    x = q.add_parser('new'); x.add_argument('slug'); x.add_argument('title'); x.add_argument('--idea'); x.add_argument('--request'); x.add_argument('--true', action='store_true')
    x = q.add_parser('next'); x.add_argument('--json', action='store_true')
    x = q.add_parser('start'); x.add_argument('job'); x.add_argument('stage', choices=list(STAGES))
    x = q.add_parser('finish'); x.add_argument('job'); x.add_argument('stage', choices=list(STAGES)); x.add_argument('--tokens', type=int, default=0); x.add_argument('--note')
    x = q.add_parser('tokens'); x.add_argument('job'); x.add_argument('stage'); x.add_argument('n', type=int)
    x = q.add_parser('back'); x.add_argument('job'); x.add_argument('stage', choices=list(STAGES)); x.add_argument('reason'); x.add_argument('--by', default='qc', choices=['qc', 'user']); x.add_argument('--review', default='qc', choices=['review_script', 'review_art', 'qc'])
    x = q.add_parser('stop'); x.add_argument('job'); x.add_argument('stage')
    x = q.add_parser('approve'); x.add_argument('job'); x.add_argument('what', choices=['script', 'release']); x.add_argument('--by', default='auto')
    x = q.add_parser('drop'); x.add_argument('job'); x.add_argument('reason')
    x = q.add_parser('log'); x.add_argument('stage'); x.add_argument('seconds', type=float); x.add_argument('--tokens', type=int, default=0); x.add_argument('--ok', type=int, default=1); x.add_argument('--note')
    x = q.add_parser('check'); x.add_argument('what', choices=['trends', 'ideas', 'growth', 'optimise']); x.add_argument('seconds', type=float, nargs='?', default=0); x.add_argument('--tokens', type=int, default=0)
    x = q.add_parser('sha'); x.add_argument('file')
    x = q.add_parser('tip'); x.add_argument('sender'); x.add_argument('to'); x.add_argument('do'); x.add_argument('why'); x.add_argument('--after')
    x = q.add_parser('tips'); x.add_argument('agent')
    x = q.add_parser('used'); x.add_argument('id'); x.add_argument('job'); x.add_argument('did')
    x = q.add_parser('tip-drop'); x.add_argument('id'); x.add_argument('why')
    x = q.add_parser('busy'); x.add_argument('agent'); x.add_argument('doing', nargs='?')
    for c in ('status', 'costs'): q.add_parser(c)
    a = p.parse_args(); globals()['cmd_' + a.cmd.replace('-', '_')](a)
