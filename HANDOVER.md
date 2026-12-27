# Handover: video studio

**Goal: as many good videos as possible for as few tokens as possible.** This page is enough to start. Don't read other files until a step names them, and skip `PROJECT_HISTORY.md`.

**Status (27 Dec 2026): a new chat has taken over production;** `studio/studio.py next` shows what it has started (two style A scripts so far: `geeked_new_year`, `geeked_sample`). Only one chat makes videos at a time. Last video sent by the old chat: `geeked_supermarket`, the first in style A (below); their opinion on it is not in yet.

## Start
1. Work on branch `claude/intelligent-noether-kmfaa0`. `main` is old: its setup lacks voice 1.
2. If `video-studio/models/qwen/CustomVoice/ready` is missing, run `video-studio/setup.sh` from this branch, in the background. It is a big download and needs huggingface.co, allowed in the "Trade (video studio)" environment.
3. If `video-studio/build/song.wav` is missing, ask the user once for the Voyage Voyage clip, then run `pipeline/song.py` on it. Its defaults fit their screen recording. Without it our own music plays, so don't wait.
4. Run `studio/studio.py next` to see what is waiting.

## Voice 1 (approved, never change it)
- Qwen3-TTS 1.7B CustomVoice, speaker "Ryan". Free, runs on this machine, no key or account.
- Exact voice, version and speaking style are fixed in `pipeline/qwen_say.py` and `setup.sh`. Don't edit the style text.
- A story uses it with `"engine": "qwen"` and `"narration": "natural"`.
- Rejected as robotic: Chatterbox, Kokoro, `narrator.wav`. `setup.sh` now skips them. If disk is short, `models/chatterbox`, `models/cbenv` and the Kokoro files are not needed.

## Making a video (paths from `video-studio/`, N = date_name)
| Step | How | Tokens |
|---|---|---|
| Script | write it yourself by copying the fields of the style's example in `stories/daily/`, or run `script-writer` for three at once | low |
| Register | `studio/studio.py new name "Title"`, then `start N script` and `finish N script` | 0 |
| Voice | `studio/line.sh voice N` in the background | 0 |
| Scenes | one `video-maker` agent, three-line brief | nearly all the cost |
| Render | `studio/line.sh render N` in the background | 0 |
| Check | look once at `build/N/quick.jpg`; do the pictures match the words? Write the qc file (see `studio/README.md`), then `start N qc`, `finish N qc` | low |
| Send | `output/web/N.mp4` in chat with title, caption and hashtags | 0 |
| Record | line in `stories/used_titles.txt` and the log in `PROJECT_NOTES.md`, dashboard, commit, push | low |

## Spending less
Measured agent tokens, main chat not included: `empty_plate` 453,000 in the old way; `geeked_supermarket` 186,000, all of it scenes.
- **Reuse the place.** A second story in the supermarket needs no new set: it is exported at the top of `renderer/lowpoly/stories/geeked_supermarket.js`. Plan two or three stories per place, with new jokes each time, and alternate them with the other style.
- Start the video-maker after the voice is recorded, so it checks its pictures once instead of twice.
- One agent per job, no reviewers. Small flaws ship. Redo something only if the sound is bad or a picture contradicts the words.
- While one video is being built, record the next. Recording and rendering are free but share one machine, so one render at a time.
- Wait for background jobs to report; don't keep checking them.
- Start a fresh chat every few videos: a long chat makes every step cost more.
- Short messages: only when a video is ready or something needs the user.

## The lead's race: switch every video
The user asked for this on 27 Dec. Every story has `"lead"`: `white`, `black`, `south_asian`, `east_asian` or `latino`, in that order, round and round, whatever the style. It recolours "you" and the family (`LEADS` in `renderer/lowpoly/cast.js`); everyone else stays mixed. Scripts never mention it. Add it to every log line.

## Art styles: switch every other video
The user wants a mix, not one style. Look at the last line of the log in `PROJECT_NOTES.md` and use the other style next. If the user asks for one, use that.

| | A: Evening | B: Bright |
|---|---|---|
| Look | big heads, heavy eyelids, dusk light, blurred background | normal proportions, dot eyes, sunny colours |
| Story | "You're so fucking geeked at [place] that...", one small want, mix-ups, you were the important person all along; relaxed, British | a tiny everyday problem, a stupid rule, one size bigger every line; fast, deadpan |
| Settings | `"look": "dusk"`, `"pace": "easy"`, `"song": "song.wav"` | leave out `look`, `song` and `pace: easy` |
| Captions | two or three words at a time | one word at a time |
| Copy from | `geeked_supermarket` | `fake_nap`, `hot_plate` |
| Places ready | supermarket | house, street, office, restaurant, snowy street, beach |

- Both use voice 1, 190 to 260 words, and our own characters and jokes.
- Voyage Voyage goes with A, never too loud: about 17 dB under the voice.
- Tell each agent which style in its brief. Add the style, A or B, to every log line.
- A new style C is welcome if the user sends a reference: add it as another `look` in `renderer/lowpoly/`, show them one test picture first, then add a column here. Never change A or B to make it.

## Waiting
- Scripts written, all style B: `not_new_year_yet` (post before 31 December), `shotgun`, `guest_towel`. `dads_breath` was recorded, but recordings don't survive a new machine.
- Ideas the user picked, status `wanted` in `studio/intel/ideas.json`: `one_penny_over`, `steps_dog`, `towel_law`, `can_you`, `quiet_car`, `the_bouquet`, `mom_packed_it`.

## Dashboard
Private artifact "Video studio" (find it with `list_artifacts`): videos to download, captions, posted or not, ideas, results. Nothing to run locally. Update it only when a video is finished; the steps are in `studio/README.md`. The user also saves videos from chat (Share, Save Video). Dragging videos to TikTok can't work.

## Other connections
- Metricool: TikTok results, read only.
- "Apify tiktok new": trends. Free credit only, at most once a week.
- The four-hourly automatic task is off. Turn it on only if the user asks.

## Key files
- `studio/gates.py`: automatic checks. `pipeline/natural.py`: pace and word timing. `pipeline/audio.py`, `mux.sh`: music, effects, mix.
- `renderer/lowpoly/`: `people.js` characters, `stage.js` props and cameras, `main.js` captions and blur, `places.js` older sets.

## Mistakes to avoid
- Editing `studio/line.sh` while it is running: it breaks the job.
- Writing swears with stars in a script. Write them in full; captions censor them.
- Sound effects over words: the voice check refuses them.
- Noise before the first word: it happened once and is now cut automatically. If a video opens silent, look there first.
- Resuming the stopped 10-story batch.
- Posting, spending money or connecting accounts without the user.
- Committing MP4s, the song, keys, view counts, personal details or private chat text: the repository is public.
- Leaving work unpushed: machines are temporary.

## Message to start a new chat
"Check out the branch `claude/intelligent-noether-kmfaa0`, read HANDOVER.md, and make videos."
