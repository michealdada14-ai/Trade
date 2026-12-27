#!/usr/bin/env bash
# A frame every STEP seconds on big sheets, to see every single shot: pipeline/shots.sh DATE_slug [step 0.45] [from] [to]   -> build/DATE_slug/shots1.jpg ...
cd "$(dirname "$0")/.."; N=$1; ST=${2:-0.45}; B=build/$N; export NODE_PATH="${NODE_PATH:-$(npm root -g)}"; rm -rf $B/sh $B/shots*.jpg; mkdir -p $B/sh
TL=$B/timeline.json; [ -e $TL ] || { TL=$B/draft.json; python3 pipeline/draft_timeline.py stories/daily/$N.json $TL; }
D=$(python3 -c "import json;print(json.load(open('$TL'))['duration'])"); A=${3:-0.2}; Z=${4:-$D}
for w in 0 1 2; do T=$(python3 -c "
a,z,s=$A,min($Z,$D-0.05),$ST;n=int((z-a)/s)+1;k=-(-n//3);print(','.join(f'{a+i*s:.2f}' for i in range(n)[$w*k:($w+1)*k]))"); [ -n "$T" ] && node render.js stories/daily/$N.json $TL $B/sh --preview "$T" --draft 2>&1 | grep -iE "page|error" | sort | uniq -c | head -5 > $B/shots.$w.log & done; wait; cat $B/shots.[012].log | tee $B/shots.log; rm -f $B/shots.[012].log
ffmpeg -v error -y -pattern_type glob -i "$B/sh/*.jpg" -vf "scale=200:-1,tile=10x4:padding=4" $B/shots%d.jpg; ls $B/shots*
