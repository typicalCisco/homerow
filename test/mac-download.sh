#!/usr/bin/env bash
# Unzips the Mac download, opens the app as a person would, types with the system's own keystrokes, and
# checks that the app stays open and answers. Leaves mac-download.png.
# usage: test/mac-download.sh Homerow-Typing-Mac.zip
set -euo pipefail
tmp="$(mktemp -d)"
ditto -x -k "$1" "$tmp"
app="$tmp/Homerow Typing/Homerow Typing.app"
test -f "$tmp/Homerow Typing/READ ME FIRST.txt"
codesign --verify --deep --strict "$app"
lipo "$app/Contents/MacOS/Homerow Typing" -verify_arch arm64 x86_64
if grep -q "unknown command" "$app/Contents/MacOS/Homerow Typing"; then echo "The test controls are in the download."; exit 1; fi
if grep -rq "window.HISTORY=" "$app/Contents/Resources/app/data"; then echo "Typing history is in the download."; exit 1; fi
open "$app"
sleep 8
osascript <<'S'
tell application "System Events"
  tell process "Homerow Typing"
    set frontmost to true
    if (count of windows) is not 1 then error "no window"
    keystroke "hello"
    delay 1
    key code 53
    delay 1
    keystroke "theme: serika light"
    delay 1
  end tell
end tell
S
screencapture -x mac-download.png
osascript -e 'tell application "Homerow Typing" to quit'
sleep 3
if pgrep -x "Homerow Typing"; then echo "The app did not quit."; exit 1; fi
ls -d ~/Library/WebKit/io.github.typicalcisco.homerow-typing
echo "The download works."
