---
name: daily-videos
description: Makes finished vertical story videos (script, voiceover, animation, captions, music, sound effects) with the video-studio folder and hands over the MP4s. Use for the daily video batch, or whenever the user asks for a new story video, short, reel or TikTok.
---

# Daily videos

One run = **3 new videos**, unless asked for a different number, all in the low-poly 3D comedy style (`"style": "lowpoly"`,
see "Comedy style" below). The user rejected the inked cartoons, so use those or the older blocky 3D style only when asked.
Steps 3 and the "Cartoon format" section apply only to true stories and cartoons. Three good videos beat three rushed ones:
if time runs short, deliver fewer and say so.
The user wants to do nothing except download. Never stop to ask; choose and carry on.

## Steps

1. **Setup:** `cd video-studio && ./setup.sh` (seconds if already installed).
2. **Avoid repeats:** `cat stories/used_titles.txt; grep -h '"title"' stories/*.json stories/daily/*.json`. Never reuse a story, or a twist, from that list.
   Then try `git push --dry-run`. If it is refused, earlier runs may not have been able to save their scripts either, so the list may be
   incomplete: choose true stories whose key event happened on or near today's calendar date, and base the drama on a setting picked from
   today's date too. That keeps days different without a list.
   Vary the subject across the batch and from the last few days: crime, animals, war, money, science, inventions, sport, food, royalty, survival.
3. **Pick and check true stories:** search the web. Every factual line must be backed by at least 2 independent sources, listed in
   `sources`. Drop or soften ("maybe", "legend says") anything the sources dispute. Do not use a story that accuses or mocks a living
   private person, or that turns a recent tragedy into comedy. Do not copy a story seen in someone else's video.
   For comedies (the approved style), run the `script-writer` agent (`.claude/agents/script-writer.md`; the user asked for it) and have it write about 5 scripts to `stories/drafts/`. Pick the best, cut anything weak, and never film one that isn't as good as `fake_nap`.
4. **Write the JSON** to `stories/daily/<YYYY-MM-DD>_<slug>.json`, then `python3 pipeline/validate.py stories/daily/<date>_*.json` until OK.
5. **Voice, then look at every shot before rendering:**
   `mkdir -p build/N && python3 pipeline/voice.py stories/daily/N.json build/N && pipeline/contact.sh stories/daily/N.json`, then Read each
   `build/N/sheet_*.jpg`. Fix cropped faces, props covering faces, popups over faces, empty shots and pictures that don't match the line. Re-check.
   (The first popup frame can look tiny: it is mid-animation.)
6. **Render:** `./make_video.sh stories/daily/N.json --workers 4 > build/N.log 2>&1`, one at a time, in the background.
   A low-poly 3D one takes about 6-8 minutes, a blocky one 5-8, a cartoon 1-2.
7. **Check the file:** `ffprobe` shows video and audio, 1206x2622, and a length matching `timeline.json`. Look at 3-4 frames from the MP4.
8. **Deliver:** SendUserFile with all the MP4s, then for each video its title, post caption and hashtags, ready to paste.
   Never commit MP4s: the repository is public.
9. **Save the work:** commit and push each video's `stories/daily/*.json`, its staging in `renderer/lowpoly/stories/*.js` (without it the video
   cannot be remade), any engine changes, and a line in the `PROJECT_NOTES.md` log. If the push fails, still deliver, say so first and send a patch.

If one video cannot be made, deliver the others and say plainly which failed and why.

## What makes these work

- 85-140 words, 13-18 beats, 30-50 seconds for a cartoon. One idea per line, spoken English, mostly under 14 words.
- Line 1 is the strangest true fact in the story, not background. Line 2 raises the stakes or flips it.
- Every 2-3 lines something changes: a new place, a setback, a number. Hold the twist until about 80%. End on a short punchline.
- Each picture shows exactly what that line says. New set or new camera almost every beat; never two identical framings in a row.
- 1-3 custom `sprites` per story for the object the story is about. That is what stops the videos looking alike.
- Different narrator character colours, `seed`, `music` and `time` of day for every video.

