#!/usr/bin/env bash
# The dashboard copy (under 31 MB, full size) and the cover picture: pipeline/web.sh DATE_slug [cover second]
set -euo pipefail; cd "$(dirname "$0")/.."; N=$1; mkdir -p output/web; D=$(ffprobe -v error -show_entries format=duration -of csv=p=0 output/$N.mp4); R=$(python3 -c "print(min(4200,int(28.5*8000/$D-160)))")
ffmpeg -v error -y -i output/$N.mp4 -c:v libx264 -preset veryfast -b:v ${R}k -maxrate $((R*13/10))k -bufsize $((R*2))k -pix_fmt yuv420p -c:a aac -b:a 128k -movflags +faststart output/web/$N.mp4
ffmpeg -v error -y -ss ${2:-$(python3 -c "print(round($D*0.45,1))")} -i output/$N.mp4 -frames:v 1 -vf scale=540:-1 -q:v 4 output/web/$N.jpg; ls -la output/web/$N.* | awk '{print $5,$9}'
