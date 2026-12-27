"""Turns a draft script (stories/drafts/slug.md) into a story file: draft_to_story.py slug DATE_slug   Sound effects and pauses are added by the voice agent."""
import json, re, sys
slug, N = sys.argv[1:3]; t = open(f'stories/drafts/{slug}.md').read()
lines = [re.match(r'\d+\.\s+(.*)', x).group(1).split(' | ')[0].strip() for x in t.split('\n') if re.match(r'\d+\.\s', x)]
g = lambda k: re.search(rf'\*\*{k}:\*\*\s*(.+)', t).group(1).strip()
d = dict(narration='natural', style='lowpoly', module=slug, music='funny', bpm=118, pace='fast', speed=1.4, tail=1.4, true_story=False, cast={}, rest=0.85, engine='qwen', takes=2,
         title=re.search(r'^# (.+)', t, re.M).group(1).strip(), post={'caption': g('Caption'), 'hashtags': g('Hashtags')}, hot=[], beats=[{'line': x} for x in lines])
json.dump(d, open(f'stories/daily/{N}.json', 'w'), indent=1, ensure_ascii=False); print(len(lines), 'lines')
