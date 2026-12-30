# Tests

Every test and regression case of the plugin lives here, in two folders.

| Folder | What | Run |
|---|---|---|
| [unit/](unit/) | The `app/logic/*.js` modules, `tools/check.mjs`, the badge parser, the IDs of the integration cases and what `run.sh` counts, what the sandbox leaves behind, the fake `nordvpn` against the real client's texts in [docs/nordvpn-cli.md](../docs/nordvpn-cli.md) (`unit/fake-*.test.mjs`), and `texts/` against the entries and the rooms of [docs/texts.md](../docs/texts.md) ([unit/texts.test.mjs](unit/texts.test.mjs)) | `node --test tests/`. CI runs it on every PR and on every push to `main` and `develop` |
| [integration/](integration/) | The regression cases of the whole panel, one file per area, by ID. Most are scripts; the ones that need the real bar are steps for a person | `tests/integration/run.sh ACT-05` or `ACT-` for the cases of your area, `--language en` before the IDs for one language, `--part 1/12` for every twelfth case, and `tests/integration/run.sh --bar` for the list done by hand. CI runs the English cases on every PR that changes more than docs, and all of them on every push to `main` and `develop` (only `main` writes the badges) |

## A regression case

A case checks one thing a user can see or do, down to what the `nordvpn` client does. Its ID is a prefix and a number; a number is never reused, and a removed case leaves a gap. Change a case in the same PR that changes the behaviour it checks. A feature that is not built yet has no cases; its issue says which prefix gets them.

| Prefix | File | What it covers |
|---|---|---|
| ST, MAP | [states.js](integration/states.js) | Every state of the client: the head, the map, the caption and buttons, the numbers, an error over the map, setup and login |
| ACT | [actions.js](integration/actions.js) | The buttons under the map and what the client is asked |
| KEY | [keys.js](integration/keys.js) | The keyboard cursor and focus, every key in every area, the mouse |
| FAV, LOC, SRC | [lists.js](integration/lists.js) | The Favorites and Locations tabs, stars and recent places, the search |
| SPC | [specialty.js](integration/specialty.js) | The Specialty tab, the server groups of nordvpn 6.2.1 and the countries and cities they open, and the pairs of Double VPN |
| SET | [settings.js](integration/settings.js) | The Settings tab and its pages: switches, auto-connect and its place, protocol, custom DNS, the allowlist, the firewall mark, restore defaults, account, plan and account details |
| DATA | [data.js](integration/data.js) | Polling, the catalog, the list of servers and their cache, server load, keyboard layouts, saved settings, the scrollbar and the insets of the lists, safe text |
| BAR, IPC | [bar.js](integration/bar.js) | The bar icon, its clicks and tooltip, the IPC calls |
| SIGN | [signin.js](integration/signin.js) | Logged out: NordVPN's analytics consent step, the login and the logout |
| UPD | [update.js](integration/update.js) | A newer release of the plugin: the Update button, the What's new link, the dot, the notification; Restart shell while the old code still runs; the cup and Support when there is none |
| MON | [monitors.js](integration/monitors.js) | Two monitors: one service for both panels, an unplugged monitor, a plugin that is reloaded, a bar that gives no service |
| L10N | [language.js](integration/language.js) | Languages, plural forms, digits, right-to-left, layout and text fit |

An entry in a case file is one of:

- **A script**: `id`, `title` (what must be so, at most 120 characters: a run prints it under a failure), the fake's `state` and the options `start()` in [integration/shell.qml](integration/shell.qml) takes (settings, fake variables, catalog, language, closed, monitors), and `run(t)`, the steps and checks. `t` presses keys (`t.key`, `t.type`, `t.hold` for one held down), clicks (`t.click(t.button("Pause"))`), reads the panel (`t.panel`, `t.vpn`, `t.texts()`), the `nordvpn` calls the fake logged (`t.calls()`) and the saved widget settings (`t.settings`), and checks (`t.check`, `t.eq`). [integration/common.js](integration/common.js) has the steps cases share.
- **In the real bar**: `id`, `p` (priority: 1 the panel is broken without it, run before every release; 2 a feature works wrong; 3 a detail of wording or look), `bar` (the state to start from, then the steps), `expected` (every part of it is checked) and `why` (why the cloud cannot run it). Only what needs the real machine: the layer-shell window and its keyboard focus, the other windows of the real bar, the real tunnel, a reboot. A case that changes the connection is run by the maintainer or with them at the machine. One ID can have a script and a bar entry: the script checks the panel's side, the bar entry the real bar's.

