# Git, pull requests and merging

How work leaves a session: the commit, the branch, the PR and the merge.

## Commits

`<type>: <what changed>`, one line of at most 72 characters, no period, no footers. A commit on a ticket's branch ends its subject with the ticket, ` (#<n>)`, so `/code-review` finds the spec it reviews against. Types: `feat`, `fix`, `chore`, `refactor`, `test`, `docs`. Stage only the files of the change.

## Branches

`<type>/<short-slug>`, the type being the one the commit lands under. Branch off an up-to-date `main` in the main checkout. Once the PR is merged, go back with `git switch main && git pull --ff-only && git branch -D <branch>` (`-D`, because git does not see a squash-merged branch as merged). When the main checkout holds changes that are not this session's, or another branch is checked out, make a worktree instead: `git worktree add -b <branch> .claude/worktrees/<slug> origin/main`, and remove it with `git worktree remove` once the PR is merged.

## Pull requests

The PR title is the commit subject; the body follows the `/pr` skill's template. The repository allows squash merges only, and the squash commit takes the PR title alone, so the body stays on the PR page.

## Merging

The session that opens a PR merges it, with no review asked: `gh pr merge <n> --squash --match-head-commit <sha>` once the check `test` is green, `<sha>` being the full 40-character id of the PR's last commit, so a push that lands later is not merged unseen. Wait for CI with `gh pr checks <n> --watch --interval 20`. `main` takes a merge only with `test` green, admins included, so `--admin` is never used. GitHub deletes the merged branch on its side. An open PR at the end of a session is unfinished work. The ticket of the PR is closed in the same session, with a comment that links the PR; a PR body does not use `Closes #<n>`.
