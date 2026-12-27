#!/bin/bash
# One picture of the whole finished video, a frame every 1.5 seconds with its caption: does the picture match the words?   studio/quick.sh N
cd "$(dirname "$0")/.."; F=$(python3 -c "import imageio_ffmpeg as i;print(i.get_ffmpeg_exe())" 2>/dev/null || which ffmpeg)
$F -v error -y -i output/$1.mp4 -vf "fps=1/1.5,scale=150:-1,tile=12x6" -frames:v 1 build/$1/quick.jpg && echo build/$1/quick.jpg