What only a module of `app/logic/` returns is tested in that module's file in [unit/](unit/), not by a script: node runs it faster, and on every PR. A case that a script cannot check is a bar entry or is not kept; there is no case that is skipped.

The cases left for the real bar (`tests/integration/run.sh --bar` prints them with their steps):

| ID | Why the cloud cannot run it |
|---|---|
| KEY-01 | the keyboard focus of the real layer-shell window; the sandbox swaps the shell's `KeyboardPanel` for a plain item |
| KEY-147 | a click outside the panel is caught by the shell's real `KeyboardPanel` window |
| SET-26 | auto-connect needs a reboot and the real daemon connecting at startup |
| SET-120 | where the traffic goes with routing or the firewall off is decided by the real client's routes and rules |
| SET-121 | how long the real daemon holds a change of a list behind a connect |
| SIGN-12 | the real client's consent state needs its settings file removed as root |
| SIGN-21 | the real browser, the desktop portal's `nordvpn://` handler and a real Nord Account |
| SIGN-22 | the real firewall of Kill Switch and the real client's login call to Nord |
| SIGN-32 | the real layer shell's keyboard and clipboard, and a real Nord Account token |
| SIGN-33 | the real firewall and Nord's token check |
| MON-14 | the real shell starts and ends the service, and builds a panel for each monitor |
| MON-15 | the real client's cancel, and the real windows of two monitors with the clicks on them |
| MON-16 | Omarchy gives the plugin's service only to its own bar; a real clone of it has none |
| SPC-72 | NordVPN's real API chooses the server of a pair, and the real daemon ends a pause |
| SPC-73 | what the real `nordvpn status` says after a connect made in a terminal |
| SPC-74 | the real daemon makes the group Obfuscated from its own list of servers |
| SRC-45 | the real client's connect by a server's name, and its cancel |
| DATA-88 | NordVPN's real API and its real list of servers |
| UPD-13 | only the real shell keeps the files it has loaded, and only a real clone gets an update |
| BAR-29 | where the panel opens beside a vertical bar is laid out by the real bar's windows on a real monitor |

Unless a case says otherwise, it starts with the panel just opened, English, NordLynx, and the settings `tools/look-panel.sh` uses: favorites Poland, United Kingdom and New York; recent places Poland, Netherlands, Double VPN, Germany, Sweden and Tokyo. The fake's states are listed at the top of [tools/fake-nordvpn.sh](../tools/fake-nordvpn.sh) (`consent` is logged out with the analytics consent not given, so a `login` asks the question first); `not-installed` is the option `installed: false`. A case plays the browser and NordVPN's `nordvpn://` handler with `t.fake("browser-continue")`, which prints the Continue link of the last `login`, passed to `t.fake("login --callback ...")`. A case pastes a token into the login's field with the field's `insert`, as Ctrl+V does. A pasted token never goes into a check's message: the cases name where it showed, not what it was.

The `L10N-13-<code>` case runs in every language listed by Omarchy. It checks panel height (L10N-13), one-line text fit (L10N-14) and whole rows in the first view (L10N-15) on all four tabs, on the pages of Settings and in the list of places for auto-connect while connected, and on Favorites in four more connection states, with Double VPN on Specialty too. It also opens a group and a country of it, down to the row that stays at the top of the list, and in Double VPN every country with its pairs, and searches for a country that is in two groups, where the row in the place of the tabs is whole too, and for single servers, with those of Double VPN between the countries with long names. It also checks that the four tabs together are no wider than the page, the place that was just set for auto-connect (a city whose country does not fit, and every country of Double VPN), the pause lengths and the last Settings rows with a long plan description.