## The standard to hit (from a reference video the user sent, 27 Dec; overrides anything below that disagrees)

Measured from the reference with the `watch` tool (github.com/bradautomates/claude-video, local mode, asked for by the user). Learn the method; never reuse its story, characters or voice.
- **Told to "you", present tense**, in one continuous evening or place. Not "This man / this guy ...".
- **One silly rule, taken completely seriously.** Every line is the next logical step of that rule, and the scale grows: a chair, then the house, then the street, then the town. No jumping between unrelated scenes.
- **Someone else in the scene understands before "you" do** and takes advantage. That gives the story a second joke running underneath.
- **The last line changes what the story was about.** Plant what it needs early.
- **Something physical happens on every phrase.** If a line can only be shown as a face, rewrite it.
- **Pace:** about 4.4 words a second, about 300 words in 70 seconds, sentences running into each other with almost no silence. The earlier videos were 2.7-3.0 words a second and a third silence: the user called that voice awful.
- **Swearing** is steady and casual, about once every 4 seconds, said flat, never shouted.
- **Shots:** a cut about every 1.5 seconds, on the phrase. Mostly waist and full shots, with the room visible and a chair or table in the foreground. Slow or still camera.
- **Acting is deadpan.** Small calm faces, thick eyebrows, tiny mouth. No giant eyes, no screaming close-ups. Save one big reaction for the biggest moment.
- **Few places, richly dressed:** one room full of ordinary things (dishes, plants, pictures, rug, curtains), one outdoor area, warm window light at night. The same 3-5 people throughout.
- The user approved `2026-12-27_fake_nap` ("perfect, keep at it"). Compare every new script, voice and look with it before sending. If a change of voice or style is ever wanted, make one video for approval first.

## Comedy style (requested by the user 2026-12-26; replaces the inked cartoons)

The user called the flat inked cartoon versions "terrible". Make low-poly 3D comedies instead: `"style": "lowpoly"`.
Examples: `stories/daily/2026-12-27_grandmas_funeral.json` + `renderer/lowpoly/stories/grandmas_funeral.js` (older style and voice; the newest is `2026-12-27_fake_nap.json` + `fake_nap.js`) and
`2026-12-26_called_her_mom.json` + `called_her_mom.js`. The JSON holds lines, pauses and sfx; the `.js` is the staging, one function per beat.
- Story: an everyday embarrassment or a terrible decision (school, work, parents, shops), present tense, second or third person. Original, never another creator's story. No history lessons.
- 25-28 beats, 70-85 seconds. Every line makes it worse. Long line, then a tiny one ("Tyler heard."). Plant a detail early and end on it.
- People must physically DO the joke: stand on desks, get hit, storm in. New camera nearly every line, extreme close-ups on reactions, one consistent room.
- `"quiet": true` cuts the music for awkward silences. Swearing is spoken aloud; captions soften it automatically.
- Voice: always `"narration": "natural", "engine": "qwen"`: Qwen3-TTS, built-in voice "Ryan", with the exact settings in `pipeline/qwen_say.py`. The user picked it by ear ("Voice 1", 27 Dec) after calling the earlier
  Chatterbox and Kokoro narrator "just awful". Never go back to those two, and do not change its style prompt without a new sample the user has heard.
  Pace is set in `natural.py` (`brisk`): 4.3 words a second, gaps cut to a quick breath, pitch untouched. Lines with `"quiet"` or `"calm": true` (a countdown, a whisper, the reveal) get 3.2 words a second and more air.
  About 330 words is 83 s. Punctuate as it should be said; `pause` 0.3+ only around the two or three biggest moments, because it also starts a new recording.
  Recording takes about 12 minutes for a new script, so run `voice.py` in the background. Takes are kept in `build/N/takes/`, so changing one line only redoes its passage.
  It prints `misheard` and `extra` words per passage: both should be empty. Check again on the finished MP4 with `check_mix.py`.
  If the engine is missing, run `./setup.sh`. If it cannot be installed, say so plainly on delivery; do not quietly use an old voice.
