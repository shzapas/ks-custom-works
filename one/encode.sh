#!/bin/bash
set -eu
cd "$(dirname "$0")"
export KS_RENDER_DIR="$1" OUTPUT="$1/processed" OIDN_PATH="${OIDN_PATH:-/tmp/oidn-test}"
mkdir -p sequence
for i in $(seq 0 20 240) $(seq 0 2 240|awk '$1%20'); do
    key=$(printf "%03d" "$i")
    for wait in $(seq 1 180); do
        if test -s "$1/$key.png" && identify "$1/$key.png" >/dev/null 2>&1; then break; fi
        sleep 1
    done
    python3 finish4.py -- "$key"
    cp "$OUTPUT/$key.webp" "sequence/$(printf '%03d' "$((i/2))").webp"
done
