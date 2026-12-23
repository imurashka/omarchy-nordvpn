#!/bin/bash
# Looks for a secret where any user of the computer can read it: in the command
# line of every process, and in the environment of those of this user. Again and
# again, until <dir>/stop is there. The cases SIGN-55 to SIGN-57 run it beside a
# login with a pasted token.
#
#   watch-secret.sh <dir>
#
# <dir>/secret holds the secret, so this script does not show it itself. It
# leaves in <dir>:
#   looks   how many times it looked
#   found   a line for each place, "cmdline of nordvpn", never the secret
dir=${1:?watch-secret.sh needs a folder}
looks=0
: >"$dir/found"
until [[ -e $dir/stop ]]; do
  grep -lsaF -f "$dir/secret" /proc/[0-9]*/cmdline /proc/[0-9]*/environ | while IFS=/ read -r _ _ pid what; do
    echo "$what of $(cat "/proc/$pid/comm" 2>/dev/null || echo "a process that has ended")" >>"$dir/found"
  done
  looks=$((looks + 1))
  echo "$looks" >"$dir/looks.new" && mv "$dir/looks.new" "$dir/looks"
done
