#!/bin/bash
# Draw preview.png for the Marketplace from .github/ci/preview-card.mjs, with the
# test numbers of the latest CI run on main (the branch `badges`).
# Needs node, rsvg-convert, ImageMagick and the JetBrainsMono Nerd Font.
set -euo pipefail

repo=$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)
tmp=$(mktemp -d)
trap 'rm -rf "$tmp"' EXIT

git -C "$repo" fetch -q origin badges
for name in unit integration coverage; do
  git -C "$repo" show "origin/badges:$name.json" > "$tmp/$name.json"
done
node "$repo/.github/ci/preview-card.mjs" "$tmp" > "$tmp/preview.svg"
rsvg-convert -z 2 "$tmp/preview.svg" -o "$tmp/preview.png"
magick "$tmp/preview.png" +dither -posterize 128 -strip -define png:compression-level=9 "$repo/preview.png"
