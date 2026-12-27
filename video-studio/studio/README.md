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

## The dashboard
A private page in the owner's Claude account called "Video studio" (find it with `list_artifacts`; its source is `studio/dashboard/index.html`). Its database is where the user and the team meet.

| Records | Written by | Meaning |
|---|---|---|
| `videos/<N>` | team | script, stages, cost, `video`, `cover`, `stills` (ids of uploaded files), `round` |
| `studio/now` | team | what every agent is doing, and totals |
| `ideas/<id>`, `studio/learnings` | team | |
| `requests/<id>` | user | an instruction: `text`, `status: new`. The team answers with `status: working` or `done`, `reply` and `replied` |
| `choices/<idea id>` | user | `want: make` or `no` |
| `decisions/<N>` | user | `status: approved`, `posted` or `back` (with `note`), `script: approved`, `rejected` or `changes`. Counts only when its `round` equals the video's |
| `metrics/<N>` | user | views, likes and so on, typed in from TikTok |
| `studio/settings` | user | `paused`, `check` (show me every script first), `max` (stop at this many unwatched videos) |

**Updating it:** `python3 studio/dashboard/sync.py` prints the changed records for `db_write_files`; after the write, `sync.py ack`. Do it at every stage change. Files are added with `upload_asset` (64 MB a call), then `db_write` merges their ids into `videos/<N>`.
Only the project manager writes to it. View counts stay there and never go into this public repository.

## One shift
1. `git fetch`, read `PROJECT_NOTES.md`. Read `studio/settings`, `requests` (new), `choices`, `decisions` and `metrics`. Save the settings to `build/board/settings.json`.
   **TikTok numbers, at most every 6 hours:** Metricool connector, read only: `getBrandSettings` for the brand, then `getAnalyticsDataByMetrics` for the last 30 days with TKPO02 (posted), 05 (caption), 06 (length), 07 (views), 08 (likes), 09 (comments), 10 (shares), 11 (reach), 13 (watched to the end), 15 (average seconds watched), 16 (share from For You). Match videos by caption, write `metrics/<N>` on the dashboard. Uploads the studio didn't make go in too, as `metrics/tt_<video id>` with a `title`. While Metricool returns nothing, a video link from the user can be looked up with the Apify tiktok-scraper (`/v1/video`) (`views`, `likes`, `comments`, `shares`, `full`, `avg_seconds`), mark matched videos as posted, and save the same to `build/metrics.json`. With 3 or more measured videos and new numbers, run `growth-analyst`; its findings go into the next idea and script briefs. Never schedule, change or post anything there without the user asking. Account names and raw counts stay out of this repository.
   **TikTok round, every 6 hours** (when `studio/intel/tiktok_seen.json` is older than that): start a `general-purpose` agent in the background with `.claude/agents/trend-researcher.md` as its brief (the trend-researcher type cannot reach the Apify tools yet; try it again in a new session), then log it with `studio.py check trends SECONDS --tokens N`. It runs even while videos are being made
2. If paused, or if `max` or more finished videos have no decision: answer new requests in one line, start nothing.
3. The user's requests, corrections and picks come first, then the best unused idea.
4. Run the line (`.claude/agents/project-manager.md`) until the video is finished. Three videos in progress at different stages, with one recording and one final render at a time.
5. Send the MP4 in the chat with its scores, have `production-optimiser` update `studio/intel/lessons.md`, add it to the dashboard, add one line to `stories/used_titles.txt` and the log in `PROJECT_NOTES.md`, commit and push.

## Nobody waits, but finishing comes first (the user's rule: fast videos and busy agents, in balance)
1. The video closest to finished always goes first. One recording or one final render at a time, at full speed.
2. Beside it, 2 to 4 agents do light work: scripts, checks, reviews, shot plans. At most 2 agents that draw previews (scene artist, animator), with `nice -n 10`.
3. If the recording or render slows to under half its usual speed, start nothing new that draws until it is done.

Recording and final renders go one at a time, so while they run, the free agents prepare the next videos: up to 3 more, each as far as a finished shot plan (script, fact check, script review, plan). A video moves up as soon as one is finished. Idea developer: whenever a new tip arrives or fewer than 8 ideas are unused. Growth analyst: whenever new numbers arrive. Don't invent work: every task must end in a file that a video or an agent uses.

## Research and tips, all the time
`trend-researcher` does one TikTok round every 6 hours (its brief holds the budget rule) and sends tips to the agents that can act on them. They use the tips in their next job and pass on what they learned to the next agent. When quality control scores the final video, its scores are added to every tip used in it, so agents can see which tips paid off. `intel/tips.json` holds them (`studio.py tip`, `tips`, `used`, `tip-drop`), at most four open per agent. Tips never change the voice or the look.

## Low token use (the user's decision, 27 December; wins over anything above that disagrees)
A video cost 1.1 to 1.9 million tokens, two thirds of it building and animating new things. So:
1. **Reuse places.** At most one new place and about five new props per video. New stories are chosen to fit the places we have.
2. **Two videos in progress, not three or more.** Finish what is started before starting an idea.
3. **Programs do the program work.** Recording, rendering, mixing and checks run as commands, with no agent.
4. **One agent for script review and fact check.** It writes both files.
5. **Cheaper model** for checking facts, trends, results, editing, voice and speed. Script, scenes, animation and final review keep the strongest one, because the user judges those.
6. **Small repairs go to a new agent** with the fault, the line numbers and the file. Don't wake one that carries a whole video in its memory.
7. **TikTok round once a day**, 2 hashtags x 6 results. Results once a day. Speed notes after every third video.
8. **Shifts every 4 hours.** An agent finishing wakes the project manager anyway. Update the dashboard when a video changes hands or is finished, not at every step.
9. **Measure it.** `studio.py costs` after each video. Goal: under 500,000 tokens. 
10. **Good enough goes out (the user's decision, wins over every older rule about scores).** The user would rather post often than post perfect videos. A finished video passes if the audio sounds good (measured) and the picture matches the words (one look at `studio/quick.sh N`). Small flaws in the picture are written in `small_things` and never sent back. No review agent for scenes or the final video. The script is still reviewed once, because the jokes carry the video; one rewrite at most.
