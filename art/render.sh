#!/bin/bash
set -eu
cd "$(dirname "$0")/.."
dest=${1:-/tmp/heart11}
mkdir -p "$dest" cinematic/heart
missing=()
for i in {0..47}; do
 if [[ ! -s cinematic/heart/$i.webp && ! -s $dest/$i.png ]]; then missing+=("$i"); fi
done
if (("${#missing[@]}")); then
 blender -b -t 2 -P art/heart.py -- "$dest" 800 6 "${missing[@]}"
fi
for i in {0..47}; do
 if [[ ! -s cinematic/heart/$i.webp ]]; then
 KS_RENDER_DIR="$dest" python3 art/finish.py -- "$i"
 cp "$dest/$i.webp" cinematic/heart/
 fi
done
