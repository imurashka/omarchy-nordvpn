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
  "$repo/tools/look-panel.sh" --out "$tmp/$1.png" --state "$2" --language "$3" --set "view=$4"
}

capture favorites connected en favorites
capture specialty double en specialty
capture settings connected en settings
hero=("$tmp/favorites.png" "$tmp/specialty.png" "$tmp/settings.png")
mapfile -t heights < <(magick identify -format '%h\n' "${hero[@]}")
if [[ ${heights[0]} != "${heights[1]}" || ${heights[0]} != "${heights[2]}" ]]; then
  echo "The hero panels must have the same height (Favorites, Specialty, Settings: ${heights[*]} px)." >&2
  exit 1
fi
panel_strip "$out/hero.png" 2600x1504 784 48 "${hero[@]}"

states=()
for state in off connecting paused signed-out; do
  capture "$state" "$state" en favorites
  states+=("$tmp/$state.png")
done
# End at the bottom of the sign-in card so the state buttons stand out.
panel_strip "$out/states.png" 2600x520 568 40 --fade-bottom 40 "${states[@]}"

languages=()
for code in de ru ja ar; do
  capture "$code" connected "$code" favorites
  languages+=("$tmp/$code.png")
done
panel_strip "$out/languages.png" 2600x1092 568 40 --fade-bottom 40 "${languages[@]}"

# The card spans the hero's row of three panels: 3 x 784 + 2 x 48 = 2448 px.
rsvg-convert -z 2 "$out/stats.svg" -o "$tmp/stats.png"
panel_strip "$out/stats.png" 2600x392 2448 0 "$tmp/stats.png"
