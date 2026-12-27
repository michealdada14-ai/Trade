# Handover: video studio (27 Dec 2026)

Makes funny vertical 3D story videos for the user to post on TikTok. Everything is in `video-studio/`, on branch `claude/intelligent-noether-kmfaa0`. Read `CLAUDE.md` and `video-studio/PROJECT_NOTES.md` first.

## Dashboard
A private Claude artifact called "Video studio". It shows finished videos with Download buttons, captions, posted/not posted, ideas to pick, current work and TikTok results.
- Nothing runs locally. The page is `studio/dashboard/index.html`; read the live version before republishing.
- To refresh it: run `studio/dashboard/sync.py`, write the files it lists to the artifact's database, then run it again with `ack`. New videos and covers are uploaded as assets first, and their ids go in that video's record.

## Key files (in `video-studio/`)
- `studio/README.md`: the whole workflow on one page.
- `studio/studio.py`: jobs, stages, token log, what is next.
- `studio/gates.py`: automatic checks per stage.
- `studio/line.sh`: records voices and renders.
- `setup.sh`: installs the voice engine on a new machine.
- `pipeline/natural.py`, `audio.py`, `mux.sh`: voice, music and effects, final mix.
- `renderer/lowpoly/`: `people.js` characters, `stage.js` props, cameras and evening light, `main.js` captions and blur, `places.js` sets, `stories/` one file per video.
- `stories/daily/`: scripts. `stories/used_titles.txt`: finished stories.
- `studio/intel/ideas.json`: ideas; `wanted` means the user picked it.
- `.claude/agents/script-writer.md` and `video-maker.md` (repo root): the only two agents.

## Decisions and why
- Two agents instead of 13, and one quick look per video: the user found the checking slow and expensive. Target: under 300k tokens a video.
- Voice 1 (Qwen engine): user approved. Do not change it.
- New "geeked" style: requested 27 Dec from a reference clip. Big heads, heavy eyelids, evening light, short phrase captions, relaxed pace. Characters and jokes must be our own.
- "Voyage Voyage" plays in the background, never too loud. TikTok may mute it; adding the sound in TikTok at about 10% is the fallback.
- Send each finished video in chat straight away; the user saves it to their phone from there.
- The user posts. Never post, spend money or connect accounts without them.

## Works
- The full line from script to finished video; `empty_plate` was sent today, the last in the old look.
- The new look, in test stills only.
- Metricool (read-only results) and the "Apify tiktok new" connector, last time they were used.
- A scheduled task that continues production every four hours.

## Broken or unproven
- No video in the new style has been finished. Its pace, captions in motion and song level are untested.
- Dragging videos to TikTok does not work (it passes the cover image), so it was removed.
- `build/` is not in git: recordings, renders and `build/song.wav` vanish with the machine. Without the song file, our own music plays; ask the user for the clip again.

## Next
1. `geeked_supermarket`: at the time of writing, its voice was recording and its scenes were being built. Then render, listen to the song level, look once and send.
2. `not_new_year_yet` must go out before 31 December. Its script, `shotgun` and `guest_towel` are written and queued for recording.
3. `dads_breath` is recorded and needs scenes.
4. Seven `wanted` ideas need scripts. Plan: use the new style from here on.

## Mistakes to avoid
- Editing `studio/line.sh` while it runs: it broke the end of a render command today.
- Starting a second render or recording; the machine handles one heavy job at a time.
- Putting sound effects over words: the voice check fails.
- Censoring swears in scripts. Write them in full; captions censor them.
- Over-checking, long messages and step-by-step updates.
- Resuming the six unrendered stories from the stopped 10-video batch.
- Committing MP4s, the song, keys, personal details or private chat text: the repository is public.
- Leaving work unpushed.