- Characters and sets: people get `dot: 1` (small dark eyes, heavy brows). Reuse the dressed sets in `renderer/lowpoly/places.js` (`home()`, `street()`, `townhouse`, crowds). `c.light(..., rim, fill)`: keep `fill` at 0.7-1.0 indoors or faces go dark.
  Captions are one word at a time; list the key words in the story's `"hot"` to show them in lime.
- **See every shot:** `pipeline/shots.sh N 0.7` draws a frame every 0.7 s on big sheets in under a minute, before or after the voice exists. Look for cut-off people, hidden props and captions over the joke. Model to copy: `fake_nap.js`.
- Laughs are real recordings (`laugh`, `laugh_man`). Never synthesize a human sound; the user found it scary. No `gasp`.
- Sound effects land on words: `"boom@=globe+0.1"`. Put loud or long ones (sparkle, crash) just after the word, not on it, or they cover the voice. High sounds (pop, ding, sparkle, cash, fail) wait for their word to end by themselves. `"cash@=tickets*0.5"` plays one at half volume. `check_mix.py` lists any `covered words` by measuring them; a line that is only blank there may just be the recogniser, so trust the measurement.
  To change only the sound of a finished video: `python3 pipeline/audio.py stories/daily/N.json build/N && pipeline/mux.sh N` (seconds, no redrawing). `pipeline/finish.sh N` does the last look: heard text, file details, 16 frames.
- Look and motion: soft vinyl-toy characters. Springs in `main.js` smooth every pose and face change, lips follow the voice (`o.talk`), so staging only sets target poses: change
  the pose or face ON a word (`c.after("hand")`) and the engine adds the swing. Raised arms: positive third-axis for the right arm, or the hand vanishes behind the head.
- Before the full render, look at motion strips (8 frames, 70 ms apart, `render.js --preview`) of the 4 most physical moments as well as the contact sheet.
- Shared code: `renderer/lowpoly/people.js` (poses, faces), `kit.js` (rooms, signs), `main.js` (the `c` helpers: put, show, hold, push, `at("word")`; `at("word", 1)` is the second time it is said).
  `stage.js` holds ready-made things for new stories: shots (`on`, `fit`, `tight`, `cuts`), furniture, rooms, outdoors, cars, animals, hats, tears, crowds. Import from it instead of building again.
  Good models to copy from: `the_dan.js`, `wrong_escape.js`, `cat_dog_show.js` (animals), `dad_directions.js` (inside a car).
- **Quick look before any voice exists:** `pipeline/look.sh N` writes `build/N/all1.jpg` and `all2.jpg` (4 frames per beat, rough timings). About 25 seconds.
- **Several videos:** `./batch.sh DATE module module ...` in the background records voices in order and renders each story once you approve it with `touch build/ready/<module>`.
  Results land in `build/done/<module>` and `build/N.check`. To redo one, fix it and delete its `build/done` file. Allow about 15 minutes per video.

## Storyteller script rules (the user's own guide, 2026-12-27; applies to every comedy script)

