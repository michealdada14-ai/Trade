#!/bin/bash
# The steps that need no agent. One heavy job at a time: a render pauses a running recording.
#   studio/line.sh voice N [N ...]     records, adds music and sounds, checks
#   studio/line.sh render N [N ...]    renders, mixes, makes the phone copy and the check sheet build/N/quick.jpg
cd "$(dirname "$0")/.."; export NODE_PATH="${NODE_PATH:-$(npm root -g)}"; do=$1; shift
for N in "$@"; do
  if [ $do = voice ]; then flock build/.render true; mkdir -p build/$N; python3 studio/studio.py start $N voice
    flock build/.heavy python3 pipeline/voice.py stories/daily/$N.json build/$N > build/$N.voice 2>&1 && python3 pipeline/audio.py stories/daily/$N.json build/$N > /dev/null
    python3 studio/studio.py finish $N voice
  else python3 studio/studio.py start $N edit
    exec 9> build/.render; flock 9
    P=$(pgrep -f "python -W ignore .*qwen_say.py build/"); [ -n "$P" ] && kill -STOP $P; trap '[ -n "$P" ] && kill -CONT $P 2>/dev/null' EXIT
    node render.js stories/daily/$N.json build/$N/timeline.json build/$N/video.mp4 > build/$N.log 2>&1 9>&-; R=$?; [ -n "$P" ] && kill -CONT $P
    [ $R = 0 ] && pipeline/mux.sh $N > /dev/null && pipeline/web.sh $N > /dev/null; studio/quick.sh $N; python3 studio/studio.py finish $N edit
    exec 9>&-
  fi
done
