# Tests

Every test and regression case of the plugin lives here, in two folders.

| Folder | What | Run |
|---|---|---|
| [unit/](unit/) | The `plugin/*.js` modules in node, one test file per module, and [unit/cases.test.mjs](unit/cases.test.mjs): the regression cases that need no panel, by ID | `node --test tests/`. CI runs it on every PR and on `main` |
| [integration/](integration/) | The regression cases of the whole panel, one file per area, by ID. Most are scripts; the ones that need the real bar are steps for a person | `tests/integration/run.sh`, which CI runs on every push to `main`, and `tests/integration/run.sh --bar` for the list done by hand |

## A regression case

A case checks one thing a user can see or do, down to what the `nordvpn` client does. Its ID is a prefix and a number; a number is never reused, and a removed case leaves a gap. Change a case in the same PR that changes the behaviour it checks. A feature that is not built yet has no cases; its issue says which prefix gets them.

| Prefix | File | What it covers |
|---|---|---|
| ST, MAP | [states.js](integration/states.js) | Every state of the client: the head, the map, the caption and buttons, the numbers, the message line, setup and sign-in |
| ACT | [actions.js](integration/actions.js) | The buttons under the map and what the client is asked |
| KEY | [keys.js](integration/keys.js) | The keyboard cursor and focus, every key in every area, the mouse |
| FAV, LOC, SRC | [lists.js](integration/lists.js) | The Favorites and Locations tabs, stars and recent places, the search |
| SPC | [specialty.js](integration/specialty.js) | The Specialty tab and the server groups of nordvpn 6.1.1 |
| SET | [settings.js](integration/settings.js) | The Settings tab: switches, protocol, account |
| DATA | [data.js](integration/data.js) | Polling, the catalog and its cache, server load, layouts, saved settings, safe text |
| BAR, IPC | [bar.js](integration/bar.js) | The bar icon, its clicks and tooltip, the IPC calls |
| L10N | [language.js](integration/language.js) | Languages, plural forms, digits, right-to-left |

An entry in a case file is one of:

- **A script**: `id`, `title` (what it checks), the fake's `state` and the options `start()` in [integration/shell.qml](integration/shell.qml) takes (settings, fake variables, catalog, language, closed), and `run(t)`, the steps and checks. `t` presses keys (`t.key`, `t.type`), clicks (`t.click(t.button("Pause"))`), reads the panel (`t.panel`, `t.vpn`, `t.texts()`), the `nordvpn` calls the fake logged (`t.calls()`) and the saved widget settings (`t.settings`), and checks (`t.check`, `t.eq`). [integration/common.js](integration/common.js) has the steps cases share.
- **Blocked**: `id` and `blocked`, why the sandbox cannot check it and where it is checked instead (a canvas painting, a look, a known limit).
- **In the real bar**: `id`, `p` (priority: 1 the panel is broken without it, run before every release; 2 a feature works wrong; 3 a detail of wording or look), `bar` (the state to start from, then the steps) and `expected` (every part of it is checked). Only what the sandbox cannot show: the layer-shell window, real focus, hover and scrolling, the real connection, the terminal the panel opens, the other panels on the bar. A case that changes the connection is run by the maintainer or with them at the machine. One ID can have a script and a bar entry: the script checks the panel's side, the bar entry the real bar's. [Issue 66](https://github.com/imurashka/omarchy-nordvpn/issues/66) moves every bar case a fake can stand in for into the scripts.

Unless a case says otherwise, it starts with the panel just opened, English, NordLynx, and the settings `tools/look-panel.sh` uses: favorites Poland, United Kingdom and New York; recent places Poland, Netherlands, Double VPN, Germany, Sweden and Tokyo. The fake's states are listed at the top of [tools/fake-nordvpn.sh](../tools/fake-nordvpn.sh); `not-installed` is the option `installed: false`.

## The sandbox

`tests/integration/run.sh` builds the panel afresh for each case in an offscreen quickshell ([tools/look-panel/sandbox.sh](../tools/look-panel/sandbox.sh)), with [tools/fake-nordvpn.sh](../tools/fake-nordvpn.sh) as `nordvpn`, stand-ins for the floating terminal, `curl` and `hyprctl`, and the server catalog [tools/look-panel/countries.json](../tools/look-panel/countries.json), a saved answer of the NordVPN API; the PATH holds no real `nordvpn`. QtTest presses the keys and clicks. Nothing shows on screen and no keyboard focus moves. The cases run in six sandboxes at once (`CASES_JOBS`); a full run takes under two minutes.

## CI and the badges

| Workflow | When | What |
|---|---|---|
| [tests.yml](../.github/workflows/tests.yml), check `test` | every PR, required for a merge | `node tools/check.mjs` and `node --test tests/` |
| [integration.yml](../.github/workflows/integration.yml) | every push to `main`; a push during a run cancels it and starts again | the unit tests with coverage and `tests/integration/run.sh`, in an `archlinux` container set up by [tools/ci/arch-setup.sh](../tools/ci/arch-setup.sh); then the badges |

`podman run --rm -v "$PWD:/repo" -w /repo archlinux bash -c 'tools/ci/arch-setup.sh && tests/integration/run.sh'` runs the same container on a machine.

The integration workflow writes the README's badges with [tools/ci/badges.mjs](../tools/ci/badges.mjs) to the branch `badges`, and shields.io reads them from there:

| Badge | Counted as |
|---|---|
| unit tests | the tests of `node --test tests/` that pass, of all |
| integration tests | the cases of `run.sh` that pass, of all that ran |
| cases in CI | the case IDs with a script or a test in [unit/cases.test.mjs](unit/cases.test.mjs), of all case IDs, the ones only in the real bar included; 100% is the goal |
| JS coverage | the line coverage of `plugin/*.js` by the unit tests (`--experimental-test-coverage`); QML is not measured |
| client coverage | the commands of [integration/client.txt](integration/client.txt) the run made the fake log, of all the plugin can run; the job's log names the ones never run |

## A run

A run is recorded as a comment on the ticket or release issue it serves: the commit, the counts `run.sh` prints, then one line per case that did not pass (`KEY-12 fail: ...`), with the bar cases run by hand. Each failure becomes a fix, with its case passing, or an issue.
