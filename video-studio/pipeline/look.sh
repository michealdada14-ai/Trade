#!/usr/bin/env bash
# Four frames per line on dense sheets: pipeline/look.sh DATE_slug   -> build/DATE_slug/all.jpg  (uses rough timings until the voice exists)
cd "$(dirname "$0")/.."; N=$1; B=build/$N; export NODE_PATH="${NODE_PATH:-$(npm root -g)}"; rm -rf $B/prev $B/all*.jpg
mkdir -p $B; TL=$B/timeline.json; [ -e $TL ] || { TL=$B/draft.json; python3 pipeline/draft_timeline.py stories/daily/$N.json $TL; }
T=$(python3 -c "import json;b=json.load(open('$TL'))['beats'];print(','.join(f'{x[\"start\"]+(x[\"end\"]-x[\"start\"])*k:.2f}' for x in b for k in (.1,.4,.68,.93)))")
node render.js stories/daily/$N.json $TL $B/prev --preview "$T" --draft 2>&1 | grep -iE "page|error" | sort | uniq -c | head
ffmpeg -v error -y -pattern_type glob -i "$B/prev/*.jpg" -vf "scale=170:-1,tile=12x4:padding=4" $B/all%d.jpg; ls $B/all*
