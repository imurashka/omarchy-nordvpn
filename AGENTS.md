# omarchy-nordvpn

NordVPN as a bar widget of the Omarchy shell: a QML plugin over the `nordvpn` CLI. The plugin is `app/`; the rest of the repo is for development. `omarchy plugin add` clones the whole repo, and only the manifest's two entry points are loaded: the service and the panel. [README.md](README.md) is for users. [docs/how-it-works.md](docs/how-it-works.md) says which file holds what and where the data comes from, and holds the rule every change follows: [NordVPN decides](docs/how-it-works.md#nordvpn-decides). [docs/panel.md](docs/panel.md) holds the decisions about the panel, by area: read the area you change.

## Language

Write the code, the docs, the issues, the PRs and the commits in plain technical English (level B1).

## Rules for every session

- **`main` is what users install.** Work lands on `develop` only through a squash-merged PR (`--base develop`). `main` takes no PR: a release pushes `develop` to it as a fast-forward, only on the maintainer's word. Before a commit, branch, PR or merge read [docs/agents/git.md](docs/agents/git.md), before a release [docs/agents/release.md](docs/agents/release.md).
- **Checks**: `node tools/check.mjs` and `node --test tests/`. A change to the panel is checked offscreen with `tools/look-panel.sh --state <state>` (a PNG of the panel; it never shows on screen or takes the keyboard), and the bar icon with `omarchy agent look plugin` (the `omarchy-make-plugin` skill). The panel is opened in the real bar only when the maintainer asks. What CI runs is in [docs/agents/ci.md](docs/agents/ci.md).
- **A new NordVPN client**: every week CI compares the real client with [docs/nordvpn-cli.md](docs/nordvpn-cli.md) and names what changed. What to do then is in [docs/agents/ci.md](docs/agents/ci.md#the-weekly-run).
- **Regression cases**: every case is in [tests/](tests/README.md): `tests/unit/` (node, CI) and `tests/integration/`, one file per area, run offscreen with a fake `nordvpn` by `tests/integration/run.sh`; the cases that need the real bar are entries there too (`run.sh --bar` lists them). A change of what the panel shows or does changes its cases in the same PR.
- **Run the integration cases of your area locally**, by ID or prefix: `tests/integration/run.sh ACT-05` takes about 2 seconds, a whole area like `ACT-` about 20. Leave the full suite to CI: the PR runs it in English, Arabic and Russian, the push to `develop` in every language (about 6 minutes). Nobody waits for that run: look at it before the next PR, and fix a red one first.
- **A decision the maintainer makes** goes into the doc that owns its subject, in the same change, so nobody asks it again. One about the panel is one bullet in [docs/panel.md](docs/panel.md): what, why, what was turned down. How the code does it stays in the code, what a user sees is a case. A PR that changes behaviour but no decision does not touch that file.

## Agent skills

### Issue tracker

Issues live in this repo's GitHub Issues, via the `gh` CLI. File a ticket only when the maintainer asks or a wayfinder map takes it. Rejected requests go to `docs/out-of-scope/`, created with the first one. See [docs/agents/issue-tracker.md](docs/agents/issue-tracker.md).

### Triage labels

The canonical roles under their own names, but `needs-triage`, which has no label, plus `bug` and `enhancement`. See [docs/agents/triage-labels.md](docs/agents/triage-labels.md).

### Domain docs

Single-context: `GLOSSARY.md` at the repo root. No ADRs: a decision is in the doc that owns its subject. See [docs/agents/domain.md](docs/agents/domain.md).
