#!/bin/bash
set -eu
cd "$(dirname "$0")"
python3 path4.py
blender -b ../models/flat_six.blend -t 2 --python-exit-code 1 -P world.py
blender -b world.blend -t 2 --python-exit-code 1 -P validate.py
blender -b world.blend -t 2 --python-exit-code 1 -P export.py
mkdir -p "$1"
# First pass for comparison, second pass fills the in-between positions.
blender -b world.blend -t 2 --python-exit-code 1 -P render.py -- "$1" 608 3 $(seq 0 20 240) $(seq 0 2 240|awk '$1%20')
