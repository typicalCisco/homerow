#!/usr/bin/env bash
# Makes the Mac download. Needs a Mac with Xcode's command line tools. Never includes anyone's typing history.
# usage: tools/package-mac.sh OUT.zip [VERSION]
#        tools/package-mac.sh --test FOLDER    a copy that the tests can control, with results of its own
set -euo pipefail
root="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
tmp="$(mktemp -d)"
trap 'rm -rf "$tmp"' EXIT
app="$tmp/Homerow Typing/Homerow Typing.app/Contents"
mkdir -p "$app/MacOS" "$app/Resources"
cp -R "$root/app" "$app/Resources/app"
cp "$root/LICENSE" "$app/Resources/LICENSE.txt"
echo "// No starting history in this copy." >"$app/Resources/app/data/history.js"
echo "// Only used on Omarchy." >"$app/Resources/app/data/omarchy.js"

version="${2:-0.0.0}" flags=() sources=("$root/mac/main.swift")
if [[ $1 == --test ]]; then version=0.0.0 flags=(-D TESTING) sources+=("$root/mac/Bridge.swift"); fi
sed "s/VERSION/$version/" "$root/mac/Info.plist" >"$app/Info.plist"
[[ $1 == --test ]] && plutil -replace CFBundleIdentifier -string io.github.typicalcisco.homerow-typing.test "$app/Info.plist"

mkdir "$tmp/icon.iconset"
for size in 16 32 128 256 512; do
  sips -z $size $size "$root/mac/icon.png" --out "$tmp/icon.iconset/icon_${size}x$size.png" >/dev/null
  sips -z $((size * 2)) $((size * 2)) "$root/mac/icon.png" --out "$tmp/icon.iconset/icon_${size}x$size@2x.png" >/dev/null
done
iconutil -c icns "$tmp/icon.iconset" -o "$app/Resources/icon.icns"

# One program for Apple and Intel Macs.
for cpu in arm64 x86_64; do
  swiftc -O ${flags[@]+"${flags[@]}"} -target $cpu-apple-macos13.3 -module-name Homerow "${sources[@]}" -o "$tmp/$cpu"
done
lipo -create "$tmp/arm64" "$tmp/x86_64" -output "$app/MacOS/Homerow Typing"

# Signed without a paid developer account: Apple Macs refuse to run anything unsigned.
codesign --force --sign - "$tmp/Homerow Typing/Homerow Typing.app"
codesign --verify --deep --strict "$tmp/Homerow Typing/Homerow Typing.app"

if [[ $1 == --test ]]; then
  mkdir -p "$2"
  ditto "$tmp/Homerow Typing/Homerow Typing.app" "$2/Homerow Typing.app"
else
  cp "$root/mac/READ ME FIRST.txt" "$tmp/Homerow Typing/"
  rm -f "$1"
  ditto -c -k --norsrc --keepParent "$tmp/Homerow Typing" "$1"
fi
