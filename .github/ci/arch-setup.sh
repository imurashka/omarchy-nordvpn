#!/bin/bash
# Prepares an `archlinux` container to run tests/integration/run.sh with
# Quickshell, Omarchy's shell files, and the same fonts and font rules as
# the Omarchy test machine. Run as root. CI runs it in
# .github/workflows/integration.yml and tests.yml, and
#   podman run --rm -v "$PWD:/repo" -w /repo archlinux bash -c '.github/ci/arch-setup.sh && tests/integration/run.sh'
# runs the same on a machine.
set -euo pipefail

"$(dirname "$0")/omarchy-repo.sh"

# Arch's `extra` has a quickshell too, and here it stands before Omarchy's
# repository; on Omarchy it does not, so users run Omarchy's build.
pacman -S --noconfirm --needed omarchy-keyring omarchy/quickshell qt6-declarative jq nodejs \
  ttf-jetbrains-mono-nerd-basic noto-fonts noto-fonts-cjk noto-fonts-emoji \
  ttf-liberation adwaita-fonts ttf-ia-writer woff2-font-awesome python imagemagick librsvg >/dev/null

# omarchy-settings installs 50-omarchy.conf, which sets the font fallback
# order. Skip its desktop dependencies and system setup script in CI.
pacman -S --noconfirm --needed --nodeps --nodeps --noscriptlet omarchy-settings >/dev/null

# Use the shell files and plugin validator from the desktop package.
pacman -Sw --noconfirm --nodeps --nodeps omarchy >/dev/null
bsdtar -xf "$(ls /var/cache/pacman/pkg/omarchy-[0-9]*.pkg.tar.zst | tail -1)" -C / \
  usr/share/omarchy/shell usr/bin/omarchy-plugin-validate