The `SIGN-13-<code>` case checks that the consent step's link and buttons keep one line and stay inside the page, in every language, and `SIGN-23-<code>` the login's Turn off Kill Switch and Turn on Kill Switch, Log in beside the paste field and Get an access token.

The `L10N-18-<code>` case checks that the head's line fits before the first answer and while NordVPN does not answer, and that the Kill Switch line of a pause, the lines about routing that is off and the one about settings that cannot be read fit over the buttons, in every language.

The `L10N-19-<code>` case checks in every language that NordVPN's longest sentence, the reason for a failed connect, the refused protocol, a pause that ended without the VPN, the refused firewall and routing, an entry that was not added, a pair with no server, the notes after routing went on and after a new firewall mark and the warning about a large subnet are whole and inside the map with their titles and links, that "Reconnect to apply changes" is whole over the buttons, that the title fits for every command, that the head keeps its height, and that the questions about a new protocol, DNS servers, private subnets, covered subnets, the logout and the default settings fit their buttons.

The `L10N-20-<code>` case checks in every language that each place, pair and server of Double VPN, the longest names there are, is whole over **Resume now** and in the head while the panel connects there, if need be in a shorter form.

The `L10N-17-<code>` case checks the full title and description and their gap from the switch in each Settings switch row, and from the arrow of each row that opens something, on every page, also with the lines that a row shows when its setting is off or needs another one, and the server groups of NordWhisper, with the longest names of countries in one. It also checks that the line of a long allowlist says how many entries there are, and that the note under a field stands in the middle between the field and the edge of its row. It runs in every language, with the switch on the left in right-to-left languages. MAP-12 checks space for the server and home rings. MAP-13 checks that an Arabic panel keeps the map label to the right when it fits and moves it to the left at the edge.

DATA-67 and DATA-68 check the scrollbar gutter and equal cursor insets on all four tabs and in search, in English and Arabic. DATA-69 checks that lists that fit hide the scrollbar and keep the same row width.

DATA-70 and DATA-71 measure the inner padding and cursor insets for each row kind in English and Arabic. They measure to the outer edge of the chevron slot on place rows and check that stars line up across tabs and search. FAV-23 checks the star column on Favorites across rows with and without a chevron.

DATA-72 to DATA-75 drag the thumb and press the wider track on all four tabs and in search, in English and Arabic. DATA-76 drags the list thumb on a short screen while the page also has a scrollbar.

## The sandbox

`tests/integration/run.sh` builds the panel afresh for each case in an offscreen quickshell ([tools/sandbox/sandbox.sh](../tools/sandbox/sandbox.sh)), with [tools/fake-nordvpn.sh](../tools/fake-nordvpn.sh) as `nordvpn`, stand-ins for the floating terminal, `curl` and `hyprctl`, and the server catalog [tools/sandbox/countries.json](../tools/sandbox/countries.json), a saved answer of the NordVPN API, and the servers [tools/sandbox/servers.json](../tools/sandbox/servers.json), a small part of another one: one server for each of the 150 countries, all cities of four of them, every pair of Double VPN, all of Onion Over VPN, some dedicated IPs and the servers that the fake lands on; the PATH holds no real `nordvpn`. QtTest presses the keys and clicks. It cannot repeat a key that is held down, so Qt's own keyboard driver (`evdevkeyboard`) reads those from a pipe. The service is built first and the panels take it from the stand-in for the bar ([SandboxBar.qml](../tools/sandbox/SandboxBar.qml)), as in Omarchy's shell. A QML warning of the plugin fails the case it came in. A run in which a case of the list did not run, or none did, fails too: `cases.mjs` counts what the language and the part must have, so a new case file that is missing in `integration/shell.qml` turns the check red. Nothing shows on screen and no keyboard focus moves. The cases run in several sandboxes at once: three for each CPU, up to twelve (`CASES_JOBS`), since a case mostly waits.

