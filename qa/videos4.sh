#!/bin/bash
set -eu
out=$1
mkdir -p "$out"
cp artifacts/v4/*.mp4 "$out"
# Show the opening journey through the first mechanism in each edition.
ffmpeg -v error -y -i "$out/../KS2/desktop.mp4" -i "$out/../KS3/desktop.mp4" -i "$out/desktop.mp4" -filter_complex "[0:v]trim=start=1.24:end=6.06,setpts=(PTS-STARTPTS)*2.075,fps=24,scale=736:414,drawtext=text='2.0':fontcolor=white:fontsize=19:x=15:y=75:box=1:boxcolor=black[a];[1:v]trim=start=1.24:end=6.76,setpts=(PTS-STARTPTS)*1.812,fps=24,scale=736:414,drawtext=text='3.0':fontcolor=white:fontsize=19:x=15:y=75:box=1:boxcolor=black[b];[2:v]scale=736:414,drawtext=text='4.0  PROOF':fontcolor=white:fontsize=19:x=15:y=75:box=1:boxcolor=black[c];[a][b][c]vstack=3:shortest=1" -c:v libx264 -threads 2 -preset veryfast -crf 18 -movflags +faststart "$out/compare.mp4"
