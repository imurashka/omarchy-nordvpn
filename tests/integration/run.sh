#!/bin/bash
# Runs the integration cases of tests/integration/ (tests/README.md): the
# whole panel in an offscreen quickshell (tools/sandbox/sandbox.sh), the
# fake `nordvpn` keeping its state between calls, QtTest pressing the keys
# and clicking. Nothing shows on screen, no keyboard focus moves, and the
# real client, terminal and network are never touched.
#
#   tests/integration/run.sh [ID or prefix-]...    tests/integration/run.sh KEY-01 ACT-
#   tests/integration/run.sh [--language en] [--part 1/12] [ID or prefix-]...
#   tests/integration/run.sh --bar [ID or prefix-]...
#
# The cases run in several sandboxes at once (CASES_JOBS, three for each CPU
# up to 12 by default: a case mostly waits), each with its own fake, cache and
# quickshell. Prints one line per case (pass, or fail with what was wrong and
# the title under it) when its sandbox ends, then the failures again and the
# counts. A QML warning of the plugin fails the case it came in, and so does a
# hang of two minutes. Exits 1 when a case failed, when one did not run
# (cases.mjs counts them), and when none ran.
# --language runs only the cases of one language (Omarchy's code, as in
# texts/), --part only every n-th of them: a PR runs the English ones in
# parts, one CI job each (.github/workflows/tests.yml).
# --bar prints the cases done by hand in the real bar instead, as a list.

set -uo pipefail

repo=$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)

if [[ ${1:-} == --bar ]]; then
  shift
  exec node "$repo/tests/integration/cases.mjs" bar "$@"
fi

language="" part=1/1
while [[ ${1:-} == --* ]]; do
  case $1 in
    --language) language=${2:?--language needs a code, like en} ;;
    --part) part=${2:?--part needs a part and a count, like 1/12} ;;
    *) echo "Unknown option: $1" >&2; exit 1 ;;
  esac
  shift 2
done
if [[ ! $part =~ ^([1-9][0-9]*)/([1-9][0-9]*)$ ]] || (( BASH_REMATCH[1] > BASH_REMATCH[2] )); then
  echo "--part needs a part and a count, like 1/12, not $part" >&2
  exit 1
fi

only="$*"
jobs=${CASES_JOBS:-$(( 3 * $(nproc) < 12 ? 3 * $(nproc) : 12 ))}
languages=$(node "$repo/tests/integration/cases.mjs" languages "$@") || exit 1
[[ -z $language ]] || languages=$(grep -xF -- "$language" <<<"$languages")
if [[ -z $languages ]]; then
  echo "No scripted cases match: ${language:+--language $language }$only" >&2
  exit 1
fi
expected=$(node "$repo/tests/integration/cases.mjs" count "$part" "$languages" "$@") || exit 1
if (( expected == 0 )); then
  echo "No case to run in part $part${only:+ of $only}" >&2
  exit 1
fi
(( jobs > expected )) && jobs=$expected

top=$(mktemp -d)
# Ctrl+C does not reach the shards: a background job ignores it.
trap 'kill $(jobs -p) 2>/dev/null; wait; rm -rf "$top"' EXIT

# shellcheck source=tools/sandbox/sandbox.sh
source "$repo/tools/sandbox/sandbox.sh"
url=$(jq -Rrn --arg path "$repo/app/Panel.qml" '"file://" + ($path | split("/") | map(@uri) | join("/"))')

