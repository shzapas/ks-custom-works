#!/bin/bash
set -eu
# Inputs are aligned at the first scroll event and have 350 frames each.
ffmpeg -v error -y -i "${1:?Supply the v1 desktop MP4}" -i artifacts/v2/desktop.mp4 \
-filter_complex "[0:v]scale=864:486[v1];[1:v]scale=864:486[v2];[v1][v2]hstack=inputs=2,pad=1728:554:0:68:color=0x070809,drawtext=text='01   /   CANVAS     •     1.0':fontcolor=white:fontsize=22:x=40:y=22,drawtext=text='02   /   HYBRID     •     2.0':fontcolor=white:fontsize=22:x=904:y=22,drawbox=x=863:y=0:w=2:h=554:color=0x333333:t=fill" \
-an -c:v libx264 -preset veryfast -crf 17 -movflags +faststart -pix_fmt yuv420p artifacts/v2/compare.mp4
