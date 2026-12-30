# Tests

| Folder | What | Run |
|---|---|---|
| [unit/](unit/) | The `app/logic/*.js` modules, `tools/check.mjs`, CI's badge parser, which cases a run has, the folder and the locale of the sandbox, the fake `nordvpn` against the real client's texts in [docs/nordvpn-cli.md](../docs/nordvpn-cli.md) (`fake-*.test.mjs`), and `texts/` against [docs/texts.md](../docs/texts.md) | `node --test tests/` |
| [integration/](integration/) | The regression cases of the whole panel, one file per area, by ID. Most are scripts; the ones that need the real bar are steps for a person | `tests/integration/run.sh ACT-05`, or `ACT-` for an area. `--language en` before the IDs for one language, `--part 1/12` for every twelfth case, `--bar` for the list done by hand |

Locally run the cases of your area: one takes about 2 seconds, an area like `ACT-` about 20. CI runs the rest: [docs/agents/ci.md](../docs/agents/ci.md).

What only a module of `app/logic/` returns is tested in that module's file in `unit/`, not by a script: node runs it faster. A case checks what the panel shows or does with it.

## A regression case

A case checks one thing a user can see or do, down to what the `nordvpn` client does. Its ID is a prefix and a number; a number is never reused, and a removed case leaves a gap. Change a case in the same PR that changes the behaviour it checks. Before you add one, look for a case that already goes through that state: one more check there is better than one more start. A new case file needs no other edit than its row here: `cases.mjs` finds the files and plans the run, and two scripts with one ID stop it.

