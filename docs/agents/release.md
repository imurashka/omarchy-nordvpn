# Releases and the Marketplace

Read this before a release, and before anything is written to the Marketplace.

## Releases

A release takes two steps, only on the maintainer's word:

1. A PR into `develop` raises `version` in `manifest.json` and `VERSION` in `app/logic/Release.js` to the same number (`X.Y.Z`, semantic versioning; `tools/check.mjs` fails when they differ, and the panel would ask for a restart for ever) and commits a new `preview.png` (below).
2. Once `integration` and `marketplace` are green on that commit of `develop`, `git fetch && git push origin origin/develop:main`. A push that is not a fast-forward is refused; then `main` has a commit `develop` lacks, and that is sorted out by hand, never with force.

When the new version lands on `main`, `.github/workflows/release.yml` runs `.github/ci/release.sh`: it tags that commit `v<version>` and makes a GitHub release with notes generated from the merged PRs. The same version again does nothing; a lower one fails the run. `workflow_dispatch` runs it by hand, on `main` only.

Then the session puts one or two sentences above the generated notes, so a reader knows what the release is about before the list of PRs (the maintainer, 2026-12-28): what the release focused on, in a user's words, like "Settings grows into Security and privacy, and General: …" or "One fix: …". `gh release view v<version>` gives the body; `gh release edit v<version> --notes-file <file>` writes the sentence, an empty line and the body back.

A release is what tells users: within six hours their panel finds it on GitHub and shows the Update button, the dot on the shield and one notification ([docs/features.md](../features.md#buy-me-a-coffee-and-updates)). Omarchy itself never updates a plugin. `omarchy plugin add` and `omarchy plugin update` take the HEAD of `main`, so an update brings every merge up to then, and a new install gets `main` as it is. A release also marks the commit the Marketplace lists.

## The Marketplace listing

The plugin is listed on https://plugins.omarchy.org (repo `omacom/omarchy-plugin-marketplace`) with category `System` and tags `vpn`, `security`, `bar`, and the label `manual-setup`. The label stays (the maintainer, 2026-12-10): the plugin needs the NordVPN client, and **Set up NordVPN** installs it with sudo through Omarchy's `omarchy-install-service-nordvpn`, so the standard installation is never requested again (omacom/omarchy-plugin-marketplace#17432, closed). A listing is bound to one commit; a later commit on `main` shows as "Update unverified" until it is promoted. After a release, the maintainer files the [Plugin verification form](https://github.com/omacom/omarchy-plugin-marketplace/issues/new?template=verify-plugin.yml), "Verify and publish a newer upstream commit", with the id `imurashka.nordvpn`, the repo URL and the full SHA of the release commit, and a Marketplace maintainer approves it. Nothing is written to `omacom/omarchy-plugin-marketplace` without the maintainer's word.

**The request** describes the release as it is:

- **Before it**, the release is reviewed here, and what the review finds is settled here: fixed, or decided by the maintainer.
- **The form** has the title `[Verify]: NordVPN <version>`, the id, the repo URL and the full SHA of the release commit.
- **One comment under it** says what the release does, compared with the last verified commit: the new features, the `nordvpn` commands they run, what the panel asks before, and the tests that prove it. Each statement is a fact about the code, with a link to its lines at the release commit.
- **An answer to a review** says what was changed, in which commit, with links to the lines and to the test. A question gets a direct and true answer. The same request goes on: its title and its target commit move to the new release.
- **Until the approval** `main` stays at the target commit.

The Marketplace image is `preview.png` at the repo root, as the listed commit has it. A release PR runs `.github/ci/make-preview.sh` and commits the new `preview.png`, so the numbers on it grow with each release. The image shows NordVPN's own logo with the Omarchy logo on its corner (`.github/icon.svg`); the maintainer chose that on purpose, since the plugin is made for NordVPN on Omarchy (2026-12-29). Omarchy Store cuts the middle square out of the image as the plugin's icon, so nothing but the icon stands there.
