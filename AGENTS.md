# omarchy-nordvpn

NordVPN as a bar widget of the Omarchy shell: a QML plugin over the `nordvpn` CLI. [README.md](README.md) describes what the panel does and which file holds what.

## Language

Talk with Ivan in Russian. Write the code, the docs, the issues, the PRs and the commits in English.

## Rules for every session

- **`main` is what users install**, so work lands on `main` only through a squash-merged PR. Before a commit, branch, PR or merge, read [docs/agents/git.md](docs/agents/git.md).
- **Checks**: `node tools/check.mjs` (the manifest and the en/ru string keys) and `node --test tests/` (`Model.js`). CI runs both as the required check `test`, and skips them when a PR changes only Markdown, `LICENSE` or `docs/`. A change to the panel is checked in the real bar with `omarchy agent look plugin` (the `omarchy-make-plugin` skill).
- **A decision Ivan makes** goes into the doc that owns its subject, in the same change, so nobody asks it again.

## Agent skills

### Issue tracker

Issues live in this repo's GitHub Issues, via the `gh` CLI. There is no Jira. File a ticket only when Ivan asks or a wayfinder map takes it. Rejected requests go to `docs/out-of-scope/`, created with the first one. See [docs/agents/issue-tracker.md](docs/agents/issue-tracker.md).

### Triage labels

The five canonical roles under their own names, plus `bug` and `enhancement`. See [docs/agents/triage-labels.md](docs/agents/triage-labels.md).

### Domain docs

Single-context: `GLOSSARY.md` at the repo root and ADRs in `docs/adr/`, each created with its first entry. See [docs/agents/domain.md](docs/agents/domain.md).