| Prefix | File | What it covers |
|---|---|---|
| ST, MAP | [states.js](integration/states.js) | Every state of the client: the head, the map, the caption and buttons, the numbers, an error over the map, setup and login |
| ACT | [actions.js](integration/actions.js) | The buttons under the map and what the client is asked |
| KEY | [keys.js](integration/keys.js) | The keyboard cursor and focus, every key in every area, the mouse |
| FAV, LOC, SRC | [lists.js](integration/lists.js) | The Favorites and Locations tabs, stars and recent places, the search |
| SPC | [specialty.js](integration/specialty.js) | The Specialty tab, the server groups and the countries and cities they open, and the pairs of Double VPN |
| SET | [settings.js](integration/settings.js) | The Settings tab and its pages |
| DATA | [data.js](integration/data.js) | Polling, the catalog, the list of servers and their cache, server load, keyboard layouts, saved settings, the scrollbar and the insets of the lists, safe text |
| BAR, IPC | [bar.js](integration/bar.js) | The bar icon, its clicks and tooltip, the IPC calls |
| SIGN | [signin.js](integration/signin.js) | Logged out: the consent step, the login and the logout |
| UPD | [update.js](integration/update.js) | A newer release of the plugin, Restart shell, and the cup when there is none |
| MON | [monitors.js](integration/monitors.js) | Two monitors, an unplugged one, a plugin that is reloaded, a bar that gives no service |
| L10N | [language.js](integration/language.js) | Languages, plural forms, digits, right-to-left. Which text is measured by which case is in [docs/texts.md](../docs/texts.md#rooms) |

### How to write one

```js
  { id: "SET-999", state: "connected", vars: ["PQ=disabled"], title: "TCP while connected asks first, and Cancel changes nothing", run: function(t) {
    C.pickProtocol(t, "TCP")
    t.check(C.asks(t), "no question")
    C.answer(t, "Cancel"); t.wait(300)
    t.eq([C.changes(t), t.vpn.vpnSettings.protocol], [[], "nordlynx"], "commands, protocol")
  } },
```

- **`title`** is what must be so, at most 120 characters: a run prints it under a failure. The steps are in the code.
- **The start.** `state` is a state of the fake ([tools/fake-nordvpn.sh](../tools/fake-nordvpn.sh) lists them at its top, and the variables that `vars` sets). The panel is just opened, in English, with NordLynx, on Favorites: Poland, United Kingdom and New York, then the recent places Poland, Netherlands, Double VPN, Germany, Sweden and Tokyo. `start()` in [shell.qml](integration/shell.qml) lists the other options, like `settings`, `catalog`, `closed`, `monitors` and `installed`; `t.start(state, options)` starts again inside a case.
- **Post-quantum encryption is on in the fake**, and NordVPN then refuses every protocol but NordLynx. A case about another protocol needs `PQ=disabled`.
- **A user's step**: `t.key(Qt.Key_Down)`, `t.type("ger")`, `t.hold(key, ms)`, `t.click(t.button("Pause"))`, `t.hover(t.row("Germany"))`, `t.card(title)`. **A step outside the panel**: `t.fake("connect de")` runs the fake as a terminal does, `t.setVar("STATUS=disconnected")` changes what it says next.
- **What a user sees**: `t.shows(text)`, `C.hero(t)` (the head), `C.told(t)` (over the map), `C.asks(t)` (a question), `C.mainTexts(t)` (the buttons), `C.rowTitles(t)`, `C.hint(t)`, `C.named(t, objectName)`. Read these before the names inside `t.panel` and `t.vpn`. **What NordVPN was asked**: `C.called(t, line)`, `C.changes(t)`, `C.switches(t)`, `t.calls()` after `t.clearCalls()`.
- **Look in [common.js](integration/common.js) first.** A step that a second file needs goes there.
- **Wait with `t.until(function() { return ... }, ms)` and check its answer.** `t.wait(ms)` is only to show that nothing happens. `C.state(t, "connected")` and `C.connectStarted(t)` wait and fail the case by themselves.
- **One `t.eq([a, b], [x, y], "what a and b are")`** says more in a failure than two `t.check(a && b, "wrong")`.
- **See it fail once**: break the line of the plugin that the case is about, and run it. A check that passes then checks nothing.

A failure is one line with the first check that failed, the title under it: `SET-999 fail: commands, protocol: [["nordvpn set protocol openvpn_tcp","nordvpn connect Poland Warsaw"],"openvpn_tcp"], expected [[],"nordlynx"]`. The later checks of the case ran too, but only the first one counts. A QML warning of the plugin fails the case it came in, and so do a crash and a hang of two minutes. `t.log(text)` prints a line of your own, and `t.shot(file)` saves a picture. `tools/look-panel.sh` draws the panel as one case of the same shell; with `--do '<steps>'` it takes the steps of a case first.

### In the real bar

A case that needs the real machine (the layer-shell window and its keyboard focus, the windows of the real bar, the real tunnel, NordVPN's servers, a reboot) is an entry with `bar` (the state to start from, then the steps), `expected`, `why` it is not a script, and `p`: 1 the panel is broken without it, run before every release; 2 a feature works wrong; 3 a detail. `tests/integration/run.sh --bar` prints them. One ID can have a script for the panel's side and an entry for the real bar's.

Restart the shell (`omarchy restart shell`) after the checkout, since the bar does not load a changed plugin by itself. A case that changes the connection is run by the maintainer or with them at the machine. A run is recorded as a comment on the ticket or release issue it serves: the commit, then one line for each case that did not pass (`KEY-01 fail: ...`). Each failure becomes a fix, with its case passing, or an issue.

## The sandbox

[tools/sandbox/sandbox.sh](../tools/sandbox/sandbox.sh) runs the panel in an offscreen quickshell: nothing shows on screen and no keyboard focus moves. It runs in the locale of its language, since the font depends on that, and it is deleted when its shell ends. The PATH holds no real `nordvpn`, only the fake, and stand-ins for the terminal, the browser, `curl` and `hyprctl`. The catalog ([countries.json](../tools/sandbox/countries.json)) is a saved answer of NordVPN's API, and [servers.json](../tools/sandbox/servers.json) a small part of one: one server for each country, all cities of four of them, every pair of Double VPN, Onion Over VPN, some dedicated IPs and the servers that the fake lands on. The cases run in several sandboxes at once, three for each CPU, up to twelve (`CASES_JOBS`), since a case mostly waits.

A pasted token never goes into a check's message: the cases name where it showed. [watch-secret.sh](integration/watch-secret.sh) looks for it in every process while a login runs (`SIGN-55` to `SIGN-57`, and by hand `SIGN-32`). A real token is only pasted into the panel, never written to a file, and is revoked in Nord Account after the run.

## Not tested, on purpose

- A stale translation: an English text changes and the 49 other files do not. Nothing can tell a stale text from a good one, so the PR of the English change is where they are read.
- The words that the Marketplace's scan flags: a check that names them would be scanned itself.
