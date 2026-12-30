# Git, pull requests and merging

How work leaves a session: the commit, the branch, the PR and the merge. A release and the Marketplace listing are in [release.md](release.md).

## `develop` and `main`

Every PR targets `develop` (`gh pr create --base develop`): changes only through a PR, the check `test` green, admins included. What CI runs is in [tests/README.md](../../tests/README.md#ci-and-the-badges).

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

## The Marketplace's checks

The [Marketplace](release.md#the-marketplace-listing) reads the whole repo. Its static QML check reads every `.qml` file: use `Commons.Color`, never a bare `Color`. Its security scan reads everything outside `.github/`, `docs/` and `tests/`, the README included: an installer, a package manager, `sudo` or `systemctl` there makes the listing need a review, and so does a `git fetch` followed by `node` (finding `remote-git-execution-unpinned` on 1.1.0). It reads the text of a `sh -c` in the QML without the properties that are joined into it: when that text starts with `curl`, the line counts as one that runs what it downloads (`curl-pipe-shell`). A development script that fetches anything lives in `.github/ci/`. `.github/workflows/marketplace.yml` runs the Marketplace's own security baseline (its scripts, pinned to one commit) on every push to `develop` and `main`. A pushed branch is checked before its merge with `node .github/ci/marketplace-scan.mjs <checkout of omacom/omarchy-plugin-marketplace> <full sha>`.
