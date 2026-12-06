# Regression cases

What must keep working before a release: what to set up, what to do, and what must happen. Each case checks one thing a user can see or do, down to what the `nordvpn` client does, and has an ID (prefix and number; a number is never reused, a removed case leaves a gap).

Most cases are scripts, and one command runs them all. Only the cases that need the real bar or the real client are written here, for a person (or an agent with them) to run.

Change a case in the same PR that changes the behaviour it checks: its script, or its row here. A feature that is not built yet has no cases; its issue says which prefix gets them.

## Where a case runs

| Run | Where | How |
|---|---|---|
| node | The logic of a `plugin/*.js` module, in node | `node --test tests/`: [tests/cases.test.mjs](../../tests/cases.test.mjs) holds the cases by ID, the other test files the modules' own tests. CI runs it on every PR |
| sandbox | The whole panel in an offscreen quickshell, with [tools/fake-nordvpn.sh](../../tools/fake-nordvpn.sh) as `nordvpn` and stand-ins for the terminal, `curl` and `hyprctl` ([tools/look-panel/sandbox.sh](../../tools/look-panel/sandbox.sh)). QtTest presses the keys and clicks. Nothing shows on screen, no keyboard focus moves, and the real client, terminal and network are never reached | `tools/run-cases.sh`, or some of them: `tools/run-cases.sh KEY- ACT-03`. The scripts are in [tools/cases/](../../tools/cases/), one file per prefix. Not in CI: it needs quickshell and the Omarchy shell. The cases run in six sandboxes at once (`CASES_JOBS`); a full run takes under two minutes |
| bar | The real bar, after `omarchy-restart-shell`, with the real client | By hand, from the files below. Only what the sandbox cannot show: the layer-shell window, real focus, hover and scrolling, the real connection, the terminal the panel opens, the other panels on the bar. A case that changes the connection is run by the maintainer or with them at the machine |

A sandbox case that cannot be checked there (a canvas painting, a look) is listed in its script as `blocked`, with the reason and where it is checked instead.

## A sandbox case

A case in `tools/cases/<file>.js` is an object: `id`, `title` (what it checks), the fake's `state` and the options `tools/cases/shell.qml` documents at `start()` (settings, fake variables, catalog, language), and `run(t)`, the steps and checks. `t` presses keys (`t.key`, `t.type`), clicks (`t.click(t.button("Pause"))`), reads the panel (`t.panel`, `t.vpn`, `t.texts()`), the `nordvpn` calls the fake logged (`t.calls()`) and the saved widget settings (`t.settings`), and checks (`t.check`, `t.eq`). `tools/cases/common.js` has the steps cases share.

Unless a case says otherwise, it starts with the panel just opened, English, NordLynx, and the settings `tools/look-panel.sh` uses: favorites Poland, United Kingdom and New York; recent places Poland, Netherlands, Double VPN, Germany, Sweden and Tokyo. The fake's states are listed at the top of `tools/fake-nordvpn.sh`; `not-installed` is the option `installed: false`.

## The bar cases

| File | Prefix | What it covers |
|---|---|---|
| [bar.md](bar.md) | BAR, IPC | The bar icon, its clicks and tooltip; the IPC calls |
| [states.md](states.md) | ST, MAP | The states of the client as the real bar shows them; setup and sign-in |
| [actions.md](actions.md) | ACT | The buttons under the map with the real client |
| [keys.md](keys.md) | KEY | Keys and the mouse in the real layer-shell window |
| [lists.md](lists.md) | FAV, LOC | Favorites and Locations with the real client |
| [specialty.md](specialty.md) | SPC | The server groups with the real client: what each one does |
| [settings.md](settings.md) | SET | The switches with the real client |
| [data.md](data.md) | DATA | Polling, the network and saved settings on the real machine |
| [language.md](language.md) | L10N | Languages in the real bar |

A row's Run is `bar`, or `sandbox, bar` when a script checks the panel's side and the row the real bar's. [Issue 66](https://github.com/imurashka/omarchy-nordvpn/issues/66) moves every bar case a fake can stand in for into the scripts.

| Column | Meaning |
|---|---|
| P | Priority. 1: the panel is broken without it, run it before every release. 2: a feature works wrong. 3: a detail of wording or look |
| Case | The state to start from, then the steps |
| Expected | What must be true at the end; every part of it is checked |

## A run

A run is recorded as a comment on the ticket or release issue it serves: the commit, the counts `tools/run-cases.sh` prints, then one line per case that did not pass (`KEY-12 fail: ...`), with the bar cases run by hand. Each failure becomes a fix, with its case passing, or an issue.