[integration/watch-secret.sh](integration/watch-secret.sh) looks for a pasted token in the command line and the environment of every process while a login runs (`SIGN-55` to `SIGN-57`, and by hand `SIGN-32`). It takes a made-up token. A real one is only pasted into the panel, never written to a file, and is revoked in Nord Account at the end of the run.

How long it takes: one case about 2 seconds and a whole area like `ACT-` about 20 on the maintainer's machine; in CI the check `test` of a PR about two minutes, and the cases in all 50 languages on one runner 5 minutes, 6 with the rest of the run. Locally, run the cases of your area; the full suite runs in CI.

## CI and the badges

| Workflow | When | What |
|---|---|---|
| [tests.yml](../.github/workflows/tests.yml), check `test` | every PR, required for a merge | The job `fast`: `node tools/check.mjs`, compared with `main` for the texts that the last release still needs, and `node --test tests/`. Beside it twelve jobs `panel`, each in the same container as below: the lint (in the first) and `tests/integration/run.sh --language en --part <i>/12`. They all run to the end, so one run shows every failure. The job `test` passes only when all of them passed. A PR that changes only Markdown, `LICENSE` or `docs/` skips the lint and the cases |
| [integration.yml](../.github/workflows/integration.yml) | every push to `main` and `develop`, and by hand; a push during a run cancels it and starts again | in an `archlinux` container set up by [.github/ci/arch-setup.sh](../.github/ci/arch-setup.sh): [.github/ci/lint.sh](../.github/ci/lint.sh) (`omarchy-plugin-validate`, and `qmllint` with Omarchy's `.qmllint.ini` and its `shell` folder linked as `qs`), `node tools/check.mjs`, compared with Omarchy's languages and plural forms, the unit tests with coverage, `tests/integration/run.sh`; then the badges, on `main` only. Each step after the setup runs even when an earlier one failed, and a failed step fails the run (`shell: bash` gives `pipefail` through `tee`) |
| [weekly.yml](../.github/workflows/weekly.yml) | every Monday, and by hand; its job `client` also on a PR that changes the page, the list of features, the parser or the check | the real NordVPN client and the integration cases again ([below](#the-weekly-run)) |

The two other workflows scan for the Marketplace, and guard `main` and make a release: [docs/agents/release.md](../docs/agents/release.md).

`podman run --rm -v "$PWD:/repo" -w /repo archlinux bash -c '.github/ci/arch-setup.sh && tests/integration/run.sh'` runs the same container on a machine.

The integration workflow uses [.github/ci/badges.mjs](../.github/ci/badges.mjs) to write the badges, the numbers card, the two columns of the features picture ([.github/ci/features-card.mjs](../.github/ci/features-card.mjs), from [docs/nordvpn-features.md](../docs/nordvpn-features.md)), and the Marketplace image, which a release turns into `preview.png` ([docs/agents/release.md](../docs/agents/release.md#the-marketplace-listing)). [.github/ci/pictures.sh](../.github/ci/pictures.sh) uses `tools/look-panel.sh` to draw three panels in `hero.png` (off in English, Double VPN in German, the pause lengths over Settings in French), with the card framed like a panel under them, as wide as their row. It frames the two feature columns side by side in `features.png`, as wide as the hero. The workflow puts these files on the `badges` branch for the README and shields.io.

The card shows test counts, code coverage, NordVPN feature support as a percentage with a bar, and the number of languages in `texts/`. It uses a dash when a test result is missing. In `docs/nordvpn-features.md`, a Yes row counts as one, a Partly row as half, and a Not yet row as zero.

| Badge | Counted as |
|---|---|
| version | the `version` of `manifest.json` |
| unit | the tests of `node --test tests/`: how many, green when all pass, else how many fail |
| integration | the cases of `run.sh`: how many, green when all pass, else how many fail or did not run |
| coverage | the line coverage of `app/logic/*.js` by the unit tests (`--experimental-test-coverage`, the `all files` row of the TAP report). `tests/unit/load.mjs` runs each module in node under its own file URL, so the lines are counted in the real file. QML is not measured (the integration cases run it, with no coverage tool), and `WorldMask.js`, a generated table with no logic, is not loaded by any test, so it is not in the number |

### The weekly run

It finds what changed outside this repository before a user does.

- **`client`**, about a minute: the real NordVPN client of the day, from Omarchy's package repository, against [docs/nordvpn-cli.md](../docs/nordvpn-cli.md) and the parser `app/logic/Cli.js` (with `Answer.js` for a daemon that hangs, and `Login.js`). It needs no Nord account and no secret. [.github/ci/client-check.mjs](../.github/ci/client-check.mjs) starts the daemon in the container, logged out, and compares the version, the commands of `nordvpn --help` with the list in [docs/nordvpn-features.md](../docs/nordvpn-features.md), the settings of a fresh install, the consent question, every row of the page's tables that a client prints logged out (the text and the exit code), a service that is stopped or hangs, a user without access, each switch, protocol and pause length the panel asks for, the network settings and the allowlist, read back by the panel's own parser, and what a switch deletes: the panel must ask about exactly the subnets the daemon removes. The texts that only a logged-in client prints are looked for in the client's files. It takes all of this from the page: there is no second list of texts.
- **`panel`**: `integration.yml` again, so a new Omarchy that breaks the panel shows too.

What it cannot see: a login that works, a connect, and what a command does while the VPN is up. A one-word name of a `status` line that some library in the client also has could change unseen. When NordVPN's API refuses a call, the four failed logins are left out with a warning.

**The branch.** The weekly `client` takes `develop`: the page is brought up to a new client there, and the run is green again. The weekly `panel` takes `main`, what users have: every push to `develop` runs those cases anyway. A run by hand takes the branch it is started on. GitHub reads the schedule from `main` only, so a change of it counts from the next release on.

**When `client` is red**, the summary on the run's page names each difference with both sides, and a new version with a link to its changes. A new command gets a row in the list of features. A new version alone is red too, until the page names it: try it logged in, then bring the page up to it, its version included. `unit/fake-*.test.mjs` then fail until the fake follows, and the parser, the texts and the cases change in the same PR. Users get it with the next release.

GitHub mails a failed weekly run to the person who last changed its `cron` line, and turns the schedule off after 60 days with no activity in the repository.

```sh
gh workflow run weekly.yml --ref develop                      # by hand
gh workflow run weekly.yml --ref develop -f client=6.1.1-1    # an older client: red
podman run --rm --cap-add NET_ADMIN -v "$PWD:/repo:ro" -w /repo archlinux bash -c '.github/ci/client-setup.sh && node .github/ci/client-check.mjs'
```

## A run

CI keeps every run in its log. Before a run of the bar cases, restart the shell (`omarchy restart shell`) after the checkout: the bar does not load a changed plugin by itself. A run of the bar cases by hand is recorded as a comment on the ticket or release issue it serves: the commit, then one line per case that did not pass (`KEY-01 fail: ...`). Each failure becomes a fix, with its case passing, or an issue.

## What is tested, and what is not

- **Unit tests** cover every `app/logic/*.js` module but the generated `WorldMask.js`: navigation (`Cursor`), the poll interval, the parsing of every `nordvpn` output the panel reads (`Cli`), markup-shaped text, and [tools/check.mjs](../tools/check.mjs) ([unit/check.test.mjs](unit/check.test.mjs) feeds it broken copies of the manifest and `texts/`).
- **Markup-shaped input** (`<b>x</b>`, `<img src=x>`) is a case in every place where a server, place, error or account text reaches a `Text` item: the place, group, IP, error, email, plan and account details (DATA-60, DATA-65, DATA-66), and the bar tooltip (DATA-64); the other strings are checked as plain strings in the unit tests.
- **Right-to-left alignment** of the `Text` items that set `horizontalAlignment: Text.AlignLeft` is L10N-16 (Arabic).
- **Not tested, on purpose**: a stale translation (an English string changes and the 49 other files do not). Nothing can tell a stale text from a good one, and the placeholders, keys and plural forms are checked. The English change is reviewed in its PR. The words the Marketplace security baseline flags are not checked either, because a check that names them would be scanned itself.
