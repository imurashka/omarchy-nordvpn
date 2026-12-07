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

files=(plugin/*.qml plugin/views/*.qml)
lint_status=0
# Any warning in the report fails, and so does a report that misses a file.
/usr/lib/qt6/bin/qmllint -I "$work" -I /usr/lib/qt6/qml --max-warnings -1 \
  --json report.json "${files[@]}" || lint_status=$?
issues=$(jq -r --argjson count "${#files[@]}" '
  if (.files | length) != $count then error("Incomplete qmllint report") else
    .files[] | .filename as $file | .warnings[]
    | "\($file):\(.line):\(.column): \(.message) [\(.id)]"
  end
' report.json)
if [[ -n $issues ]]; then
  printf '%s\n' "$issues" >&2
  exit 1
fi
(( lint_status == 0 )) || exit "$lint_status"
printf 'Manifest and %s QML files passed lint.\n' "${#files[@]}"
