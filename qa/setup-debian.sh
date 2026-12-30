#!/usr/bin/env bash
# Optional Debian 13 amd64 fallback for unprivileged WebKit hosts.
set -euo pipefail
lib=$(bash "${1:-../../studio}/scripts/webkit-local.sh" | tail -1)
deb=$(mktemp)
trap 'rm -f "$deb"' EXIT
curl -fsS --proto '=https' https://deb.debian.org/debian/pool/main/l/lzo2/liblzo2-2_2.10-3+b1_amd64.deb -o "$deb"
echo "f3032201fe2928a87e13f05ce256ff3ac2a7860c7e594dc51ae6d7348a4466ce  $deb" | sha256sum --check --quiet
dpkg-deb -x "$deb" "${lib%/usr/lib/*}"
echo "$lib"
