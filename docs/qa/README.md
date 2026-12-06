# Regression test cases

The cases a tester runs before a release, the way a QA team keeps them in a test management tool: what to set up, what to do, and what must happen. They are not scripts. Each case checks one thing a user can see or do, down to what the `nordvpn` client does.

Change a case in the same PR that changes the behaviour it checks. A feature that is not built yet has no cases; its issue says which file gets them.

## Files

| File | Prefix | What it covers |
|---|---|---|
| [bar.md](bar.md) | BAR, IPC | The bar icon, its clicks and tooltip; the IPC calls |
| [states.md](states.md) | ST, MAP | Every state of the client: the head, the caption, the buttons, the numbers, the map, the setup and sign-in cards |
| [actions.md](actions.md) | ACT | The buttons under the map: Quick connect, Cancel, Reconnect, Pause, Resume now, Disconnect, and what the client does |
| [keys.md](keys.md) | KEY | The keyboard cursor and focus: every key in every area, the search field's keys, the mouse moving the cursor |
| [lists.md](lists.md) | FAV, LOC, SRC | The Favorites and Locations tabs, stars and recent places, a country's cities, the search |
| [specialty.md](specialty.md) | SPC | The Specialty tab: server groups per protocol, Double VPN, Onion over VPN, Obfuscated, Dedicated IP |
| [settings.md](settings.md) | SET | The Settings tab: every switch, the protocol, the account and sign-out |
| [data.md](data.md) | DATA | Polling, the catalog and its cache, server load, home, saved favorites, safety of shown text |
| [language.md](language.md) | L10N | Languages, plural forms, digits, right-to-left |

## A case

| Column | Meaning |
|---|---|
| ID | Prefix and number. A number is never reused; a removed case leaves a gap |
| P | Priority. 1: the panel is broken without it, run it before every release. 2: a feature works wrong. 3: a detail of wording or look |
| Run | Where the case can run (see below); the first one listed is the cheapest |
| Case | The state to start from, then the steps |
| Expected | What must be true at the end; every part of it is checked |

Unless a case says otherwise, it starts with the panel just opened, the language English, NordLynx as the protocol, and the settings `tools/look-panel.sh` uses by default: favorites Poland, United Kingdom and New York; recent places Poland, Netherlands, Double VPN, Germany, Sweden and Tokyo. The states are those of `tools/fake-nordvpn.sh`: `connected` (Warsaw, Poland #282), `double` (Double VPN, United Kingdom to Netherlands #10), `off`, `connecting`, `paused`, `signed-out`, `daemon-down`, `no-access`; plus `not-installed` (no `nordvpn` on the PATH) and `blocked` (`off` with Kill Switch on).

## Where a case runs

- **node**: the logic in a `plugin/*.js` module, called from a script or a test in `tests/`. Fastest; the result is a value, not a picture.
- **sandbox**: the whole panel in an offscreen quickshell, as `tools/look-panel.sh` runs it, with a fake `nordvpn` on the PATH. QtTest (`/usr/lib/qt6/qml/QtTest`) can press keys and click there, and the panel's properties can be read. It never touches the real client, the screen or the keyboard. A case that needs a connect to change the state needs a fake that keeps the state between calls.
- **bar**: the real bar, after `omarchy-restart-shell`, with the real client. Only what the sandbox cannot show: the layer-shell window, real focus, hover, scrolling, the real connection, the terminal the panel opens, the other panels on the bar. A `bar` case that changes the connection is run by the maintainer or with them at the machine.

## A run

A run is recorded as a comment on the ticket or release issue it serves: the commit, then one line per case that did not pass (`KEY-12 fail: ...`, `SPC-04 blocked: no OpenVPN account`), and the count of passed cases. Each failure becomes a fix with a test where the logic is in a JS module, or an issue.
