#!/bin/bash
# Prepares an `archlinux` container for client-check.mjs: node, and the real
# NordVPN client from Omarchy's repository, where Omarchy's own installer takes
# it. Run as root. It starts nothing.
#   client-setup.sh            the client of the day
#   client-setup.sh 6.1.1-1    an older package
set -euo pipefail

"$(dirname "$0")/omarchy-repo.sh"
pacman -S --noconfirm --needed nodejs >/dev/null
if [[ -n ${1:-} ]]; then
  arch=$(uname -m)
  pacman -U --noconfirm "https://pkgs.omarchy.org/stable/$arch/nordvpn-bin-$1-$arch.pkg.tar.zst" >/dev/null
else
  pacman -S --noconfirm nordvpn-bin >/dev/null
fi

# What systemd does on a real machine: the group `nordvpn` and /run/nordvpn.
systemd-sysusers
systemd-tmpfiles --create /usr/lib/tmpfiles.d/nordvpn.conf
