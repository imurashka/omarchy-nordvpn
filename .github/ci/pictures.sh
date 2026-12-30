#!/bin/bash
# Draw the README pictures. Pass the folder that holds stats.svg.
# Needs ImageMagick and rsvg-convert.
set -euo pipefail

repo=$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)
out=${1:?Pass the folder that holds stats.svg.}
tmp=$(mktemp -d)
trap 'rm -rf "$tmp"' EXIT

# Append to the array `framed` one image with the rounded frame of a panel,
# scaled to the width.
frame_panel() {
  local panel=$1 to_width=$2 width height
  read -r width height < <(magick identify -format '%w %h\n' "$panel")
  # Replace the square frame with one that follows the rounded corners.
  width=$((width - 8))
  height=$((height - 8))
  framed+=(
    \( "$panel" -shave 4x4 +repage
      \( -size "${width}x${height}" xc:black -fill white
        -draw "roundrectangle 0,0,$((width - 1)),$((height - 1)) 26,26" \)
      -alpha off -compose CopyOpacity -composite -compose Over
      -fill none -stroke '#59666d' -strokewidth 2
      -draw "roundrectangle 1,1,$((width - 2)),$((height - 2)) 25,25"
      -resize "${to_width}x" \)
  )
}

# Set panels in one row on a dark backdrop. Keep their tops in line.
# panel_strip <output> <canvas size> <panel width> <gap> [--under <image>] <panel>...
# With --under, frame the image like a panel as wide as the row and put it a
# gap below the row.
panel_strip() {
  local out=$1 canvas=$2 panel_width=$3 gap=$4
  shift 4
  local under="" panel
  if [[ $1 == --under ]]; then
    under=$2
    shift 2
  fi
  local row_width=$(( $# * (panel_width + gap) - gap ))
  local blur=$((panel_width / 55)) drop=$((panel_width / 75))
  local -a framed=() row=() below=()

  for panel; do
    if (( ${#framed[@]} )); then
      framed+=( \( -size "${gap}x1" xc:none \) )
    fi
    frame_panel "$panel" "$panel_width"
  done
  row=("${framed[@]}")

  if [[ -n $under ]]; then
    framed=()
    frame_panel "$under" "$row_width"
    below=( "${framed[@]}" -background none -gravity center -smush "$gap" )
  fi

  magick -respect-parentheses -size "$canvas" 'radial-gradient:#344553-#151c24' \
    \( \( "${row[@]}" -background none -gravity north +append +repage \) \
      "${below[@]}" -gravity center -extent "$canvas" \
      \( +clone -background black -shadow "68x${blur}+0+${drop}" \) +swap \) \
    -background none -layers flatten -alpha off -strip -depth 8 -define png:compression-level=9 "$out"
}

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
