#!/bin/bash
# Draws the panel (plugin/Panel.qml) the way it opens from the bar, in a
# quickshell of its own that renders offscreen: nothing shows on screen, no
# keyboard focus moves, and the running shell is left alone. `nordvpn` is
# tools/fake-nordvpn.sh in the state asked for, so the real connection is
# never touched. Saves a PNG and prints the QML errors and warnings of the
# plugin, as `omarchy agent look plugin` does for the bar icon.
#
#   tools/look-panel.sh [--state <state>] [--language <code>] [--out file.png] [--set property=value]... [--settings JSON] [--release <version>] [--var NAME=value]...
#
#   --state     connected (default), double (Double VPN), off, connecting,
#               paused, signed-out, consent (signed out, analytics consent
#               not given yet), daemon-down, no-access or blocked
#   --language  an Omarchy language code (ar, de, pt-BR...) for this render
#               only; the default is the language the shell uses now
#   --set       gives a property of the panel a value once it is open, as
#               JSON or else a string: --set view=settings; a dotted name
#               reaches into the panel: --set vpn.lastError="Some error"
#   --settings  the widget's entry in shell.json, for the favorites and
#               recent places: '{"favorites":["c:PL"],"recent":["c:DE"]}'
#   --release   the version of the plugin's latest GitHub release, for the
#               Update button: --release 9.0.0
#   --var       a variable of the fake nordvpn (tools/fake-nordvpn.sh), for a
#               place or group of your own: --var CITY="Port of Spain"
#
# The layer-shell window is the one thing an offscreen render cannot make,
# so qs.Ui's KeyboardPanel is swapped for tools/look-panel/KeyboardPanel.qml,
# which draws the same card in a plain item. The scale is the first
# monitor's, so the picture matches the bar's pixels.

set -uo pipefail

repo=$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)
omarchy=${OMARCHY_PATH:-/usr/share/omarchy}
usage="Usage: tools/look-panel.sh [--state <state>] [--language <code>] [--out file.png] [--set property=value]... [--settings JSON] [--release <version>] [--var NAME=value]..."
states="connected double off connecting paused signed-out consent daemon-down no-access blocked"

state=connected
language=""
out=""
vars=()
sets="{}"
settings='{"favorites":["c:PL","c:GB","t:US:New York"],"recent":["c:PL","c:NL","g:Double_VPN","c:DE","c:SE","t:JP:Tokyo"]}'
while (( $# )); do
  case $1 in
    --state) state=${2:?--state needs a state}; shift 2 ;;
    --language) language=${2:?--language needs a code}; shift 2 ;;
    --out) out=${2:?--out needs a file}; shift 2 ;;
    --settings) settings=${2:?--settings needs JSON}; shift 2 ;;
    --release) release=${2:?--release needs a version}; shift 2 ;;
    --var) vars+=("${2:?--var needs NAME=value}"); shift 2 ;;
    --set)
      if [[ ${2:-} != [A-Za-z_]*=* ]]; then
        echo "--set takes property=value, like --set view=settings" >&2
        exit 2
      fi
      sets=$(jq -c --arg key "${2%%=*}" --arg value "${2#*=}" '. + {($key): ($value | try fromjson catch $value)}' <<<"$sets")
      shift 2 ;;
    -h|--help) echo "$usage"; exit 0 ;;
    *) echo "$usage" >&2; exit 2 ;;
  esac
done
if [[ " $states " != *" $state "* ]]; then
  echo "Unknown state '$state'; one of: $states" >&2
  exit 2
fi
if [[ -n $language ]] && ! jq -e --arg code "$language" 'has($code)' "$omarchy/default/i18n/locales.json" >/dev/null 2>&1; then
  echo "Unknown language '$language'; one of: $(jq -r 'keys | join(" ")' "$omarchy/default/i18n/locales.json")" >&2
  exit 2
fi
if ! jq -e 'type == "object"' >/dev/null 2>&1 <<<"$settings"; then
  echo "--settings takes a JSON object" >&2
  exit 2
fi
[[ -n $out ]] || out=$(mktemp --suffix=.png -p "${TMPDIR:-/tmp}" look-panel-XXXXXX)

work=$(mktemp -d)
trap 'rm -rf "$work"' EXIT

# shellcheck source=tools/look-panel/sandbox.sh
source "$repo/tools/look-panel/sandbox.sh"
sandbox "$work" "$repo/tools/look-panel/shell.qml"
bash "$repo/tools/fake-nordvpn.sh" init "$state" "${vars[@]}"
[[ -n ${release:-} ]] && echo "$release" >"$work/fake/release"

# The language: Commons.I18n takes the file OMARCHY_LANGUAGE_FILE names over
# ~/.config/omarchy/language, so the user's choice is never touched.
language_env=()
if [[ -n $language ]]; then
  echo "$language" >"$work/language"
  language_env=(OMARCHY_LANGUAGE_FILE="$work/language")
fi

scale=$sandbox_scale
url=$(jq -Rrn --arg path "$repo/plugin/Panel.qml" '"file://" + ($path | split("/") | map(@uri) | join("/"))')

env "${language_env[@]}" "${sandbox_env[@]}" \
  LOOK_PANEL_URL="$url" LOOK_PANEL_OUT="$work/shot.png" LOOK_PANEL_SETS="$sets" LOOK_PANEL_SETTINGS="$settings" \
  timeout 30 quickshell -p "$work/config" --no-color >"$work/log" 2>&1 </dev/null

# Quickshell notes every plugin folder as outside of its config: not a problem.
problems=$( (grep -E "WARN|ERROR" "$work/log" | grep -v qmlscanner | grep -F -e "$repo/plugin" -e "$repo/texts" -e "Ui/KeyboardPanel.qml"
  grep "LOOK_ERROR" "$work/log" | sed 's/^.*LOOK_ERROR //') | sed -E 's/^ *(WARN|ERROR)[^:]*: //' | sort -u | head -20)
if [[ ! -s $work/shot.png ]]; then
  echo "The panel did not render." >&2
  [[ -n $problems ]] && echo "$problems" >&2
  exit 1
fi
cp "$work/shot.png" "$out"
echo "screenshot: $out ($state${language:+, $language}, $(grep -oE 'LOOK_SAVED [0-9]+x[0-9]+' "$work/log" | cut -d' ' -f2) at scale $scale)"
if [[ -n $problems ]]; then
  echo "problems:"
  echo "$problems"
  exit 1
fi
