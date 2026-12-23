#!/bin/bash
# Prepares an `archlinux` container to run tests/integration/run.sh with
# Quickshell, Omarchy's shell files, and the same fonts and font rules as
# the Omarchy test machine. Run as root. CI runs it in
# .github/workflows/integration.yml and tests.yml, and
#   podman run --rm -v "$PWD:/repo" -w /repo archlinux bash -c '.github/ci/arch-setup.sh && tests/integration/run.sh'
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
  ttf-jetbrains-mono-nerd-basic noto-fonts noto-fonts-cjk noto-fonts-emoji \
  ttf-liberation adwaita-fonts ttf-ia-writer woff2-font-awesome python imagemagick librsvg >/dev/null

# omarchy-settings installs 50-omarchy.conf, which sets the font fallback
# order. Skip its desktop dependencies and system setup script in CI.
pacman -S --noconfirm --needed --nodeps --nodeps --noscriptlet omarchy-settings >/dev/null

# Use the shell files and plugin validator from the desktop package.
pacman -Sw --noconfirm --nodeps --nodeps omarchy >/dev/null
bsdtar -xf "$(ls /var/cache/pacman/pkg/omarchy-[0-9]*.pkg.tar.zst | tail -1)" -C / \
  usr/share/omarchy/shell usr/bin/omarchy-plugin-validate
