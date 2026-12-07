#!/bin/bash
# The README's pictures, drawn from the code by the integration workflow:
#   hero.png    three panels side by side (German, English, French), rendered
#               offscreen by tools/look-panel.sh
#   stats.png   the card of test numbers (stats.svg from tools/ci/badges.mjs)
#
#   tools/ci/pictures.sh <dir with stats.svg>
# Needs ImageMagick and rsvg-convert (tools/ci/arch-setup.sh installs them).
set -euo pipefail

repo=$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)
out=$1
tmp=$(mktemp -d)
trap 'rm -rf "$tmp"' EXIT

export SANDBOX_SCALE=2
"$repo/tools/look-panel.sh" --state double --set view=specialty --language de --out "$tmp/1.png" >/dev/null
"$repo/tools/look-panel.sh" --state connected --out "$tmp/2.png" >/dev/null
"$repo/tools/look-panel.sh" --state connected --set view=locations --language fr --out "$tmp/3.png" >/dev/null
de_height=$(magick identify -format %h "$tmp/1.png")
en_height=$(magick identify -format %h "$tmp/2.png")
fr_height=$(magick identify -format %h "$tmp/3.png")
if [[ $de_height != "$en_height" || $fr_height != "$en_height" ]]; then
  echo "The hero panels must have the same height (German: ${de_height}px, English: ${en_height}px, French: ${fr_height}px)." >&2
  exit 1
fi
magick -background none -gravity north "$tmp/1.png" -size 40x1 xc:none "$tmp/2.png" -size 40x1 xc:none "$tmp/3.png" +append +repage "$out/hero.png"

rsvg-convert -z 2 "$out/stats.svg" -o "$out/stats.png"
