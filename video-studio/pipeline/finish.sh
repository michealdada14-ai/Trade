#!/usr/bin/env bash
# Last look at a finished video: finish.sh N   prints what is heard, the file details and the post text, and writes build/N/final.jpg (16 frames)
cd "$(dirname "$0")/.."; N=$1; cat build/$N.check; ffprobe -v error -show_entries stream=codec_name,width,height:format=duration,size -of csv output/$N.mp4
D=$(ffprobe -v error -show_entries format=duration -of csv=p=0 output/$N.mp4); ffmpeg -v error -y -i output/$N.mp4 -vf "fps=16/$D,scale=230:-1,tile=8x2" -frames:v 1 build/$N/final.jpg
python3 -c "
import json;d=json.load(open('stories/daily/$N.json'));print(d['title'],'|',d['post'])
for i,b in enumerate(d['beats']): print(i+1,b['line'])"; grep -a "\[page" build/$N.log | sort | uniq -c | head -5
