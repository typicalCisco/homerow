#!/usr/bin/env bash
# Installs or updates Homerow for this user. No root needed; your results are kept.
#   ./install.sh            install or update
#   ./install.sh --remove   remove the app but keep your results
set -eu
src="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
data="${XDG_DATA_HOME:-$HOME/.local/share}"
home="$data/homerow"
bin="$HOME/.local/bin"
entry="$data/applications/homerow.desktop"

if [[ ${1:-} == --remove ]]; then
  rm -rf "$home/app"
  rm -f "$bin/homerow" "$entry"
  echo "Homerow is removed. Your results are still in $home/profile."
  exit 0
fi

mkdir -p "$home" "$bin" "$data/applications"
rm -rf "$home/app"
cp -r "$src/app" "$home/app"
install -m 755 "$src/homerow" "$bin/homerow"
cat >"$entry" <<EOF
[Desktop Entry]
Version=1.0
Type=Application
Name=Homerow
Comment=Offline typing practice
Exec="$bin/homerow"
Icon=$home/app/icon.png
Terminal=false
StartupNotify=true
Categories=Education;Utility;
Keywords=typing;wpm;keyboard;practice;
EOF
command -v update-desktop-database >/dev/null && update-desktop-database "$data/applications" 2>/dev/null || true
echo "Homerow is installed. Open your app launcher and type: homerow"
