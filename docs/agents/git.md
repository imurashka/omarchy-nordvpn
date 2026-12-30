# Git, pull requests and merging

How work leaves a session: the commit, the branch, the PR and the merge.

## `develop` and `main`

Every PR targets `develop` (`gh pr create --base develop`): changes only through a PR, the check `test` green, admins included. On a PR `test` stands for the fast tests, the lint of the QML and the integration cases in English; the last two are skipped when the PR changes only docs ([tests/README.md](../../tests/README.md#ci-and-the-badges)). A push to `develop` runs all of it again, with the cases in every language.

The branch protection of `develop` requires the check by its name, and `test` passes only when every job it `needs` in `.github/workflows/tests.yml` passed. A new check is a new job in that list, so the protection stays as it is.

`main` is what users install, and it only catches up with `develop` by a fast-forward push at a release (the maintainer, 2026-12-09). Two rulesets guard `main`: `main: only an admin updates it` (admins bypass it), and `main: fast-forward only, never deleted`, which has no bypass, so even an admin cannot force-push. No PR merges into `main`: GitHub's merge button never fast-forwards. A rule cannot say where a commit comes from, so `.github/workflows/release.yml` fails a push to `main` whose commit is not on `develop`, before it releases anything.

## Commits

`<type>: <what changed>`, one line of at most 72 characters, no period, no footers. A commit on a ticket's branch ends its subject with the ticket, ` (#<n>)`, so `/code-review` finds the spec it reviews against. Types: `feat`, `fix`, `chore`, `refactor`, `test`, `docs`. Stage only the files of the change.

## Branches

`<type>/<short-slug>`, the type being the one the commit lands under. Branch off an up-to-date `develop` in the main checkout. Once the PR is merged, go back with `git switch develop && git pull --ff-only && git branch -D <branch>` (`-D`, because git does not see a squash-merged branch as merged). When the main checkout holds changes that are not this session's, or another branch is checked out, make a worktree instead: `git worktree add -b <branch> .claude/worktrees/<slug> origin/develop`, and remove it with `git worktree remove` once the PR is merged.

## Pull requests

The PR title is the commit subject; the body follows the `/pr` skill's template. The repository allows squash merges only, and the squash commit takes the PR title alone, so the body stays on the PR page.

## Merging

The session that opens a PR merges it, with no review asked: `gh pr merge <n> --squash --match-head-commit <sha>` once the check `test` is green, `<sha>` being the full 40-character id of the PR's last commit, so a push that lands later is not merged unseen. Wait for CI with `gh pr checks <n> --watch --interval 5`. `develop` takes a merge only with `test` green, admins included, so `--admin` is never used. GitHub deletes the merged branch on its side. An open PR at the end of a session is unfinished work. The ticket of the PR is closed in the same session, with a comment that links the PR; a PR body does not use `Closes #<n>`.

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

The Marketplace's checks read the whole repo. Its static QML check reads every `.qml` file: use `Commons.Color`, never a bare `Color`. Its security scan reads everything outside `.github/`, `docs/` and `tests/`, the README included: an installer, a package manager, `sudo` or `systemctl` there makes the listing need a review, and so does a `git fetch` followed by `node` (finding `remote-git-execution-unpinned` on 1.1.0). A development script that fetches anything lives in `.github/ci/`. `.github/workflows/marketplace.yml` runs the Marketplace's own security baseline (its scripts, pinned to one commit) on every push to `develop` and `main`; a release goes to `main` only with it green.
