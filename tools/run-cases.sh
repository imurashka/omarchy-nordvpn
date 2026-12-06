#!/bin/bash
# Runs the `sandbox` cases of docs/qa/ that tools/cases/cases.js scripts:
# the whole panel in an offscreen quickshell (tools/look-panel/sandbox.sh),
# the fake `nordvpn` keeping its state between calls, QtTest pressing the
# keys and clicking. Nothing shows on screen, no keyboard focus moves, and
# the real client, terminal and network are never touched.
#
#   tools/run-cases.sh [ID or prefix-]...     tools/run-cases.sh KEY-01 ACT-
#
# Prints one line per case (pass, fail with what was wrong, or blocked with
# why it cannot run here), then the counts. Exits 1 when a case failed.

set -uo pipefail

repo=$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)
only="$*"

work=$(mktemp -d)
trap 'rm -rf "$work"' EXIT

# shellcheck source=tools/look-panel/sandbox.sh
source "$repo/tools/look-panel/sandbox.sh"
sandbox "$work" "$repo/tools/cases/shell.qml"
cp "$repo"/tools/cases/*.js "$work/config/"
# The plugin's own modules, for the cases that ask what a row says.
mkdir -p "$work/config/plugin" && cp "$repo"/plugin/*.js "$work/config/plugin/"

url=$(jq -Rrn --arg path "$repo/plugin/Panel.qml" '"file://" + ($path | split("/") | map(@uri) | join("/"))')

# One quickshell for each language the cases use: the shell reads it once.
languages=$( (echo en; grep -ohE 'language: "[a-zA-Z-]+"' "$repo"/tools/cases/*.js | cut -d'"' -f2) | sort -u)
results="$work/results"
: >"$results"
for language in $languages; do
  echo "$language" >"$work/language"
  after=""
  while true; do
    env "${sandbox_env[@]}" OMARCHY_LANGUAGE_FILE="$work/language" \
      CASES_WORK="$work" CASES_FAKE="$repo/tools/fake-nordvpn.sh" CASES_PANEL_URL="$url" \
      CASES_LANGUAGE="$language" CASES_ONLY="$only" CASES_AFTER="$after" \
      timeout 1800 quickshell -p "$work/config" --no-color >"$work/log" 2>&1 </dev/null
    grep -oE 'CASE (\S+) (pass|fail|blocked).*' "$work/log" | sed 's/^CASE //' >>"$results"
    grep "CASE_LOG" "$work/log" | sed 's/^.*CASE_LOG /  log: /'
    grep -q CASES_DONE "$work/log" && break
    # The shell died in a case: that case fails, and the run goes on after it.
    after=$(grep -oE 'CASE_START \S+' "$work/log" | tail -1 | cut -d' ' -f2)
    if [[ -z $after ]]; then
      echo "The run in '$language' did not start:" >&2
      grep -E "ERROR|WARN" "$work/log" | tail -20 >&2
      break
    fi
    echo "$after fail: quickshell crashed or hung ($(grep -E 'ERROR' "$work/log" | tail -1 | sed -E 's/^ *ERROR: //'))" >>"$results"
  done
done

sort -V "$results"
pass=$(grep -c ' pass$' "$results")
fail=$(grep -c ' fail' "$results")
blocked=$(grep -c ' blocked' "$results")
echo "passed $pass, failed $fail, blocked $blocked"
(( fail == 0 ))
