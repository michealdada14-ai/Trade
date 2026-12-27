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
ffmpeg -y -v error -i "$BUILD/video.mp4" -i "$BUILD/voice.wav" -i "$BUILD/music.wav" -i "$BUILD/sfx.wav" -filter_complex "
 [1:a]aresample=44100,acompressor=threshold=0.04:ratio=3:attack=8:release=180:makeup=2.2,asplit=3[v1][vkey][vkey2];
 [2:a]volume=0.32[m];
 [m][vkey]sidechaincompress=threshold=0.03:ratio=6:attack=20:release=350[mduck];
 [3:a]volume=0.5[s0];
 [s0][vkey2]sidechaincompress=threshold=0.04:ratio=5:attack=5:release=160[s];
 [v1][mduck][s]amix=inputs=3:normalize=0,loudnorm=I=-14:TP=-1.2:LRA=11[a]" \
 -map 0:v -map "[a]" -c:v copy -c:a aac -b:a 192k -ar 44100 -shortest -movflags +faststart "output/$NAME.mp4"
echo "DONE -> output/$NAME.mp4"
