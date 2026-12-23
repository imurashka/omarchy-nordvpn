#!/bin/bash
# Draw the README pictures. Pass the folder that holds stats.svg.
# Needs ImageMagick and rsvg-convert.
set -euo pipefail

repo=$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)
out=${1:?Pass the folder that holds stats.svg.}
tmp=$(mktemp -d)
trap 'rm -rf "$tmp"' EXIT

source "$repo/tools/panel-strip.sh"
export SANDBOX_SCALE=2

capture() {
  "$repo/tools/look-panel.sh" --out "$tmp/$1.png" --state "$2" --language "$3" --set "view=$4" "${@:5}"
}

# Three states in three languages: off with Quick connect, Double VPN with
# Reconnect, Pause and Disconnect, and the pause lengths over Settings.
capture off off en favorites
capture double double de specialty
capture pause connected fr settings --set pauseOpen=true
hero=("$tmp/off.png" "$tmp/double.png" "$tmp/pause.png")
mapfile -t heights < <(magick identify -format "%h\n" "${hero[@]}")
if [[ ${heights[0]} != "${heights[1]}" || ${heights[0]} != "${heights[2]}" ]]; then
  echo "The hero panels must have the same height (en, de, fr: ${heights[*]} px)." >&2
  exit 1
fi
# The numbers card spans the row of three panels under them, in one picture.
rsvg-convert -z 2 "$out/stats.svg" -o "$tmp/stats.png"
panel_strip "$out/hero.png" 2600x1800 784 48 --under "$tmp/stats.png" "${hero[@]}"

# Two columns of features as wide as the hero's row: 2 x 1200 + 48 = 3 x 784 + 2 x 48.
rsvg-convert -z 2 "$out/features-1.svg" -o "$tmp/features-1.png"
rsvg-convert -z 2 "$out/features-2.svg" -o "$tmp/features-2.png"
height=$(magick identify -format %h "$tmp/features-1.png")
panel_strip "$out/features.png" "2600x$((height - 8 + 152))" 1200 48 "$tmp/features-1.png" "$tmp/features-2.png"
