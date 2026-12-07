#!/bin/bash
# Prepares an `archlinux` container to run tests/integration/run.sh: the
# Omarchy pacman repository and its key, Omarchy's quickshell and font, and
# the files of the `omarchy` package without its dependencies (the whole
# package pulls in the desktop: hyprland, pipewire...). Run as root; CI runs
# it in .github/workflows/integration.yml, and
#   podman run --rm -v "$PWD:/repo" -w /repo archlinux bash -c 'tools/ci/arch-setup.sh && tests/integration/run.sh'
# runs the same on a machine.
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
rm -rf "$GNUPGHOME"
unset GNUPGHOME

pacman -S --noconfirm --needed omarchy-keyring quickshell qt6-declarative jq nodejs \
  ttf-jetbrains-mono-nerd-basic noto-fonts noto-fonts-cjk noto-fonts-emoji python imagemagick librsvg >/dev/null

# The files of omarchy (the shell) and omarchy-settings (its defaults and
# i18n) only: their dependencies pull in the desktop and plymouth.
pacman -Sw --noconfirm --nodeps --nodeps omarchy omarchy-settings >/dev/null
for name in omarchy omarchy-settings; do
  bsdtar -xf "$(ls /var/cache/pacman/pkg/"$name"-[0-9]*.pkg.tar.zst | tail -1)" -C / usr/share/omarchy
done
