#!/usr/bin/env bash
# Makes a Windows zip to share. Never includes anyone's typing history or desktop theme.
# usage: tools/package-windows.sh OUT.zip   (needs python3 with Pillow)
set -eu
root="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
out="$(realpath -m "$1")"
tmp="$(mktemp -d)"
trap 'rm -rf "$tmp"' EXIT
mkdir -p "$tmp/Homerow/files"
cp "$root"/windows/*.cmd "$root/windows/README.txt" "$tmp/Homerow/"
cp "$root/windows/install.ps1" "$tmp/Homerow/files/"
cp "$root/LICENSE" "$tmp/Homerow/files/LICENSE.txt"
cp -r "$root/app" "$tmp/Homerow/files/app"
echo "// No starting history in this copy." >"$tmp/Homerow/files/app/data/history.js"
echo "// Only used on Omarchy." >"$tmp/Homerow/files/app/data/omarchy.js"
python3 - "$root/app/icon.png" "$tmp/Homerow/files/app/icon.ico" <<'PY'
import sys
from PIL import Image
Image.open(sys.argv[1]).save(sys.argv[2], sizes=[(n, n) for n in (16, 24, 32, 48, 64, 128, 256)])
PY
rm -f "$out"
(cd "$tmp" && python3 -m zipfile -c "$out" Homerow)
