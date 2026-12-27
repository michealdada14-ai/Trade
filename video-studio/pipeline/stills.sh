#!/usr/bin/env bash
# One picture of every place and new thing, before any scene is acted out: pipeline/stills.sh DATE_slug
# The scene file exports  stills = [['name', c => { ... }], ...]   -> build/N/stills/01_name.jpg ... and build/N/stills.jpg; page errors go to build/N/stills.log
cd "$(dirname "$0")/.."; N=$1; M=${N:11}; B=build/$N; export NODE_PATH="${NODE_PATH:-$(npm root -g)}"; rm -rf $B/stills; mkdir -p $B/stills $B/st
cp renderer/lowpoly/stories/$M.js $B/st/m.mjs; NAMES=$(node -e "const s=require('fs').readFileSync('$B/st/m.mjs','utf8'),i=s.indexOf('export const stills');if(i<0)process.exit(1);console.log([...s.slice(i,s.indexOf('\n];',i)).matchAll(/^  \[['\"]([\w-]+)['\"]/gm)].map(m=>m[1]).join(' '))") || { echo "no 'export const stills' in $M.js" | tee $B/stills.log; exit 1; }
python3 - "$N" "$M" $NAMES <<'P'
import json,sys
N,M,*n=sys.argv[1:]; B=f'build/{N}/st/'
json.dump({'title':N,'style':'lowpoly','module':M,'look':json.load(open(f'stories/daily/{N}.json')).get('look',''),'stills':1,'beats':[{'line':x} for x in n]},open(B+'s.json','w')); json.dump({'duration':len(n),'beats':[{'start':i,'end':i+1} for i in range(len(n))],'words':[],'env':[0]*(len(n)*50+60)},open(B+'t.json','w'))
P
C=$(echo $NAMES | wc -w); T=$(python3 -c "print(','.join(f'{i+.6:.1f}' for i in range($C)))"); node render.js $B/st/s.json $B/st/t.json $B/st/out --preview "$T" --draft 2>&1 | grep -iE "page|error" | sort | uniq -c | head -5 > $B/stills.log
i=0; for f in $(ls $B/st/out/*.jpg | sort -V); do i=$((i+1)); mv $f $B/stills/$(printf %02d $i)_$(echo $NAMES | cut -d' ' -f$i).jpg; done
ffmpeg -v error -y -pattern_type glob -i "$B/stills/*.jpg" -vf "scale=300:-1,tile=6x$(( (C + 5) / 6 )):padding=4" -frames:v 1 $B/stills.jpg; rm -rf $B/st; echo "$C stills: $B/stills.jpg"; cat $B/stills.log
