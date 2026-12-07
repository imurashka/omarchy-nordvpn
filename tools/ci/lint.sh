#!/bin/bash
set -euo pipefail

repo=$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)
omarchy=$(realpath "${OMARCHY_PATH:-/usr/share/omarchy}")
omarchy-plugin-validate "$repo"

# Let qmllint find the shell as qs and pick up Omarchy's settings.
work=$(mktemp -d)
trap 'rm -r -- "$work"' EXIT
ln -s "$omarchy/shell" "$work/qs"
ln -s "$repo/plugin" "$work/plugin"
cp "$omarchy/shell/.qmllint.ini" "$work/"
cd "$work"

# Allow the three existing unused qs.Ui imports at these lines.
known=""
for location in plugin/HeroBar.qml:4 plugin/LocationsView.qml:4 plugin/StatsCard.qml:3; do
  file=${location%:*}
  line=${location##*:}
  if [[ -f $file && $(sed -n "${line}p" "$file") == 'import qs.Ui' ]]; then
    known+="$location"$'\n'
  fi
done

files=(plugin/*.qml)
lint_status=0
# Check warnings in the report so only the exceptions above can pass.
/usr/lib/qt6/bin/qmllint -I "$work" -I /usr/lib/qt6/qml --max-warnings -1 \
  --json report.json "${files[@]}" || lint_status=$?
issues=$(jq -r --argjson count "${#files[@]}" --arg known "$known" '
  if (.files | length) != $count then error("Incomplete qmllint report") else
    ($known | split("\n")) as $allowed
    | .files[] | .filename as $file | .warnings[]
    | "\($file):\(.line)" as $location
    | select(.id != "unused-imports" or ($allowed | index($location)) == null)
    | "\($location):\(.column): \(.message) [\(.id)]"
  end
' report.json)
if [[ -n $issues ]]; then
  printf '%s\n' "$issues" >&2
  exit 1
fi
(( lint_status == 0 )) || exit "$lint_status"
printf 'Manifest and %s QML files passed lint.\n' "${#files[@]}"
