#!/bin/bash
set -eu
out=$1
before=$2
mkdir -p "$out"
args=(-c:v libx264 -threads 2 -preset veryfast -pix_fmt yuv420p -crf 17 -movflags +faststart)
for format in desktop mobile; do
 ffmpeg -y -v error -framerate 24 -i "artifacts/video11/$format/%04d.jpg" -vf 'pad=ceil(iw/2)*2:ceil(ih/2)*2' "${args[@]}" "$out/$format.mp4"
done
ffmpeg -y -v error -framerate 24 -start_number 339 -i artifacts/video11/desktop/%04d.jpg -frames:v 100 "${args[@]}" "$out/departure.mp4"
ffmpeg -y -v error -i "$before" -i "$out/desktop.mp4" -filter_complex "[0:v]setpts=PTS*10/7,fps=24,scale=960:540,drawtext=text='1.0':fontcolor=white:fontsize=20:x=16:y=105:box=1:boxcolor=black[a];[1:v]scale=960:540,drawtext=text='1.1':fontcolor=white:fontsize=20:x=16:y=105:box=1:boxcolor=black[b];[a][b]vstack=2:shortest=1" "${args[@]}" "$out/compare.mp4"
