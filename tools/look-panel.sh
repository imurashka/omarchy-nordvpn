#!/bin/bash
# Draws the panel (app/Panel.qml) the way it opens from the bar, in a
# quickshell of its own that renders offscreen: nothing shows on screen, no
# keyboard focus moves, and the running shell is left alone. `nordvpn` is
# tools/fake-nordvpn.sh in the state asked for, so the real connection is
# never touched. Saves a PNG and prints the QML errors and warnings of the
# plugin, as `omarchy agent look plugin` does for the bar icon.
#
#   tools/look-panel.sh [--state <state>] [--language <code>] [--out file.png] [--set property=value]... [--do <steps>] [--settings JSON] [--release <version>] [--var NAME=value]...
#
#   --state     connected (default), double (Double VPN), off, connecting,
#               paused, signed-out, consent (signed out, analytics consent
#               not given yet), daemon-down, no-access, blocked or
#               not-installed
#   --language  an Omarchy language code (ar, de, pt-BR...) for this render
#               only; the default is the language the shell uses now
#   --set       gives a property of the panel a value once it is open, as
#               JSON or else a string: --set view=settings; a dotted name
#               reaches into the panel: --set vpn.notices.error="Some error"
#   --do        steps of an integration case (`t` of shell.qml and `C` of common.js
#               in tests/integration/): --do 't.panel.activateSetting("account")'
#   --settings  the widget's entry in shell.json, for the favorites and
#               recent places: '{"favorites":["c:PL"],"recent":["c:DE"]}'
#   --release   the version of the plugin's latest GitHub release, for the
#               Update button: --release 9.0.0
#   --var       a variable of the fake nordvpn (tools/fake-nordvpn.sh), for a
#               place or group of your own: --var CITY="Port of Spain"
#
# The picture is one integration case, "LOOK", in the sandbox of all of them.
# The layer-shell window is the one thing an offscreen render cannot make,
# so qs.Ui's KeyboardPanel is swapped for tools/sandbox/KeyboardPanel.qml,
# which draws the same card in a plain item. The scale is the first
# monitor's, so the picture matches the bar's pixels.

set -uo pipefail

repo=$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)
omarchy=${OMARCHY_PATH:-/usr/share/omarchy}
usage="Usage: tools/look-panel.sh [--state <state>] [--language <code>] [--out file.png] [--set property=value]... [--do <steps>] [--settings JSON] [--release <version>] [--var NAME=value]..."

state=connected
language=""
out=""
vars=()
release=""
steps=""
sets="{}"
settings=null
while (( $# )); do
  case $1 in
    --state) state=${2:?--state needs a state}; shift 2 ;;
    --language) language=${2:?--language needs a code}; shift 2 ;;
    --out) out=${2:?--out needs a file}; shift 2 ;;
    --settings) settings=${2:?--settings needs JSON}; shift 2 ;;
    --release) release=${2:?--release needs a version}; shift 2 ;;
    --do) steps=${2:?--do needs steps}; shift 2 ;;
    --var) vars+=("${2:?--var needs NAME=value}"); shift 2 ;;
    --set)
      if [[ ${2:-} != [A-Za-z_]*=* ]]; then
        echo "--set takes property=value, like --set view=settings" >&2
        exit 2
      fi
      sets=$(jq -ac --arg key "${2%%=*}" --arg value "${2#*=}" '. + {($key): ($value | try fromjson catch $value)}' <<<"$sets")
      shift 2 ;;
    -h|--help) echo "$usage"; exit 0 ;;
    *) echo "$usage" >&2; exit 2 ;;
  esac
done
[[ -n $language ]] || language=$(head -n 1 "${OMARCHY_LANGUAGE_FILE:-${XDG_CONFIG_HOME:-$HOME/.config}/omarchy/language}" 2>/dev/null)
language=${language:-en}
if ! jq -e --arg code "$language" 'has($code)' "$omarchy/default/i18n/locales.json" >/dev/null 2>&1; then
  echo "Unknown language '$language'; one of: $(jq -r 'keys | join(" ")' "$omarchy/default/i18n/locales.json")" >&2
  exit 2
fi
if ! jq -e 'type == "object" or . == null' >/dev/null 2>&1 <<<"$settings"; then
  echo "--settings takes a JSON object" >&2
  exit 2
fi

work=$(mktemp -d)
trap 'rm -rf "$work"' EXIT

# shellcheck source=tools/sandbox/sandbox.sh
source "$repo/tools/sandbox/sandbox.sh"
sandbox "$work" "$language"
# "not-installed" is no state of the client.
installed=true preset=$state
[[ $state != not-installed ]] || installed=false preset=off
options=$(jq -anc --arg state "$preset" --argjson installed "$installed" --argjson settings "$settings" --arg release "$release" \
  '{ id: "LOOK", title: "a picture", state: $state, installed: $installed, release: $release, vars: $ARGS.positional } + (if $settings then { $settings } else {} end)' --args -- "${vars[@]}")
cat >"$work/config/cases.js" <<EOF
.pragma library
.import "common.js" as C
var LOOK = $options
function all() { return [LOOK] }
LOOK.run = function(t) {
  // What the panel shows only when curl has brought it.
  t.check(t.until(function() { return (t.vpn.loadName === "" || t.vpn.serverLoad >= 0) && (LOOK.release === "" || t.vpn.latestRelease) }, 20000), "no answer of curl")
  var sets = $sets
  for (var key in sets) {
    // A dotted name reaches into an object of the panel: vpn.autoConnectPlace.
    var path = key.split("."), name = path.pop(), target = t.panel, owner = null
    path.forEach(function(p) { owner = target; target = target && target[p] })
    if (!target || !(name in target)) { t.check(false, "--set " + key + ": the panel has no property " + key); return }
    target[name] = sets[key]
    // Nobody hears of a change inside a plain object (vpn.notices.error), so its owner gets a new one.
    if (owner && !("objectName" in target)) owner[path[path.length - 1]] = Object.assign({}, target)
  }
  $steps
  // The animations end, and the text cursor has blinked once and shows.
  t.wait(1000)
  t.shot(t.work + "/shot.png")
}
EOF

CASES_RUN=LOOK timeout 60 "${sandbox_shell[@]}" >"$work/log" 2>&1 </dev/null

# Quickshell notes every plugin folder as outside of its config: not a problem.
# After the case the panel is taken down.
problems=$( (sed '/CASE LOOK /q' "$work/log" | grep -E "WARN|ERROR" | grep -v qmlscanner | grep -F -e "$repo/app" -e "$repo/texts" -e "Ui/KeyboardPanel.qml"
  sed -n 's/^.*CASE LOOK fail: //p' "$work/log") | sed -E 's/^ *(WARN|ERROR)[^:]*: //' | sort -u | head -20)
if [[ ! -s $work/shot.png ]]; then
  echo "The panel did not render." >&2
  echo "${problems:-$(tail -n 5 "$work/log")}" >&2
  exit 1
fi
[[ -n $out ]] || out=$(mktemp --suffix=.png -p "${TMPDIR:-/tmp}" look-panel-XXXXXX)
cp "$work/shot.png" "$out"
echo "screenshot: $out ($state, $language, $(grep -oP 'CASE_LOG saved \K\S+' "$work/log") at scale $sandbox_scale)"
if [[ -n $problems ]]; then
  echo "problems:"
  echo "$problems"
  exit 1
fi
