#!/usr/bin/env python3
"""What already exists to build with, on one page: python3 studio/catalog.py [story ...]
Names and arguments of everything the shared files export, then of the named stories. Read this instead of the whole files, then open only what you will use."""
import os, re, sys
R = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), 'renderer', 'lowpoly')


def args(s):
    """the text inside the first pair of brackets, or '' when it is not a function"""
    if not s.startswith('('): return ''
    d = 0
    for i, ch in enumerate(s):
        d += ch in '([{'; d -= ch in ')]}'
        if not d: break
    return re.sub(r'\s+', ' ', s[:i + 1]) if s[i + 1:].lstrip().startswith(('=>', '{')) else ''


def names(f):
    out = []
    for l in open(f):
        m = re.match(r'(?:let \w+; )?export (?:function|const|class) (\w+)(?: = )?(.*)', l)
        if m and m[1] not in ('cast', 'stills', 'beats', 'build'): out.append(m[1] + args(m[2].lstrip()))
    return out


def places(f): return sorted(set(re.findall(r"addSet\(['\"]([\w-]+)['\"]", open(f).read())))


if __name__ == '__main__':
    for f in ['kit', 'stage', 'places', 'people', 'cast']: print(f'{f}.js: ' + ', '.join(names(f'{R}/{f}.js')))
    for s in sys.argv[1:]: f = f'{R}/stories/{s}.js'; print(f'stories/{s}.js: ' + ', '.join(names(f)) + '\n  places: ' + ', '.join(places(f)))
