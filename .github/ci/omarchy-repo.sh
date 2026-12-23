#!/bin/bash
# Adds Omarchy's stable package repository, and the key that signs it, to an
# `archlinux` container. Run as root, by arch-setup.sh and client-setup.sh.
set -euo pipefail

key=40DFB630FF42BCFFB047046CF0134EE680CAC571

cat >>/etc/pacman.conf <<'EOF'

[omarchy]
Server = https://pkgs.omarchy.org/stable/$arch
EOF

pacman-key --init >/dev/null
pacman-key --populate archlinux >/dev/null
pacman -Sy --noconfirm --needed gnupg >/dev/null
# The packaging key from Omarchy's own Web Key Directory, as omarchy-update-keyring takes it.
export GNUPGHOME=$(mktemp -d)
gpg --batch --quiet --auto-key-locate clear,nodefault,wkd --locate-external-keys pkgs@omarchy.org
gpg --batch --export "$key" >"$GNUPGHOME/omarchy.gpg"
pacman-key --add "$GNUPGHOME/omarchy.gpg" >/dev/null
pacman-key --lsign-key "$key" >/dev/null
gpgconf --kill all
rm -rf "${GNUPGHOME:?}"
