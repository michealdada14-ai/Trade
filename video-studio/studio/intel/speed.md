# Faster and cheaper videos (27 Dec, about 11:25 UTC)

The guesses were too high. Measured: scenes about 27 min (2855 s less a stop of about 20 min), animation 15.5 min (928 s),
final render 5 to 7.4 min (303 to 443 s, build/*.log). Voice needs about 11 min for two takes of everything on a quiet machine.
Animation used the most tokens in one stage: 261,000.

Patches are made from the repository root: `git apply video-studio/studio/intel/speed/NAME.patch`. Apply them between
stages: never patch natural.py during a recording or render.js during a render.

## Ranked by minutes saved

1. **One heavy job at a time.** Saves about 10 min when jobs overlap (estimate from one case).
   - Evidence: out_of_ice line "By June" (29 words) took 31 s and 19 s to record at 10:55 and 11:03. The same line took about
     670 s (11:11:34 to 11:22:44) while a final render, stills and my own tests ran. Load was 18 to 23 on 4 cores.
   - Change: start both heavy jobs through one lock, and give previews lower priority. No code change needed:
     `flock build/.heavy python3 pipeline/voice.py ...`, `flock build/.heavy node render.js ... video.mp4 ...`,
     `nice -n 10 pipeline/shots.sh ...` (also stills.sh and look.sh). `nice` was not tested.
   - Quality risk: none. Files: voice-audio.md, video-editor.md, scene-artist.md, animator.md.

2. **Shared places.** Saves 8 to 12 min of scene work when a story reuses two places (estimate).
   - Evidence: first_to_leave.js is 192 KB. Its office, car park and bowling alley can't be found from the shared files.
   - Change: once that video is finished, move those places and their helpers to a new `renderer/lowpoly/sets/` folder, then
     do the same for the restaurant. Compare stills before and after.
   - Quality risk: low, if the stills match. Files: new sets/*.js, then the story files. No patch: the scenes are in use now.

3. **Draw only the changed lines again.** `1_reuse_drawn_lines.patch`. Saves about 6 min for each video sent back (estimate).
   - Evidence: in a 12 s draft with 4 lines, one changed line took 15 s instead of 56 s. fake_nap has 28 lines and took 443 s,
     so a 3-line fix should take about 1 min. The first render gets no faster.
   - Same result: all 72 frames had the same checksum in the old and new renderer, and length and frame count matched.
     Not tested: full size, or a whole video.
   - A change to a set, a shared helper or the voice redraws everything. `--fresh` forces a full redraw.
   - Quality risk: low. File: render.js. Parts stay in `build/N/video.mp4.parts`, about as large as the video.

4. **Fewer voice takes.** `2_voice_fewer_takes.patch`. Saves 1 to 2.5 min per script, more when a number is misheard (estimate).
   - Evidence: I scored both takes of 25 passages from 3 videos. In 7, take 1 had every word right, at pace and lively
     (score -1 or better). Skipping their take 2 and sharing work evenly cuts recording per process from
     123, 132 and 128 s of speech to 94, 110 and 114 s, at about 5 s of work per second of speech.
   - "forty thousand" was heard correctly but written "40,000", which counted as two missed words and forced two more takes.
     With the patch both existing takes pass as word for word.
   - Quality risk: low. In 2 of the 7, take 2 was slightly livelier (0.25 and 0.41 points). The new recording loop was
     simulated on existing takes, not run. File: pipeline/natural.py. The voice settings and pass marks are untouched.

5. **Animator previews only what changed.** Saves 1 to 3 min (estimate).
   - Evidence: a draft frame takes about 0.58 s on one core, and a full sheet at 0.5 s steps is about 165 frames.
   - Change: after the first full sheet, use `pipeline/shots.sh N 0.5 FROM TO`, then one full sheet at the end.
     It clears the old sheets each time, so look at them first. Quality risk: none. File: animator.md.

6. **One-page catalogue instead of whole files.** `3_catalog.patch`. Saves tokens, few minutes.
   - Evidence: the five shared files are 82.5 KB. The catalogue, with two stories, is 4.5 KB. In first_to_leave.js the animator
     needs the last 52 KB of 192 KB. At 3 characters a token that is about 25,000 and 45,000 tokens (estimate, if read in full).
   - Quality risk: low. Agents still study `home()` and the approved video.
     Files: new studio/catalog.py, scene-artist.md, animator.md.

## Looked at and left alone
- Drawing: 89% of a full frame is the 3D picture itself (799 of 898 ms), so video encoder settings or JPEG handling gain little.
  Shadows are about 15 to 20% of the 3D time, but removing them changes the look.
- Loading the voice model again takes at most 7 s a round.
- Thread settings and number format are in qwen_say.py, which is locked. Not tested.
