# CI

What GitHub runs for this repository: the checks of a PR, the run of every push with the badges of the README, and the weekly run against the real NordVPN client. The scan for the Marketplace, the guard of `main` and the release are in [release.md](release.md). How the cases work is in [tests/README.md](../../tests/README.md).

| Workflow | When | What |
|---|---|---|
| [tests.yml](../../.github/workflows/tests.yml), check `test` | every PR, required for a merge | The job `fast`: `node tools/check.mjs`, compared with `main` for the texts that the last release still needs, and `node --test tests/`. Beside it fourteen jobs `panel`, each in the same container as below: twelve with `tests/integration/run.sh --language en --part <i>/12`, the first with the lint too, and one each for the cases in Arabic and in Russian, so a break in another language shows before the merge (the maintainer, 2026-12-31). They all run to the end, so one run shows every failure. The job `test` passes only when all of them passed. A PR that changes only Markdown, `LICENSE` or `docs/` skips the lint and the cases |
| [integration.yml](../../.github/workflows/integration.yml) | every push to `main` and `develop`, and by hand; a push during a run cancels it and starts again | in an `archlinux` container set up by [.github/ci/arch-setup.sh](../../.github/ci/arch-setup.sh): [.github/ci/lint.sh](../../.github/ci/lint.sh) (`omarchy-plugin-validate`, and `qmllint` with Omarchy's `.qmllint.ini` and its `shell` folder linked as `qs`), `node tools/check.mjs`, compared with Omarchy's languages and plural forms, the unit tests with coverage, `tests/integration/run.sh`; then the badges, on `main` only. Each step after the setup runs even when an earlier one failed, and a failed step fails the run (`shell: bash` gives `pipefail` through `tee`) |
| [weekly.yml](../../.github/workflows/weekly.yml) | every Monday, and by hand; its job `client` also on a PR that changes the page, the list of features, the parser or the check | the real NordVPN client and the integration cases again ([below](#the-weekly-run)) |

`podman run --rm -v "$PWD:/repo" -w /repo archlinux bash -c '.github/ci/arch-setup.sh && tests/integration/run.sh'` runs the same container on a machine.

The check `test` of a PR takes about a minute and a half, a run of every language on one runner about 6 minutes.

The integration workflow uses [.github/ci/badges.mjs](../../.github/ci/badges.mjs) to write the badges, the numbers card, the two columns of the features picture ([.github/ci/features-card.mjs](../../.github/ci/features-card.mjs), from [docs/nordvpn-features.md](../nordvpn-features.md)), and the Marketplace image, which a release turns into `preview.png` ([docs/agents/release.md](release.md#the-marketplace-listing)). [.github/ci/pictures.sh](../../.github/ci/pictures.sh) uses `tools/look-panel.sh` to draw three panels in `hero.png` (off in English, Double VPN in German, the pause lengths over Settings in French), with the card framed like a panel under them, as wide as their row. It frames the two feature columns side by side in `features.png`, as wide as the hero. The workflow puts these files on the `badges` branch for the README and shields.io.

The card shows test counts, code coverage, NordVPN feature support as a percentage with a bar, and the number of languages in `texts/`. It uses a dash when a test result is missing. In `docs/nordvpn-features.md`, a Yes row counts as one, a Partly row as half, and a Not yet row as zero.

| Badge | Counted as |
|---|---|
| version | the `version` of `manifest.json` |
| unit | the tests of `node --test tests/`: how many, green when all pass, else how many fail |
| integration | the cases of `run.sh`: how many, green when all pass, else how many fail or did not run |
| coverage | the line coverage of `app/logic/*.js` by the unit tests (`--experimental-test-coverage`, the `all files` row of the TAP report). `tests/unit/load.mjs` runs each module in node under its own file URL, so the lines are counted in the real file. QML is not measured (the integration cases run it, with no coverage tool), and `WorldMask.js`, a generated table with no logic, is not loaded by any test, so it is not in the number |

## The weekly run

It finds what changed outside this repository before a user does.

- **`client`**, about a minute: the real NordVPN client of the day, from Omarchy's package repository, against [docs/nordvpn-cli.md](../nordvpn-cli.md) and the parser `app/logic/Cli.js` (with `Answer.js` for a daemon that hangs, and `Login.js`). It needs no Nord account and no secret. [.github/ci/client-check.mjs](../../.github/ci/client-check.mjs) starts the daemon in the container, logged out, and compares the version, the commands of `nordvpn --help` with the list in [docs/nordvpn-features.md](../nordvpn-features.md), the settings of a fresh install, the consent question, every row of the page's tables that a client prints logged out (the text and the exit code), a service that is stopped or hangs, a user without access, each switch, protocol and pause length the panel asks for, the network settings and the allowlist, read back by the panel's own parser, and what a switch deletes: the panel must ask about exactly the subnets the daemon removes. The texts that only a logged-in client prints are looked for in the client's files. It takes all of this from the page: there is no second list of texts.
- **`panel`**: `integration.yml` again, so a new Omarchy that breaks the panel shows too.

What it cannot see: a login that works, a connect, and what a command does while the VPN is up. A one-word name of a `status` line that some library in the client also has could change unseen. When NordVPN's API refuses a call, the four failed logins are left out with a warning.

**The branch.** The weekly `client` takes `develop`: the page is brought up to a new client there, and the run is green again. The weekly `panel` takes `main`, what users have: every push to `develop` runs those cases anyway. A run by hand takes the branch it is started on. GitHub reads the schedule from `main` only, so a change of it counts from the next release on.

**When `client` is red**, the summary on the run's page names each difference with both sides, and a new version with a link to its changes. A new command gets a row in the list of features. A new version alone is red too, until the page names it: try it logged in, then bring the page up to it, its version included. `tests/unit/fake-*.test.mjs` then fail until the fake follows, and the parser, the texts and the cases change in the same PR. Users get it with the next release.

GitHub mails a failed weekly run to the person who last changed its `cron` line, and turns the schedule off after 60 days with no activity in the repository.

```sh
gh workflow run weekly.yml --ref develop                      # by hand
gh workflow run weekly.yml --ref develop -f client=6.1.1-1    # an older client: red
podman run --rm --cap-add NET_ADMIN -v "$PWD:/repo:ro" -w /repo archlinux bash -c '.github/ci/client-setup.sh && node .github/ci/client-check.mjs'
```

