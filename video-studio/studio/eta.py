#!/usr/bin/env python3
"""When will each video be ready? Plays the rest of the production line forward, with one recording and one final render at a time.
Minutes per stage are the middle value of what passed before (studio/ledger.jsonl), with GUESS as one extra sample until there are 5."""
import datetime, os, statistics, sys, time
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import studio as st
GUESS = {'script': 4, 'facts': 3, 'review_script': 3, 'approval': 0, 'direction': 6, 'voice': 25, 'art': 40, 'review_art': 5, 'animation': 45, 'edit': 15, 'qc': 12, 'release': 3}
ONE_AT_A_TIME = ('voice', 'edit')
SPARE = 1.15   # some work always comes back for corrections


def minutes(L=None):
    L = st.read_ledger() if L is None else L; out = {}
    for s, g in GUESS.items():
        m = [r['seconds'] / 60 for r in L if r.get('stage') == s and r.get('ok') and r.get('seconds', 0) > 20]; out[s] = statistics.median(m[-9:] + ([g] if len(m) < 5 else [])) if s != 'approval' else 0
    return out


def forecast(jobs, M, t=None):
    """{video id: seconds from now until it is finished}"""
    t = t or time.time(); end, free, J = {}, {k: 0 for k in ONE_AT_A_TIME}, sorted([j for j in jobs if j['state'] == 'making'], key=lambda j: j['created'])
    for j in J:
        for s, v in j['stages'].items():
            if v['state'] == 'passed': end[j['id'], s] = 0
            elif v['state'] == 'working':
                need = M[s] * 60; end[j['id'], s] = max(need - (t - v.get('t0', t)), need * .2, 60)
                if s in free: free[s] = max(free[s], end[j['id'], s])
    while True:
        can = [(max([end[j['id'], d] for d in st.STAGES[s][1]] or [0]), i, s, j['id']) for i, j in enumerate(J) for s in st.STAGES if (j['id'], s) not in end and all((j['id'], d) in end for d in st.STAGES[s][1])]
        if not can: break
        at, _, s, n = min(can); at = max(at, free.get(s, 0)); end[n, s] = at + M[s] * 60
        if s in free: free[s] = end[n, s]
    return {j['id']: end[j['id'], 'release'] * SPARE for j in J}


def ready_at(jobs, L=None):
    t = time.time(); return {n: datetime.datetime.fromtimestamp((t + x) // 300 * 300 + 300, datetime.timezone.utc).isoformat() for n, x in forecast(jobs, minutes(L), t).items()}


if __name__ == '__main__':
    print({k: round(v, 1) for k, v in minutes().items()}); [print(n, v) for n, v in ready_at(st.jobs()).items()]
