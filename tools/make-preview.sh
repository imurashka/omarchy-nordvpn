#!/bin/bash
# Draw preview.png for the Marketplace. Needs ImageMagick.
set -euo pipefail

repo=$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)
tmp=$(mktemp -d)
trap 'rm -rf "$tmp"' EXIT

source "$repo/tools/panel-strip.sh"
export SANDBOX_SCALE=2

"$repo/tools/look-panel.sh" --state connected --language en --set view=favorites --out "$tmp/favorites.png"
"$repo/tools/look-panel.sh" --state double --language en --set view=specialty --out "$tmp/specialty.png"
panel_strip "$tmp/preview.png" 1280x800 416 44 "$tmp/favorites.png" "$tmp/specialty.png"
magick "$tmp/preview.png" +dither -posterize 128 -strip -define png:compression-level=9 "$repo/preview.png"
