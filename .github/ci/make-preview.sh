#!/bin/bash
# Draw preview.png for the Marketplace from .github/ci/preview-card.mjs, with the
# test numbers of the latest green CI run on develop, which is what a release
# brings to main; the branch `badges` still has the numbers of the last release.
# Needs gh, node, rsvg-convert, ImageMagick and the JetBrainsMono Nerd Font.
set -euo pipefail

repo=$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)
tmp=$(mktemp -d)
trap 'rm -rf "$tmp"' EXIT

cd "$repo"
run=$(gh run list --workflow integration.yml --branch develop --status success --limit 1 --json databaseId --jq '.[0].databaseId')
[[ -n $run ]] || { echo "No green integration run on develop." >&2; exit 1; }
gh run download "$run" -n badges -D "$tmp/badges"
node .github/ci/preview-card.mjs "$tmp/badges" > "$tmp/preview.svg"
rsvg-convert -z 2 "$tmp/preview.svg" -o "$tmp/preview.png"
magick "$tmp/preview.png" +dither -posterize 128 -strip -define png:compression-level=9 preview.png
