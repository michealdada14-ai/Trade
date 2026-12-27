# Lessons for the next video
- **project-manager:** the usage limit stopped three agents at once on 27 Dec. Save work early, and resume an agent with its context instead of starting a new one.
- **scene-artist:** save the scene file early and in parts. The office file was not on disk after its first 6 minutes, when the limit hit.
- **scene-artist:** reuse `home`, `out` and saved places. The office story needed 14 new things and about 45 minutes; most of a video's time goes here.
- **script-writer:** nothing dangerous to copy, even as a joke (a head in a plastic bag was sent back on 27 Dec).
- **voice-audio:** settle punctuation before recording. Changing it afterwards meant recording again.
- **every agent:** keep temporary files in `<scratchpad>/<N>_<stage>/`, never in the shared scratch folder: two agents overwrote each other there on 27 Dec.
- **project-manager, voice-audio, video-editor:** one heavy job at a time, recording or final render, through one lock: `flock build/.heavy <command>`. Overlapping them on 27 Dec made one voice line take 670 s instead of 31 s. Previews and stills run with `nice -n 10`.
- **animator:** after the first full sheet, preview only what changed (`pipeline/shots.sh N 0.5 FROM TO`), then one full sheet at the end. Read `python3 studio/catalog.py` instead of whole files.
- **idea-developer, script-writer:** TikTok hits in our style (27 Dec) run 33 to 64 seconds, name the problem in the first sentence, add a new event about every two seconds and end on the opening problem. Aim new scripts at 45 to 60 seconds if the script gate allows it. See the `tt_` entries in `trends.json`.
