# omarchy-nordvpn

NordVPN as a bar widget of the Omarchy shell: a QML plugin over the `nordvpn` CLI. The plugin is `app/`; the rest of the repo is for development. `omarchy plugin add` clones the whole repo, and only the manifest's two entry points are loaded: the service and the panel. [README.md](README.md) is for users. [docs/how-it-works.md](docs/how-it-works.md) says which file holds what and where the data comes from, and holds the rule every change follows: [NordVPN decides](docs/how-it-works.md#nordvpn-decides). [docs/panel.md](docs/panel.md) holds the decisions about the panel, by area: read the area you change.

## Language

Write the code, the docs, the issues, the PRs and the commits in plain technical English (level B1).

## Rules for every session

- **`main` is what users install.** Work lands on `develop` only through a squash-merged PR (`--base develop`). `main` takes no PR: at a release, after a PR into `develop` raises the version (`manifest.json` and `app/logic/Release.js`), `develop` is pushed to `main` as a fast-forward, only on the maintainer's word; CI tags and releases it. Before a commit, branch, PR, merge or release, read [docs/agents/git.md](docs/agents/git.md).
- **Checks**: `node tools/check.mjs` (the manifest, the version, the string keys and the links of the docs) and `node --test tests/` (the `app/logic/*.js` modules, `tests/unit/`). The required check `test` of a PR runs both, lints the QML and runs the English integration cases, all in parallel; a PR that changes only Markdown, `LICENSE` or `docs/` skips the lint and the cases. The cases in every language run on every push to `main` and `develop` (`.github/workflows/integration.yml`); only a run on `main` writes the README's badges. A change to the panel is checked offscreen with `tools/look-panel.sh --state <state>` (a PNG of the panel; it never shows on screen or takes the keyboard), and the bar icon with `omarchy agent look plugin` (the `omarchy-make-plugin` skill). The panel is opened in the real bar only when the maintainer asks.
- **A new NordVPN client**: every week CI compares the real client with [docs/nordvpn-cli.md](docs/nordvpn-cli.md) and names what changed. What to do then is in [tests/README.md](tests/README.md#the-weekly-run).
- **Regression cases**: every case is in [tests/](tests/README.md): `tests/unit/` (node, CI) and `tests/integration/`, one file per area, run offscreen with a fake `nordvpn` by `tests/integration/run.sh`; the cases that need the real bar are entries there too (`run.sh --bar` lists them). A change of what the panel shows or does changes its cases in the same PR.
- **Run the integration cases of your area locally**, by ID or prefix: `tests/integration/run.sh ACT-05` takes about 3 seconds, a whole area like `ACT-` about 45. Leave the full suite to CI: the PR runs it in English, the push to `develop` in every language (about 13 minutes). Nobody waits for that run: look at it before the next PR, and fix a red one first.
- **A decision the maintainer makes** goes into the doc that owns its subject, in the same change, so nobody asks it again. One about the panel is one bullet in [docs/panel.md](docs/panel.md): what, why, what was turned down. How the code does it stays in the code, what a user sees is a case. A PR that changes behaviour but no decision does not touch that file.

## Agent skills

### Issue tracker

Issues live in this repo's GitHub Issues, via the `gh` CLI. File a ticket only when the maintainer asks or a wayfinder map takes it. Rejected requests go to `docs/out-of-scope/`, created with the first one. See [docs/agents/issue-tracker.md](docs/agents/issue-tracker.md).

### Triage labels

The canonical roles under their own names, but `needs-triage`, which has no label, plus `bug` and `enhancement`. See [docs/agents/triage-labels.md](docs/agents/triage-labels.md).

### Domain docs

Single-context: `GLOSSARY.md` at the repo root, and ADRs in `docs/adr/`, created with the first one. See [docs/agents/domain.md](docs/agents/domain.md).
