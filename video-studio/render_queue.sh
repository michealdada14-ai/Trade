#!/usr/bin/env bash
# Renders every stories/ep*.json that has no output yet, picking up new files as they appear.
# Stops when stories/.queue_done exists and nothing is left.
cd "$(dirname "$0")"
while true; do
  next=""
  for s in $(ls stories/ep*.json | sort); do
    n=$(basename "$s" .json); num=${n:2:2}; [ $((10#$num)) -lt 5 ] && continue
    [ -f "output/$n.mp4" ] || [ -f "build/$n.failed" ] || { next="$s"; break; }
  done
  if [ -z "$next" ]; then
    [ -f stories/.queue_done ] && { echo "QUEUE EMPTY"; exit 0; }
    sleep 15; continue
  fi
  n=$(basename "$next" .json); echo "=== $(date +%H:%M:%S) start $n"
  if python3 pipeline/validate.py "$next" && ./make_video.sh "$next" --workers 4 > "build/$n.log" 2>&1; then
    echo "=== $(date +%H:%M:%S) done $n"
  else
    echo "=== FAILED $n"; mkdir -p build; touch "build/$n.failed"
  fi
done
