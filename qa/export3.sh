#!/bin/bash
set -eu
out=$1
mkdir -p "$out"
cp artifacts/v3/{desktop,mobile}.mp4 "$out"
ffmpeg -v error -y -i "$out/../KS/desktop.mp4" -i "$out/../KS2/desktop.mp4" -i "$out/desktop.mp4" -filter_complex "[0:v]scale=736:414,drawtext=text='1.0':fontcolor=white:fontsize=19:x=15:y=75:box=1:boxcolor=black[a];[1:v]scale=736:414,drawtext=text='2.0':fontcolor=white:fontsize=19:x=15:y=75:box=1:boxcolor=black[b];[2:v]scale=736:414,drawtext=text='3.0':fontcolor=white:fontsize=19:x=15:y=75:box=1:boxcolor=black[c];[a][b][c]vstack=3" -c:v libx264 -threads 2 -preset veryfast -crf 18 -movflags +faststart "$out/versions.mp4"
# Slow each of eleven scroll windows with the same cubic clock as record3.mjs.
filter=$(python3 - <<'PY'
def frame(v):
    return min(range(261),key=lambda j:abs((j/260)**2*(3-2*j/260)*12-v))+31
print('+'.join(f'between(n,{frame(c-r)},{frame(c+r)})' for c,r in [(1,.46),(2,.4),(3.5,.47),(4.95,.36),(6.1,.42),(7.06,.31),(8,.37),(9.04,.24),(9.77,.35),(10.86,.24),(11.58,.42)]))
PY
)
ffmpeg -loglevel error -y -i "$out/desktop.mp4" -vf "select='$filter',setpts=N/15/TB" -c:v libx264 -threads 2 -crf 17 -preset veryfast -movflags +faststart "$out/transitions.mp4"
cd artifacts/boards
montage d{01..15}.jpg -tile 3x -geometry 576x324+2+2 -background black "$out/storyboard.jpg"
montage d{16..48}.jpg -tile 3x -geometry 480x270+2+2 -background black "$out/cuts.jpg"
montage m*.jpg -tile 5x -geometry 272x588+2+2 -background black "$out/mobile.jpg"
