#!/usr/bin/env bash
# Makes the Linux download. Typing history is left out unless you give a Monkeytype CSV;
# a copy made with one is personal, so don't share it.
# usage: tools/package.sh OUT.tar.gz [results.csv]
set -eu
root="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
tmp="$(mktemp -d)"
trap 'rm -rf "$tmp"' EXIT
mkdir "$tmp/homerow"
cp -r "$root"/{app,homerow,install.sh,README.md,LICENSE,doses.json,test,tools,windows,mac} "$tmp/homerow/"
echo "// No starting history in this copy." >"$tmp/homerow/app/data/history.js"
if [[ -n ${2:-} ]]; then
  python3 -c 'import json,sys; print("window.HISTORY=" + json.dumps(open(sys.argv[1], encoding="utf-8-sig").read()) + ";")' "$2" >"$tmp/homerow/app/data/history.js"
fi
tar -czf "$1" --owner=0 --group=0 -C "$tmp" homerow