# One shard of the cases of one language, in a sandbox of its own: the
# shell reads the language once. A shard whose quickshell dies goes on
# after the case it died in, which fails.
shard() {
  local language=$1 index=$2 count=$3
  local work="$top/$language.$index"
  mkdir -p "$work"
  sandbox "$work" "$repo/tests/integration/shell.qml"
  cp "$repo"/tests/integration/*.js "$work/config/"
  # The plugin's own modules, for the cases that ask what a row says.
  mkdir -p "$work/config/app" && cp -r "$repo"/app/logic "$work/config/app/"
  echo "$language" >"$work/language"
  # The keyboard of t.hold (shell.qml): Qt reads its events from this pipe. Its
  # plugin takes only a path that starts with /dev/.
  mkfifo "$work/keys"
  local after="" shell="" watch=""
  trap 'kill -9 $shell $watch 2>/dev/null; exit' TERM
  while true; do
    env "${sandbox_env[@]}" OMARCHY_LANGUAGE_FILE="$work/language" \
      QT_QPA_GENERIC_PLUGINS="evdevkeyboard:/dev/..$work/keys" \
      CASES_WORK="$work" CASES_FAKE="$repo/tools/fake-nordvpn.sh" CASES_PANEL_URL="$url" \
      CASES_LANGUAGE="$language" CASES_ONLY="$only" CASES_AFTER="$after" CASES_PART="$part" CASES_SHARD="$index/$count" \
      quickshell -p "$work/config" --no-color >"$work/log" 2>&1 </dev/null &
    shell=$!
    # A case that hangs writes nothing more to the log.
    while sleep 5; do (( EPOCHSECONDS - $(stat -c %Y "$work/log") < 120 )) || kill -9 "$shell"; done >/dev/null 2>&1 &
    watch=$!
    wait "$shell" 2>/dev/null
    kill "$watch"
    # A TypeError counts in any file: the shell's own ones throw on what the
    # plugin gives them. Not a list that is destroyed while Qt still builds its
    # rows ("during incubation"): a case can end at any moment.
    awk -v plugin="$repo/app/" -v sandbox="'$language', shard $index" '
      function failed(line) { print line; print "  " title }
      match($0, /CASE_START [^ ]+/) {
        id = substr($0, RSTART + 11, RLENGTH - 11); title = substr($0, RSTART + RLENGTH + 1); warning = ""
      }
      /WARN|ERROR/ { problems = problems "\n" $0 }
      /ERROR/ { problem = $0 }
      /WARN|ERROR/ && /\.(qml|js)[:[]/ && !/during incubation/ && (index($0, plugin) || /TypeError/) && warning == "" {
        at = index($0, plugin)
        warning = substr($0, at ? at + length(plugin) : 1)
      }
      match($0, /CASE_LOG .*/) { print "  log: " substr($0, RSTART + 9) }
      match($0, /CASE [^ ]+ (pass|fail).*/) {
        line = substr($0, RSTART + 5)
        if (warning != "" && sub(/ pass$/, "", line)) line = line " fail: QML warning: " warning
        if (line ~ / pass$/) print line; else failed(line)
      }
      /CASES_DONE/ { done = 1 }
      END {
        if (done) exit
        if (id == "") print "quickshell fail: did not start in " sandbox ":" problems
        else failed(id " fail: quickshell crashed or hung (" problem ")")
      }' "$work/log" | flock "$top/print" tee -a "$work/results"
    grep -q CASES_DONE "$work/log" && break
    after=$(grep -oE 'CASE_START \S+' "$work/log" | tail -1 | cut -d' ' -f2)
    [[ -n $after ]] || break
  done
}

# English carries most cases, so it is split; each other language is one shard.
# A background job of a script starts with SIGINT ignored, and so does its
# quickshell, as Omarchy's shell does.
running=0
if grep -qx en <<<"$languages"; then
  for i in $(seq 0 $((jobs - 1))); do
    shard en "$i" "$jobs" &
    running=$((running + 1))
  done
fi
for language in $languages; do
  [[ $language == en ]] && continue
  if (( running >= jobs )); then wait -n; running=$((running - 1)); fi
  shard "$language" 0 1 &
  running=$((running + 1))
done
wait

pass=$(cat "$top"/*/results | grep -cE '^\S+ pass$')
fail=$(cat "$top"/*/results | grep -cE '^\S+ fail')
(( fail == 0 )) || { echo "Failed:"; grep -hEA1 --no-group-separator '^\S+ fail' "$top"/*/results; }
echo "passed $pass, failed $fail"
if (( pass + fail != expected )); then
  echo "Only $((pass + fail)) of $expected cases ran. Is every case file in the list of tests/integration/shell.qml?" >&2
  exit 1
fi
(( fail == 0 ))
