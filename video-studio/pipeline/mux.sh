#!/usr/bin/env bash
# Mix the voice, music and effects and join them to the drawn pictures: mux.sh N   (to change only the sound: run pipeline/audio.py, then this)
set -euo pipefail
cd "$(dirname "$0")/.."; NAME="$1"; BUILD="build/$NAME"
ffmpeg -y -v error -i "$BUILD/video.mp4" -i "$BUILD/voice.wav" -i "$BUILD/music.wav" -i "$BUILD/sfx.wav" -filter_complex "
 [1:a]aresample=44100,acompressor=threshold=0.04:ratio=3:attack=8:release=180:makeup=2.2,asplit=3[v1][vkey][vkey2];
 [2:a]volume=0.32[m];
 [m][vkey]sidechaincompress=threshold=0.03:ratio=6:attack=20:release=350[mduck];
 [3:a]volume=0.5[s0];
 [s0][vkey2]sidechaincompress=threshold=0.04:ratio=5:attack=5:release=160[s];
 [v1][mduck][s]amix=inputs=3:normalize=0,loudnorm=I=-14:TP=-1.2:LRA=11[a]" \
 -map 0:v -map "[a]" -c:v copy -c:a aac -b:a 192k -ar 44100 -shortest -movflags +faststart "output/$NAME.mp4"
