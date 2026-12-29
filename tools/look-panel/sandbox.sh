# The sandbox tools/look-panel.sh and tests/integration/run.sh run the panel in:
# a quickshell config of the shell's own modules, KeyboardPanel swapped for
# the stub beside this file, SandboxBar.qml for the bar and the shell, and a
# bin folder that goes first on the PATH.
# Nothing in it reaches the real client, the screen or the network.
#
#   source tools/look-panel/sandbox.sh
#   sandbox <work dir> <shell.qml>
#
# It leaves:
#   $work/config               the quickshell config, with <shell.qml> as its shell.qml
#   $work/bin                  nordvpn (tools/fake-nordvpn.sh), and stand-ins for
#                              the floating terminal, the restart of the shell,
#                              curl and hyprctl
#   $work/fake                 the fake's state and the calls every command logs
#   $work/cache                the server catalog and the small list of servers
#                              (countries.json and servers.json beside this file)
#   $work/run                  the runtime folder: quickshell leaves a log there at every
#                              start and deletes none, so it must go with $work
#   sandbox_env                the environment quickshell runs with (an array)

sandbox() {
  local work=$1 shell=$2
  local omarchy=${OMARCHY_PATH:-/usr/share/omarchy}
  local repo
  repo=$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)

  mkdir -p "$work/config/Ui" "$work/bin" "$work/cache/imurashka.nordvpn" "$work/fake"
  local item name
  for item in "$omarchy"/shell/*; do
    name=$(basename "$item")
    [[ $name == shell.qml || $name == Ui ]] || ln -s "$item" "$work/config/$name"
  done
  for item in "$omarchy"/shell/Ui/*; do
    [[ $(basename "$item") == KeyboardPanel.qml ]] || ln -s "$item" "$work/config/Ui/"
  done
  cp "$repo/tools/look-panel/KeyboardPanel.qml" "$work/config/Ui/"
  cp "$repo/tools/look-panel/SandboxBar.qml" "$work/config/"
  cp "$shell" "$work/config/shell.qml"

  export FAKE_NORDVPN_DIR="$work/fake"
  printf '#!/bin/bash\nexec bash %q "$@"\n' "$repo/tools/fake-nordvpn.sh" >"$work/bin/nordvpn"
  # The terminal the setup card opens: logged, never opened.
  printf '#!/bin/bash\necho "terminal $*" >>%q\n' "$work/fake/calls" >"$work/bin/omarchy-launch-floating-terminal-with-presentation"
  # The restart of the shell: logged, never done.
  printf '#!/bin/bash\necho "restart-shell $*" >>%q\n' "$work/fake/calls" >"$work/bin/omarchy-restart-shell"
  # Omarchy's notifications and the browser: logged, never shown.
  printf '#!/bin/bash\necho "notify $*" >>%q\n' "$work/fake/calls" >"$work/bin/omarchy-notification-send"
  printf '#!/bin/bash\necho "open $*" >>%q\n' "$work/fake/calls" >"$work/bin/xdg-open"
  # curl: the catalog from the copy below, the load of the server asked for
  # ($work/fake/load holds it, or "fail"), and every call logged.
  cat >"$work/bin/curl" <<EOF
#!/bin/bash
echo "curl \$*" >>"$work/fake/calls"
load=\$(cat "$work/fake/load" 2>/dev/null || echo 42)
[[ \$load == fail ]] && exit 7
# As the real one in Omarchy's shell: SIGINT is ignored there, and so by all that the shell
# starts. Any other signal ends it at once, since it waits in the background.
trap '' INT
[[ -f "$work/fake/curl-delay" ]] && { sleep "\$(cat "$work/fake/curl-delay")" >/dev/null 2>&1 & wait; }
out=""
for ((i = 1; i <= \$#; i++)); do [[ \${!i} == -o ]] && { j=\$((i + 1)); out=\${!j}; }; done
url=\${!#}
if [[ \$url == *servers/countries* ]]; then
  [[ -f "$work/catalog.json" && ! -f "$work/fake/no-catalog" ]] || exit 7
  # curl-partial: the download breaks off halfway (curl's exit 18).
  [[ -f "$work/fake/curl-partial" ]] && { head -c 1000 "$work/catalog.json" >"\$out"; exit 18; }
  # curl-redirect: the address moved. Asked to follow, with no redirect allowed, curl exits with 47;
  # not asked, it saves the page that says so.
  if [[ -f "$work/fake/curl-redirect" ]]; then
    [[ " \$* " == *" -sfL --max-redirs 0 "* ]] && exit 47
    echo '<html>Moved</html>' >"\$out"; exit 0
  fi
  cp "$work/catalog.json" "\$out"
elif [[ \$url == *"servers?limit=0"* ]]; then
  # Every server, to stdout; no-catalog, curl-partial and curl-redirect as above.
  [[ -f "$work/fake/no-catalog" ]] && exit 7
  [[ -f "$work/fake/curl-partial" ]] && { head -c 1000 "$repo/tools/look-panel/servers.json"; exit 18; }
  [[ -f "$work/fake/curl-redirect" ]] && exit 47
  cat "$repo/tools/look-panel/servers.json"
elif [[ \$url == *servers/recommendations* ]]; then
  # The servers of a group in a country that can do a protocol, as the filters
  # of the address say, each with a load. \$work/fake/recommend: a filter of jq
  # that makes another answer of it. A curl-delay over --max-time is no answer.
  [[ -f "$work/fake/curl-delay" && " \$* " =~ " --max-time "([0-9]+) ]] && (( \$(printf %.0f "\$(cat "$work/fake/curl-delay")") >= BASH_REMATCH[1] )) && exit 28
  filter() { grep -oE "filters\[\$1\]=[0-9]+" <<<"\$url" | grep -oE '[0-9]+\$'; }
  jq -c --argjson group "\$(filter servers_groups)" --argjson country "\$(filter country_id)" --argjson technology "\$(filter servers_technologies)" \
    --slurpfile countries "$work/catalog.json" \
    '(\$countries[0][] | select(.id == \$country) | .code) as \$code
    | [.[] | select(any(.groups[]; .id == \$group) and .locations[0].country.code == \$code and any(.technologies[]; .id == \$technology))]
    | to_entries | map(.value + { load: (.key + 1) })' "$repo/tools/look-panel/servers.json" | jq -c "\$(cat "$work/fake/recommend" 2>/dev/null || echo .)"
elif [[ \$url == *api.github.com* ]]; then
  # The plugin's latest release: \$work/fake/release holds its version; none is a 404.
  [[ -f "$work/fake/release" ]] || exit 22
  v=\$(cat "$work/fake/release")
  printf '{"tag_name":"v%s","html_url":"https://github.com/imurashka/omarchy-nordvpn/releases/tag/v%s","draft":false,"prerelease":false}\n' "\$v" "\$v"
elif [[ \$url == *filters* ]]; then
  name=\$(sed -E 's/.*servers\.name\]=([^&]*).*/\1/' <<<"\$url" | sed 's/%20/ /g; s/%23/#/g')
  [[ \$load == other ]] && name="Somewhere #1"
  printf '[{"name":"%s","load":%s}]\n' "\$name" "\${load/other/42}"
