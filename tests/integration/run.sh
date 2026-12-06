#!/bin/bash
# Runs the integration cases of tests/integration/ (tests/README.md): the
# whole panel in an offscreen quickshell (tools/look-panel/sandbox.sh), the
# fake `nordvpn` keeping its state between calls, QtTest pressing the keys
# and clicking. Nothing shows on screen, no keyboard focus moves, and the
# real client, terminal and network are never touched.
#
#   tests/integration/run.sh [ID or prefix-]...    tests/integration/run.sh KEY-01 ACT-
#   tests/integration/run.sh --bar [ID or prefix-]...
#
# The cases run in several sandboxes at once (CASES_JOBS, the number of
# CPUs up to 6 by default), each with its own fake, cache and quickshell.
# Prints one line per case (pass, fail with what was wrong, or blocked with
# why it cannot run here), then the counts. Exits 1 when a case failed.
# --bar prints the cases done by hand in the real bar instead, as a list.

set -uo pipefail

repo=$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)

if [[ ${1:-} == --bar ]]; then
  shift
  # The case files are QML JavaScript libraries: node reads their lists with
  # the two QML lines dropped and Qt standing in for the key codes.
  exec node -e '
    const fs = require("fs"), dir = process.argv[1], only = process.argv.slice(2)
    const Qt = new Proxy({}, { get: () => 0 })
    const all = []
    for (const f of fs.readdirSync(dir).filter(f => f.endsWith(".js") && f !== "common.js").sort()) {
      const src = fs.readFileSync(dir + "/" + f, "utf8").replace(/^\.(pragma|import).*$/gm, "")
      all.push(...new Function("Qt", "C", src + "\nreturn cases")(Qt, {}).filter(c => c.bar))
    }
    const picked = all.filter(c => only.length === 0 || only.some(o => c.id === o || (o.endsWith("-") && c.id.startsWith(o))))
    for (const c of picked) console.log(`${c.id} (P${c.p}): ${c.bar}\n  expected: ${c.expected}`)
    console.log(`${picked.length} cases in the real bar`)
  ' "$repo/tests/integration" "$@"
fi

only="$*"
jobs=${CASES_JOBS:-$(( $(nproc) < 6 ? $(nproc) : 6 ))}

top=$(mktemp -d)
trap 'rm -rf "$top"' EXIT

# shellcheck source=tools/look-panel/sandbox.sh
source "$repo/tools/look-panel/sandbox.sh"
url=$(jq -Rrn --arg path "$repo/plugin/Panel.qml" '"file://" + ($path | split("/") | map(@uri) | join("/"))')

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
  mkdir -p "$work/config/plugin" && cp "$repo"/plugin/*.js "$work/config/plugin/"
  echo "$language" >"$work/language"
  local after="" results="$work/results"
  : >"$results"
  while true; do
    env "${sandbox_env[@]}" OMARCHY_LANGUAGE_FILE="$work/language" \
      CASES_WORK="$work" CASES_FAKE="$repo/tools/fake-nordvpn.sh" CASES_PANEL_URL="$url" \
      CASES_LANGUAGE="$language" CASES_ONLY="$only" CASES_AFTER="$after" CASES_SHARD="$index/$count" \
      env --default-signal=INT timeout 1800 quickshell -p "$work/config" --no-color >"$work/log" 2>&1 </dev/null
    grep -oE 'CASE (\S+) (pass|fail|blocked).*' "$work/log" | sed 's/^CASE //' >>"$results"
    grep "CASE_LOG" "$work/log" | sed 's/^.*CASE_LOG /  log: /' >>"$work/notes"
    grep -q CASES_DONE "$work/log" && break
    after=$(grep -oE 'CASE_START \S+' "$work/log" | tail -1 | cut -d' ' -f2)
    if [[ -z $after ]]; then
      { echo "The run in '$language' did not start:"; grep -E "ERROR|WARN" "$work/log" | tail -20; } >>"$work/notes"
      break
    fi
    echo "$after fail: quickshell crashed or hung ($(grep -E 'ERROR' "$work/log" | tail -1 | sed -E 's/^ *ERROR: //'))" >>"$results"
  done
}

# English carries most cases, so it is split; each other language is one shard.
languages=$(grep -ohE 'language: "[a-zA-Z-]+"' "$repo"/tests/integration/*.js | cut -d'"' -f2 | sort -u)
running=0
for i in $(seq 0 $((jobs - 1))); do
  # A background job of a script starts with SIGINT ignored, and its children
  # inherit that: quickshell gets it back (env --default-signal in shard), so
  # the fake can take the SIGINT with which the panel cancels a connect.
  shard en "$i" "$jobs" &
  running=$((running + 1))
done
for language in $languages; do
  [[ $language == en ]] && continue
  if (( running >= jobs )); then wait -n; running=$((running - 1)); fi
  shard "$language" 0 1 &
  running=$((running + 1))
done
wait

cat "$top"/*/notes 2>/dev/null
cat "$top"/*/results | sort -V >"$top/results"
cat "$top/results"
pass=$(grep -c ' pass$' "$top/results")
fail=$(grep -c ' fail' "$top/results")
blocked=$(grep -c ' blocked' "$top/results")
echo "passed $pass, failed $fail, blocked $blocked"
(( fail == 0 ))