Sound like a real person telling a friend the most ridiculous thing they've ever heard. Not a narrator, news reader or AI.
- **Hook:** the first sentence is the strongest genuine moment of the story. No greeting, no intro, no character description. A different hook shape every video.
- **Order:** hook, only the context needed, escalation, a narrator reaction, a new development, climax, ending. Every line advances, escalates, reveals or gets a reaction; delete the rest.
- **Swearing:** fuck, shit, hell, dumbass, bullshit, asshole, bastard, damn. Natural and varied, for disbelief, anger or a reveal; strongest at the biggest moments. Not in every sentence, and never the same construction twice.
- **Spoken rhythm:** short and medium sentences that run into each other, contractions, a rare fragment, the odd rhetorical question. Vary the openings. Quick through routine detail, slower just before a reveal, then straight back to pace. Don't shout every line.
- **Open loops:** only ones the story pays off. No fake cliffhangers and no random twists.
- **Pictures:** never say a reveal before it is on screen, don't describe what is already visible, and leave room for a reaction shot.
- **Banned:** "But here's the thing", "Little did he know", motivational lines, constant outrage, stacked adjectives, explaining a joke, summaries.
- True stories: no invented events, dialogue or outcomes. Made-up stories are fine but say so on delivery and set `true_story: false`.
- **Last check:** instantly curious? sounds like a person? swearing natural? tension climbs? climax pays off the hook? every sentence worth keeping? Rewrite what fails.

## Cartoon format

Working examples: `stories/daily/2026-12-26_lemon_robber.json`, `stories/daily/2026-12-26_emu_war.json`.
The full lists of names live at the top of `renderer/cartoon/people.js`, `world.js` and in `props.js`; the validator prints valid choices.

Top level: `style:"cartoon"`, `true_story`, `title`, `hook` (12 words max), `music` (tense upbeat mystery epic sad funny), `bpm`, `seed`,
`currency`, `sources`, `post:{caption, hashtags}`, `cast`, `sprites`, `beats`. Leave `voice` out: the default narrator is the one the user chose.

**cast** (id -> look): `outfit` suit vest coat tshirt uniform dress gown robe prisoner labcoat apron armor toga spacesuit overalls sweater plain;
`hat`, `hair`, `moustache` (normal pencil handlebar), `beard` (short long), `glasses`, `monocle`, `eyepatch`, `medals`, `cape`, `scarf`, `height`, `width`;
colours as `#rrggbb`: `color`, `skin`, `hairColor`, `hatColor`, `hatBand`, `pants`, `shirt`, `tie` ("none" allowed).
`head`: bear dog cat pig monkey rabbit robot, for a person-shaped animal. `species`: a real animal (emu, horse, camel, elephant, pigeon...).
`voice`: only for a character who speaks a line (`am_onyx` deep man, `am_michael` man, `af_heart` woman, `bm_george` British man).

**beats:** `line` (numbers as words), `set`, `time` (day sunset night dawn storm), `setSeed`, `actors`, `props`, `cam`, plus optional
`speaker`, `crowd:{n, mood}`, `label`, `popups`, `bubble`, `money`, `fx` (flash shake confetti coins cash rain snow dark redflash speed sepia),
`sfx` (`"boom@0.5"`), `pause`, `autoCut:false` (keeps one shot on a long line).

- **actors:** `"id:face:pose"` or `{id, face, pose, pos:[x,z], move:[x,z], dir:-1|1, facing:"id", scale, y, enter:"drop"|"rise"}`.
  The visible width is about x -1.8 to 1.8 in a wide shot, -1 to 1 in `med`. Bigger z is further away.
- **props:** `{type, at, text, color, scale, anim, delay}`. `at` = `"hand:id"`, `"carry:id"`, `"table"`, `"wall"`, `[x,y,z]`, or use `x`,`z` for the floor.
  `anim`: pop drop spin swing float shake rise drive sink tip. Do not put an actor behind a table prop that is the subject.
- **cam:** `kind:target>move`, or a list for cuts. Kinds: wide med close face low high two group prop:N tilt extreme. Moves: push push2 pull left right up down crash.
  Show tall landmarks (eiffel, castle, liberty, volcano) outdoors only, at z 10-20, with `wide`, `tilt` or `extreme`.
- **sprites:** `name: {h, w, shapes:[{d, fill, stroke, lw} | {text, x, y, size, color}]}`. SVG paths, base centre at 0,0, y negative = up, a person is 2.1 tall.
  Outlines are added automatically; set `lw: 0.02` for fine detail and `0` for none.
