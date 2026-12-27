# The studio

One line of work, 13 roles. Each role has its own brief in `.claude/agents/`, its own deliverable, and a pass mark that code checks (`gates.py`). Nobody marks their own work as passed.

| Stage | Agent | Hands over | Checked by |
|---|---|---|---|
| shared | trend-researcher | `intel/trends.json` | dated links, 4+ sites |
| shared | idea-developer | `intel/ideas.json` | 5+ unused, none like an old one |
| script | script-writer | `stories/daily/N.json` | length, "you", swearing, no overlap |
| facts | fact-checker | `jobs/N.facts.json` | 2 sources per claim, originality, safety |
| approval | the user, or automatic when "Check scripts first" is off | | |
| direction | creative-director | `jobs/N.shots.json` | a picture for every line, regulars, places |
| voice | voice-audio | `build/N/*.wav`, `timeline.json` | words heard, pace, silence, melody |
| art | scene-artist (image generation) | scene file, `build/N/stills.jpg` | every place drawn, light, regular cast |
| animation | animator (video generation) | scene file, preview sheets | one scene per line, cut rate |
| edit | video-editor | MP4, dashboard copy, cover | size, sound, black or frozen pictures |
| qc | quality-control | `jobs/N.qc.json` | watched this exact file, scores of 7+ |
| release | the user | posted by the user | |
| shared | growth-analyst | `intel/learnings.json` | 3+ videos and a number per finding |
| shared | production-optimiser | `intel/improvements.json` | measured before and after |
| all | project-manager | the plan and the dashboard | `studio.py status`, `costs` |

`python3 studio/studio.py --help` lists the commands. `bible.json` holds what never changes (voice, look, cast). `measure.py` measures any video, ours or a reference. `ledger.jsonl` logs every attempt: minutes, tokens, failures.

## Outside services
None are needed to make a video: voice, pictures, music and rendering all run in this machine, at no cost per video. Each video does use Claude plan allowance (the ledger counts tokens).

## Always needs the user
Posting, spending money, connecting an account, changing the voice or the look.
