# Set panels in one row on a dark backdrop. Keep their tops in line.
# panel_strip <output> <canvas size> <panel width> <gap> [--fade-bottom <pixels>] [--under <image>] <panel>...
# With a fade, crop the row to the shortest panel and fade its bottom edge.
# With --under, frame the image like a panel as wide as the row and put it a
# gap below the row.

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
  scaled_height=$(( (height * to_width + width / 2) / width ))
}

panel_strip() {
  local out=$1 canvas=$2 panel_width=$3 gap=$4
  shift 4
  local fade=0 under="" shortest=0 panel scaled_height
  if [[ $1 == --fade-bottom ]]; then
    fade=$2
    shift 2
  fi
  if [[ $1 == --under ]]; then
    under=$2
    shift 2
  fi
  local row_width=$(( $# * (panel_width + gap) - gap ))
  local blur=$((panel_width / 55)) drop=$((panel_width / 75))
  local -a framed=() row=() crop=() below=()

  for panel; do
    if (( ${#framed[@]} )); then
      framed+=( \( -size "${gap}x1" xc:none \) )
    fi
    frame_panel "$panel" "$panel_width"
    if (( shortest == 0 || scaled_height < shortest )); then
      shortest=$scaled_height
    fi
  done
  row=("${framed[@]}")

  if (( fade > 0 )); then
    crop=(
      -crop "x${shortest}+0+0" +repage
      \( -size "${row_width}x${fade}" gradient:white-none
        -compose Copy -background white -gravity south -extent "${row_width}x${shortest}" \)
      -compose DstIn -composite -compose Over
    )
  fi

  if [[ -n $under ]]; then
    framed=()
    frame_panel "$under" "$row_width"
    below=( "${framed[@]}" -background none -gravity center -smush "$gap" )
  fi

  magick -respect-parentheses -size "$canvas" 'radial-gradient:#344553-#151c24' \
    \( \( "${row[@]}" -background none -gravity north +append +repage "${crop[@]}" \) \
      "${below[@]}" -gravity center -extent "$canvas" \
      \( +clone -background black -shadow "68x${blur}+0+${drop}" \) +swap \) \
    -background none -layers flatten -alpha off -strip -depth 8 -define png:compression-level=9 "$out"
}
