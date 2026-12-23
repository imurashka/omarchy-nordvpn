# omarchy-nordvpn

NordVPN as a bar widget of the Omarchy shell: a QML plugin over the `nordvpn` CLI. The plugin is `plugin/`; the rest of the repo is for development. `omarchy plugin add` clones the whole repo, and only the manifest's entry point is loaded. [README.md](README.md) is for users. [docs/how-it-works.md](docs/how-it-works.md) says which file holds what and where the data comes from, and holds the rule every change follows: [NordVPN decides](docs/how-it-works.md#nordvpn-decides).

## Language

Write the code, the docs, the issues, the PRs and the commits in plain technical English (level B1).

## Rules for every session

- **`main` is what users install.** Work lands on `develop` only through a squash-merged PR (`--base develop`). `main` takes no PR: at a release, after a PR into `develop` raises `version` in `manifest.json`, `develop` is pushed to `main` as a fast-forward, only on the maintainer's word; CI tags and releases it. Before a commit, branch, PR, merge or release, read [docs/agents/git.md](docs/agents/git.md).
- **Checks**: `node tools/check.mjs` (the manifest and the string keys) and `node --test tests/` (the `plugin/logic/*.js` modules, `tests/unit/`). CI runs both as the required check `test`, and skips them when a PR changes only Markdown, `LICENSE` or `docs/`. The integration cases run in CI on every push to `main` and `develop` (`.github/workflows/integration.yml`), not on PRs; only a push to `main` writes the README's badges. A change to the panel is checked offscreen with `tools/look-panel.sh --state <state>` (a PNG of the panel; it never shows on screen or takes the keyboard), and the bar icon with `omarchy agent look plugin` (the `omarchy-make-plugin` skill). The panel is opened in the real bar only when the maintainer asks.
- **Regression cases**: every case is in [tests/](tests/README.md): `tests/unit/` (node, CI) and `tests/integration/`, one file per area, run offscreen with a fake `nordvpn` by `tests/integration/run.sh`; the cases that need the real bar are entries there too (`run.sh --bar` lists them). A change of what the panel shows or does changes its cases in the same PR.
- **Do not run the integration cases locally** (`tests/integration/run.sh`, the whole suite or one case): a run takes 8-10 minutes and makes every small task slow. Write and change the cases, but let CI run them after the merge into `develop`, and read that run. Run one locally only at the very end of a large piece of work, or when a CI failure cannot be understood from its log. The unit tests, `tools/check.mjs` and `tools/look-panel.sh` are fast and stay local.
- **A decision the maintainer makes** goes into the doc that owns its subject, in the same change, so nobody asks it again.

## Agent skills

### Issue tracker

Issues live in this repo's GitHub Issues, via the `gh` CLI. File a ticket only when the maintainer asks or a wayfinder map takes it. Rejected requests go to `docs/out-of-scope/`, created with the first one. See [docs/agents/issue-tracker.md](docs/agents/issue-tracker.md).

### Triage labels

The five canonical roles under their own names, plus `bug` and `enhancement`. See [docs/agents/triage-labels.md](docs/agents/triage-labels.md).

### Domain docs

Single-context: `GLOSSARY.md` at the repo root and ADRs in `docs/adr/`, each created with its first entry. See [docs/agents/domain.md](docs/agents/domain.md).
