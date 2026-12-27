#!/usr/bin/env bash
# Contact sheet: two frames per beat, so every shot can be checked before the full render.
# Usage: pipeline/contact.sh stories/daily/x.json   -> build/x/sheet_N.jpg
set -euo pipefail
cd "$(dirname "$0")/.."
N=$(basename "$1" .json); B=build/$N; rm -rf "$B/prev" "$B"/sheet_*.jpg
T=$(python3 -c "import json;b=json.load(open('$B/timeline.json'))['beats'];print(','.join(f'{x[\"start\"]+(x[\"end\"]-x[\"start\"])*k:.2f}' for x in b for k in (.3,.8)))")
node render.js "$1" "$B/timeline.json" "$B/prev" --preview "$T" --draft
ffmpeg -v error -y -pattern_type glob -i "$B/prev/*.jpg" -vf "scale=300:-1,tile=8x2:padding=6" "$B/sheet_%d.jpg"
ls "$B"/sheet_*.jpg
