#!/usr/bin/env bash
# One command: story JSON -> finished vertical video with voice, captions, music, SFX.
# Usage: ./make_video.sh stories/my_story.json [--draft] [--workers 4]
set -euo pipefail
cd "$(dirname "$0")"
STORY="$1"; shift
python3 pipeline/validate.py "$STORY"
NAME="$(basename "$STORY" .json)"
BUILD="build/$NAME"; mkdir -p "$BUILD" output
export NODE_PATH="${NODE_PATH:-$(npm root -g)}"

echo "== 1/4 voice";   python3 pipeline/voice.py "$STORY" "$BUILD" 2>&1 | grep -v -i warn
echo "== 2/4 music + sfx"; python3 pipeline/audio.py "$STORY" "$BUILD"
echo "== 3/4 render";  node render.js "$STORY" "$BUILD/timeline.json" "$BUILD/video.mp4" "$@"
echo "== 4/4 mix + mux"
pipeline/mux.sh "$NAME"
echo "DONE -> output/$NAME.mp4"
