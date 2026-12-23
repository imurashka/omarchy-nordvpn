# Issue tracker: GitHub issues

The issues of this repository live in GitHub Issues of `imurashka/omarchy-nordvpn`: specs, tickets, wayfinder maps, triage. There is no Jira. Use the `gh` CLI for every operation; `gh` takes the repository from `git remote -v` inside the clone. Read this before the first `gh` call of a session.

## Conventions

- **Create an issue**: `gh issue create --title "..." --body "..."`. Use a heredoc for a body of several lines.
- **Read an issue**: `gh issue view <number> --json title,body,labels,comments`, trimmed with `--jq` where it is long; `--comments` and `--json` refuse each other. The answer to a ticket is a comment on it, so read the comments.
- **List issues**: `gh issue list --state open --json number,title,body,labels,comments --jq '[.[] | {number, title, body, labels: [.labels[].name], comments: [.comments[].body]}]'` with the `--label` and `--state` filters you need.
- **Make an issue a sub-issue of a parent**: `gh issue create --parent <parent> ...`, or `gh issue edit <parent> --add-sub-issue <child>` afterwards.
- **Comment on an issue**: `gh issue comment <number> --body "..."`
- **Apply / remove labels**: `gh issue edit <number> --add-label "..."` / `--remove-label "..."`
- **Close**: `gh issue close <number> --comment "..."`
- **Close the ticket of a merged PR**: the session that merges the PR closes the ticket with a comment that links the PR ([git.md](git.md#merging)).

## Titles

A ticket title is one line of at most 72 characters, so a commit subject can carry it. It opens with the commit type the work lands under (`feat:`, `fix:`, `refactor:`, `chore:`, `docs:`) or, for a wayfinder ticket that decides rather than builds, with its type (`research:`, `grilling:`, `prototype:`, `task:`).

## Labels

The triage roles are in [triage-labels.md](triage-labels.md). A wayfinder ticket carries one `wayfinder:*` label, below.

## Pull requests as a triage surface

**PRs as a request surface: no.** _(Set to `yes` if this repo treats external PRs as feature requests; `/triage` reads this flag.)_

GitHub shares one number space across issues and PRs, so a bare `#42` can be either: resolve it with `gh pr view 42`, and fall back to `gh issue view 42`.

## Rejected requests

The out-of-scope knowledge base of `/triage` is `docs/out-of-scope/`, not `.out-of-scope/` at the root: one file per rejected concept, read before triaging and written when the maintainer rejects an enhancement. Reopening a rejected concept is the maintainer's decision.

## When a skill says "publish to the issue tracker"

Create a GitHub issue.

## When a skill says "fetch the relevant ticket"

Read it as in **Read an issue** above.

## Wayfinding operations

Used by `/wayfinder`. The **map** is a single issue with **child** issues as tickets.

- **Map**: a single issue labelled `wayfinder:map`, whose body has the sections `## Destination`, `## Notes`, `## Decisions so far`, `## Not yet specified` and `## Out of scope`. `gh issue create --label wayfinder:map`. Several maps can be open at once, one for each effort.
- **Invoked without a map**: list the open `wayfinder:map` issues. One open map: work through it. Several: pick the one whose Destination matches the invocation's topic, and say which was picked; if none matches, ask. None: the invocation charts a new one.
- **Child ticket**: a GitHub sub-issue of the map, labelled `wayfinder:<type>` (`research`/`prototype`/`grilling`/`task`), with `Part of #<map>` at the top of its body. Once claimed, the ticket is assigned to the driving dev.
- **Blocking**: GitHub's native issue dependencies. Add an edge with `gh api --method POST repos/imurashka/omarchy-nordvpn/issues/<child>/dependencies/blocked_by -F issue_id=<blocker-db-id>`, where `<blocker-db-id>` is the blocker's numeric database id (`gh api repos/imurashka/omarchy-nordvpn/issues/<n> --jq .id`, not the `#number` or `node_id`). `issue_dependencies_summary.blocked_by` counts open blockers only: a ticket is unblocked when it is 0.
- **Frontier query**: the map's open children with no open blocker and no assignee; the first in map order wins. This prints every open child, and you drop the rows:

  ```bash
  gh api repos/imurashka/omarchy-nordvpn/issues/<map>/sub_issues --paginate \
    --jq '.[] | select(.state=="open") | "\(.number) [\([.labels[].name]|join(","))] assignees=\([.assignees[].login]|join(",")) blocked_by=\(.issue_dependencies_summary.blocked_by) \(.title)"'
  ```

- **Claim**: `gh issue edit <n> --add-assignee @me`, the session's first write.
- **Resolve**: `gh issue comment <n> --body "<answer>"`, then `gh issue close <n>`, then add a one-line gist with the link at the top of the map's `## Decisions so far`, newest first.
- **Edit a map body**: other sessions edit it too, and an edit replaces it whole. Fetch it right before, write it with `gh issue edit <n> --body-file <file>`, fetch it again and check that nothing of theirs was lost.
- **Research findings**: a research ticket's findings live in its resolution comment: `## Resolution` with the answer, then `## Findings` with the evidence. A fact a later reader needs goes into a doc or an ADR in the PR that acts on it.
- **Prototype ticket**: variants live on a branch `prototype/<slug>` off `develop`, never merged. Once the maintainer has picked, the pick lands on `develop` through a PR, and the session deletes the branch.
