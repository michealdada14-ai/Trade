# Older decisions and the full video log (no need to read this to make videos)

Working branch: `claude/intelligent-noether-kmfaa0`

## What the user has decided
- Wants finished videos to download every day without doing anything.
- Full iPhone 17 Pro screen, 1206x2622.
- Rejected: the history cartoons from 26 December, even after they were reworked as comedy ("terrible"); flat characters standing still.
- Liked ("much better now"): 3D characters with rounded shapes, real expressions and lip sync, telling a relatable, funny "you" story.
- Laughs must be real recordings, never computer-made ones.
- Narrator: the user's usual voice on a stronger engine (Chatterbox Turbo, asked for 27 Dec), and pauses must follow the punctuation. Rejected as robotic: silences of fixed length, sped-up voice, pauses that ignore punctuation.
- The voice engine downloads from huggingface.co, which the user allowed for this environment on 27 Dec.
- 27 Dec: scripts follow the user's storyteller guide (raw, funny, real swearing spoken aloud, strongest moment first, about 60 s). It is condensed in the `daily-videos` skill.
- 27 Dec: asked for as many different videos as possible, so a 10-story batch was made in the same style and voice.
- 27 Dec: the user stopped the 10-story batch after 4 videos because quality was dropping. Do not resume it or render the other 6 (wrong_escape, forgot_name, dad_directions, the_beep, volcano, cat_dog_show) unless asked. The user confirmed the reason: the voice (slow, long silences) and the jokes.
  27 Dec: the user sent a reference video for voice, animation and story. What it does is measured in the `daily-videos` skill under "The standard to hit". Next step: one new video to that standard, for approval.
  Voice: `pipeline/narrator.wav`, which the Chatterbox engine imitates, is itself computer-made, which is probably why it sounds robotic. Replacement: Qwen3-TTS 1.7B (Apache 2.0, runs here without a GPU, about 5 s of work per second of speech).
  27 Dec: the user chose voice 1 (Ryan). In a story: `"engine": "qwen"`. Settings live in `pipeline/qwen_say.py` and `brisk()` in `pipeline/natural.py`; `setup.sh` installs it.
  First video in the new style: `stories/daily/2026-12-27_fake_nap.json`, **approved by the user on 27 Dec ("perfect, keep at it")**. This is the standard for voice, jokes and look. The daily run stays on.
  27 Dec: the user asked for an agent that generates good scripts: `.claude/agents/script-writer.md`. Use it for every batch, then edit its scripts critically before recording.
- **27 Dec, the studio (latest direction):** no longer a daily batch. The user wants videos made constantly and delivered as soon as each is done, by a team of 13 agents with separate roles, outputs and checks, run from one instruction ("Create three viral TikTok videos about X"). Finished videos are reviewed as files, and failed ones go back to the right agent. One dashboard for ideas, script approval, production, previews, finished videos, posted or not posted, and results. **Most important: keep the voice and style of `fake_nap`.** How it works: `studio/README.md`; locked look and voice: `studio/bible.json`.
  27 Dec: the user wants videos made faster and fewer tokens used. No step-by-step messages: a short gist only when a video is finished or something needs the user. No extra work beyond producing videos. `production-optimiser` owns speed.
  27 Dec: the user connected Metricool (TikTok linked) for reading results. It had no videos yet minutes after connecting.
  TikTok's rules do not accept a private tool that posts to your own accounts, so the user posts from the dashboard, or through an approved service (Buffer or Metricool connector) if they choose to connect one.
  The user asked for the `watch` tool (bradautomates/claude-video) to be used for studying reference videos.
  Found on review: 8 of the 10 scripts open the same way ("This man / guy / family / dad ..."), and all share one narrator, length and joke shape. The version the user liked best so far, Called her mom, speaks to "you".
- Daily videos use the 3D comedy style (`"style": "lowpoly"`). Each one needs its JSON script and its staging `.js` file saved.
- 27 Dec: videos don't need to be perfect. If the audio sounds good and the picture matches the words, send it. Posting often matters more than small flaws.

- **27 Dec, production paused:** the user wants only `geeked_supermarket` worked on. All other videos and the four-hourly task are stopped until they say otherwise.
- **27 Dec, new content style, wins over the older look and script notes:** the user sent a clip and asked to switch to this kind of content: "You're so f*cking geeked at [place] that..." stories, big-headed characters with heavy eyelids, evening light, blurred background, captions two or three words at a time. Settings in a story file: `"look": "dusk"`, `"pace": "easy"`, `"song": "song.wav"`; first one is `stories/daily/2026-12-27_geeked_supermarket.json`. Same voice (voice 1). Our own characters and jokes, never the other creator's.
  Background song: Voyage Voyage, **never too loud**. The clip is looped in `build/song.wav`, which is only on the working machine: never commit it. If it is missing, our own music plays; ask the user for the clip again. TikTok may mute a song that is baked in; adding the sound in TikTok at about 10% is the safe way.
- **27 Dec, the newest decision, wins over everything above about agents and reviews:** the user asked for a full audit and a cheap, fast line. Two agents (`script-writer`, `video-maker`), programs for the rest, one quick look, then send. As many good videos as possible per token, no perfecting. `studio/README.md` is the whole workflow. The earlier 13 agents, tips, reviews and research rounds are gone (in git history before this commit).
- 27 Dec: the user wants to drag finished videos out of the dashboard to upload them. Dragging from the page to TikTok cannot work (browsers pass the cover picture, not the video), so every card has a Download button instead.

## Video log
| Date | Video | Script |
|---|---|---|
| 26 Dec | The Emu War | saved |
| 26 Dec | The lemon juice bank robber | saved |
| 26 Dec | The Olympic runner who took a car | saved |
| 26 Dec | The island four countries fought over | saved |
| 26 Dec | An old lady ordered a pizza from me every night | saved |
| 26 Dec | POV: you cheat at the Olympics and the winner is worse | saved |
| 26 Dec | POV: you're an island and four countries want you | saved |
| 26 Dec | Never deliver pizza to House 42 | saved |
| 26 Dec | Called her mom (boy calls his teacher "Mom"), latest version 83 s | saved |
| 27 Dec | The students who stole a rock from under the throne | saved |
| 27 Dec | Darwin almost missed his voyage because of his nose | saved |
| 27 Dec | Everyone got a $5,000 bonus, my envelope was empty | saved |
| 27 Dec | He killed off his grandma to get a Friday off, third version with the stronger voice engine | saved |
| 27 Dec | He put "Spanish" on his CV. He doesn't speak Spanish | saved |
| 27 Dec | He waved at the wrong person. Now he lives in Norway | saved |
| 27 Dec | He got stuck at the gym and was too embarrassed to say help | saved |
| 27 Dec | He hated his haircut, but he said "I love it" (The Dan) | saved |
| 27 Dec | He pretended to be asleep to get out of the dishes (voice 1, new style, approved) | saved |
| 27 Dec | Nobody wants to be the first one to leave the office | sent |
| 27 Dec | Whatever you're doing at midnight, you do all year (post by 31 Dec) | sent |
| 27 Dec | The waiter said the plate was hot, so you touched it | sent |
| 27 Dec | A seagull took one fry, and you couldn't let it go | sent |
| 27 Dec | You can't give your neighbor back an empty plate | sent |
| 27 Dec | You're so geeked at the supermarket (first in the new style) | sent |

The 20+ earlier blocky 3D videos are in `stories/ep*.json`.
