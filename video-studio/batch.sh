#!/usr/bin/env bash
# Works through several stories without overloading the machine: records voices in order, and renders a video as soon as its scenes are approved.
# Usage: ./batch.sh DATE module module ...      approve a story for rendering with: touch build/ready/<module>
cd "$(dirname "$0")"; D=$1; shift; mkdir -p build/ready build/done; export NODE_PATH="${NODE_PATH:-$(npm root -g)}"
while :; do
  left=0; did=0
  for m in "$@"; do N=${D}_$m; if [ -e build/ready/$m ] && [ ! -e build/done/$m ]; then ./make_video.sh stories/daily/$N.json --workers 4 > build/$N.log 2>&1 && python3 pipeline/check_mix.py build/$N output/$N.mp4 > build/$N.check 2>/dev/null && echo ok > build/done/$m || echo failed > build/done/$m; did=1; break; fi; done
  [ $did = 1 ] && continue
  for m in "$@"; do N=${D}_$m; [ -e build/done/$m ] || left=1; if [ ! -e build/$N/voice.done ] && [ ! -e build/done/$m ]; then mkdir -p build/$N; python3 pipeline/voice.py stories/daily/$N.json build/$N > build/$N.voice 2>&1 && python3 pipeline/audio.py stories/daily/$N.json build/$N >> build/$N.voice 2>&1 && echo ok > build/$N/voice.done || echo failed > build/$N/voice.done; did=1; break; fi; done
  [ $left = 0 ] && exit 0; [ $did = 1 ] || sleep 5
done