fi
EOF
  # hyprctl: the keyboard layouts ($work/fake/layouts, "us" by default).
  cat >"$work/bin/hyprctl" <<EOF
#!/bin/bash
echo "hyprctl \$*" >>"$work/fake/calls"
layouts=\$(cat "$work/fake/layouts" 2>/dev/null || echo us)
[[ \$3 == input:kb_layout ]] || layouts=""
printf '{"option":"%s","str":"%s","set":true}\n' "\$3" "\$layouts"
EOF
  chmod +x "$work/bin/"*
  # The PATH: the stand-ins first, then every other program but a real
  # nordvpn, so a case without the fake can never reach the real client.
  mkdir -p "$work/sys"
  local dir file
  local IFS=:
  for dir in $PATH; do
    [[ -d $dir ]] || continue
    for file in "$dir"/*; do
      name=${file##*/}
      [[ $name == nordvpn || -e $work/sys/$name ]] || ln -s "$file" "$work/sys/$name" 2>/dev/null
    done
  done
  unset IFS

  # The server catalog: a copy of the API's answer kept beside this file, so
  # every machine and CI show the same places, and the panel finds it cached.
  cp "$repo/tools/look-panel/countries.json" "$work/cache/imurashka.nordvpn/"
  cp "$repo/tools/look-panel/countries.json" "$work/catalog.json"
  # The servers: a small part of another answer, one on each line, with the names
  # that tools/fake-nordvpn.sh prints. In the cache as the service leaves them.
  jq -c -f "$repo/app/logic/servers.jq" "$repo/tools/look-panel/servers.json" >"$work/servers.json"
  cp "$work/servers.json" "$work/cache/imurashka.nordvpn/"

  # The folder is the user's alone, or Qt warns.
  mkdir -p -m 700 "$work/run"

  local scale
  scale=${SANDBOX_SCALE:-$(hyprctl monitors -j 2>/dev/null | jq -r '.[0].scale // 1' 2>/dev/null)}
  [[ $scale =~ ^[0-9.]+$ ]] || scale=1
  sandbox_scale=$scale
  sandbox_env=(PATH="$work/bin:$work/sys" OMARCHY_PATH="$omarchy" XDG_CACHE_HOME="$work/cache" XDG_RUNTIME_DIR="$work/run" FAKE_NORDVPN_DIR="$work/fake"
    QS_DISABLE_CRASH_HANDLER=1 QT_QPA_PLATFORM=offscreen QT_QUICK_BACKEND=software QT_QPA_PLATFORMTHEME= QT_STYLE_OVERRIDE= QT_SCALE_FACTOR="$scale")
}
