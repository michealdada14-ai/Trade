# The studio: most good videos for the fewest tokens

The user would rather post often than post perfect videos. Two agents write and build; programs and one quick look do the rest.

| Step | Who | Tokens |
|---|---|---|
| 1. script | `script-writer`: three scripts per run, from `intel/ideas.json` or the user's request | ~15,000 a video |
| 2. voice | `studio/line.sh voice N ...` | 0 |
| 3. build | `video-maker`: scenes and acting in one go, at most 60 KB of code, places we already have | the main cost |
| 4. edit | `studio/line.sh render N ...` | 0 |
| 5. quick check | project manager (the main chat) looks once at `build/N/quick.jpg`: do the pictures match the words? | ~3,000 |
| 6. send | MP4 with caption and hashtags, then the dashboard | |

**Rules**
- The main chat is the project manager. Briefs are three lines: video id, anything special from the user, "follow your brief".
- No reviews, reports, fact checks, shot plans or second opinions. A true story needs its sources (`gates.py`), nothing else does. Read a new script once, as the user would; replace it only if it isn't funny or isn't safe to post.
- Small flaws in the picture never go back. Send a video back only if the sound is bad or the picture doesn't match the words, once, to a new agent with just the lines to fix. Unchanged lines are not rendered again.
- Two videos in the making: one being built while the next one records.
- Nothing runs on a timer except the shift below. Trends (Apify, free credit only) and results (Metricool, read only) are read by the main chat when new scripts are due, at most once a week: a few lines into `intel/ideas.json` and `intel/learnings.json`.
- Goal: under 300,000 tokens a video. `studio.py costs` shows it; put an agent's count in with `studio.py tokens JOB STAGE N`.

- Ideas the user picked on the dashboard have status `wanted` in `intel/ideas.json`: make those before anything else, dated ones first.

**Quick check:** write `jobs/N.qc.json` with `file_sha` (`studio.py sha output/N.mp4`), `picture_matches_words` (true, or false and `wrong`) and `small_things`, then `studio.py start N qc` and `finish N qc`, which also measures the sound. If it passes, send it.

**After sending:** a line in `stories/used_titles.txt` and in the log of `PROJECT_NOTES.md`, commit, push, dashboard.

**Shift** (switched off 27 Dec at the user's request; was every 4 hours, only to restart what stopped): `studio.py next`; restart or `studio.py stop` anything marked working that isn't running; look at the dashboard's `studio/settings`, `requests`, `choices` and `decisions`; go on. Paused, or as many unwatched videos as `max` allows: start nothing new.

**Always needs the user:** posting, spending money, connecting accounts, changing the voice (Qwen, voice 1) or adding an art style (A and B alternate, see `HANDOVER.md`).

## The dashboard
Private page "Video studio" (`list_artifacts`). The live page is newer than `dashboard/index.html`: change it with `edit_version`. Update it when a video is finished or changes hands: `python3 studio/dashboard/sync.py` prints the files for `db_write_files`; after the write, `sync.py ack`. Finished videos: `upload_asset` for the MP4 and cover in `output/web/`, then put the two ids in `videos/<N>` as `video` and `cover`.
The team writes `videos`, `studio`, `ideas`. The user writes `requests` (answer with `status`, `reply`), `choices`, `decisions` (`approved`, `posted`, `back` with a `note`), `metrics` and `studio/settings` (`paused`, `max`). View counts stay there and never go into this public repository.
