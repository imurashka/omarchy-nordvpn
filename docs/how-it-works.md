# How it works

The rule that every change follows, where the panel gets its data, how it handles them, and which file holds what. What users can see and do is in the [panel guide](features.md); what was decided about the panel, and why, in [the panel](panel.md).

## NordVPN decides

NordVPN holds the state; the panel is a view of it (the maintainer, 2026-12-23). The panel does not invent, redesign or improve how NordVPN works. For every change, first ask how NordVPN itself does it:

1. **What the client or its daemon does by itself, the panel leaves to it.** The panel keeps no second copy of the state and makes no promise the client does not make.
2. **What they do not do, the panel does as NordVPN's own Linux app does.** The source is [nordvpn-linux](https://github.com/NordSecurity/nordvpn-linux) at the tag of the installed version: `gui/` is the app, `cli/` the command, `daemon/` the service. Then see it on the real client.
3. **Where NordVPN is silent**, follow a published guideline, and name it with a link in the ticket or the PR.
4. **Never a guess and never our own idea.** "It seemed better this way" is not a reason.

The rule covers what is already built and released. When the panel differs from NordVPN, the panel changes, and so do the doc and the test case that say otherwise. For the shell's side (the bar, the plugin, its update) Omarchy stands in NordVPN's place: do as its shell, its docs and its built-in plugins do.

Five exceptions, on the maintainer's word:

1. **The panel warns that routing is off** (2026-12-24, [#244](https://github.com/imurashka/omarchy-nordvpn/issues/244)). With `set routing off` a connected VPN carries nothing, and NordVPN says "Connected" and no more. So the shield, the map, the tooltip and the line over the buttons warn, since a user would think that the VPN protects them. Do not take it out because NordVPN has no such warning.
2. **The panel says when a DNS server of the user's own does not do its work** (2026-12-27, [#249](https://github.com/imurashka/omarchy-nordvpn/issues/249)). NordVPN says nothing in both cases ([measured](nordvpn-cli.md#set-dns)).
   - **A private address**, such as a Pi-hole at home, has a line in the urgent color while NordVPN's firewall blocks it. Without it the VPN looks connected and no site opens. The line gives no way around the block: NordVPN blocks these addresses on purpose, against DNS leaks, and port 53 on the allowlist with LAN discovery on can leak and did not help everybody ([nordvpn-linux#501](https://github.com/NordSecurity/nordvpn-linux/issues/501)).
   - **A public server** may be answered for by NordVPN's own DNS, so a family filter would not filter and nobody would see it. The note under the field says so for all servers, with "may": NordVPN has no list of them, and one of ours would soon be wrong. It stands in the place of the second sentence of the app's note, which only advises the default settings.
3. **The panel asks before a very large subnet goes on the allowlist** (2026-12-27), `/8` or wider, where NordVPN's own warning begins. NordVPN adds it and warns afterwards. Such a range takes a large part of the internet, up to all of it, past the VPN and Kill Switch while the VPN stays connected. The question names the addresses that it covers, and NordVPN's warning still shows after the yes.
4. **The user can choose through which country Double VPN goes in** (2026-12-29, [#274](https://github.com/imurashka/omarchy-nordvpn/issues/274)). The app offers only the exit, and the command takes an entry only by the name of a server. So the panel names the server, and still leaves the choice of it to NordVPN ([how](#the-server-of-a-pair)). A press on the exit country alone leaves the entry to NordVPN too. The exception ends there: the panel lists no servers, and auto-connect takes no pair, because NordVPN refuses a server there.
5. **The panel does not ask about what NordVPN will refuse** (2026-12-30). While post-quantum encryption is on, NordVPN takes no protocol but NordLynx. The app first asks to reconnect and shows the refusal after the yes; the panel shows it at once. What does nothing for the user goes, also when the app has it.

The rule does not touch the panel's look and layout, where a new part follows what the panel already has (the maintainer, 2026-12-24) and else is what is easiest to use, which counts as much as being correct (the maintainer, 2026-12-29), or what only shows and finds things and changes nothing in how NordVPN works: the map, the search, the favorites and the recent places.

## Where the data comes from

| Data | Source | When |
|---|---|---|
| State, server, IP, traffic, uptime | `nordvpn status` | every second while the panel is open on any monitor, every 1.5 s while NordVPN connects or a command of the user's runs, and once more after the state changed, every `refreshIntervalSec` (10 s) otherwise. In a pause also 2 s before its end, and then every 1.5 s. Stopped after 5 s |
| Settings, with the analytics consent (`User Consent`) | `nordvpn settings` | with every status while NordVPN answers, and after a change. Stopped after 10 s; a read that fails keeps the last values |
| Login, with the account's email, plan and details | `nordvpn account` | with every status while the panel is open or the user is logged out; closed and logged in, once after the state changed, as a logout takes the VPN down; and after a login or logout of the panel. The limit as for the settings. After an answer that failed, see below |
| Server groups | `nordvpn groups` | when NordVPN answers for the first time or again, when the panel opens, and when the protocol changed |
| Countries, cities, coordinates, server counts | `https://api.nordvpn.com/v1/servers/countries`, cached | once a day, when the panel opens. A download that fails or brings no list of countries leaves the cache as it is, and the next open tries again; so it does with a cache that cannot be read. The cache shows at once. Without it the list falls back to `nordvpn countries`: names only |
| Every server: its name, city, groups and protocols, and the entry of a Double VPN server | `https://api.nordvpn.com/v1/servers?limit=0`, made small and cached ([below](#every-server-and-its-groups)) | as the countries |
| A good server for a pair of Double VPN | `https://api.nordvpn.com/v1/servers/recommendations` ([below](#the-server-of-a-pair)) | at a press that connects to a pair |
| Server load | `https://api.nordvpn.com/v1/servers?filters[servers.name]=<server>`, by the name that `nordvpn status` prints | only while the panel is open and the VPN connected: at the open, when the server changes, and every minute. One that cannot be read is a dash |
| A newer version of the plugin | `https://api.github.com/repos/imurashka/omarchy-nordvpn/releases/latest`, against `version` in `manifest.json` on the disk ([An update](#an-update)) | when the shell starts, every six hours, as Omarchy's own update icon does, and when the network comes back; a failed check keeps the last answer |
| Home | `readlink /etc/localtime` | once |
| Keyboard layouts | `app/logic/layout_keys.py`: `python3` over libxkbcommon | the first time a search finds nothing while the panel is open; kept until it closes |

The cache is `~/.cache/imurashka.nordvpn`. Favorites, recent places, the last place used and the pause length picked last are in the widget's entry in `~/.config/omarchy/shell.json` (`favorites`, `recent`, `lastTarget`, `pauseLast`). The place of auto-connect is not among them: NordVPN holds it, and the panel keeps no copy ([when the panel names it](panel.md#settings)).

The app gets every change from the daemon as a push. The command has none, so the panel asks again and again. A closed panel misses one change: a logout while the VPN is off shows at the next open, and the shield says "Not secured" until then. To see it, a closed panel would have to run `nordvpn account` all day, and that makes the daemon ask Nord's API every minute ([nordvpn-cli.md](nordvpn-cli.md#account)); the app does not do that.

**The account while Nord's API fails** ([#212](https://github.com/imurashka/omarchy-nordvpn/issues/212)). The daemon keeps a good answer for a minute and a failed one not at all, so with every poll the panel would ask Nord's API once a second. So the polls wait as the daemon waits between its own tries, 10 s, and from the fourth failure in a row a minute (`Cli.accountWait`). An opening, a new state of the VPN and a login still ask at once.

## Every server and its groups

`nordvpn countries` ignores the server groups, and no command lists servers, so the panel asks [NordVPN's public API](nordvpn-cli.md#nordvpns-public-api) for all of them (`Servers.js`). The daemon makes the same list for the app, by the same rules: a server counts only when it is online and can do the protocol in use, and Obfuscated is made from the ordinary servers, with NordWhisper only. Nothing of the list is written in the code but the numbers that the API has for the groups and the protocols.

- **The answer never enters the shell.** It has about 6,700 servers and 3.6 MB of JSON (40 KB on the wire); read inside quickshell it stopped the main thread for 0.1 s and left about 70 MB in memory (2026-12-29). So `curl` gives it to `jq` with the filter `servers.jq`, as Omarchy's own Elsewhen panel does with GitHub's answer about a user. What is left is 70 KB, about 320 entries for the servers that differ only in their number.
- **It is a second download beside the countries, not in their place.** The countries have the coordinates, the names and the counts, are small and show at once. When the large answer is broken, changes its form or does not come, only the places of the groups and the search for a server are missing.
- **A server of the list that is not as expected is left out**, by `servers.jq` and again by `Servers.parse`: the names for `nordvpn connect` are made from its parts. A country or a city that the catalog does not have is not offered.
- **Dedicated IP and Dedicated Server have no places**, since NordVPN takes their servers from the account, and the search does not find a dedicated IP server, as in the app.

## The server of a pair

`nordvpn connect` takes no pair of countries, so the panel connects to one server of the pair that the user chose. Which one is NordVPN's word ([#281](https://github.com/imurashka/omarchy-nordvpn/issues/281)):

1. **The panel asks where the daemon asks**, at the API's [recommendations](nordvpn-cli.md#nordvpns-public-api). The daemon asks for the ten servers of the exit with the lowest load, which come in random order, and takes the first. The API has no filter for the entry, so the panel asks for all servers of the exit, with their load.
2. **Of the ten best it takes the first one of the pair** (`Servers.chooseServer`): the one that the daemon would have taken with this entry. When all ten come in elsewhere, it takes the server of the pair with the lowest load. So a Reconnect can take another server, as it does for a country.
3. **An answer is checked before a name goes into the command**, since the API ignores a filter it does not know, in silence: the group, the protocol, the exit and the entry of each server, and the two countries in its name.
4. **With no answer in 3 s, or one that names no Double VPN server of the exit**, it is any server of the pair from the panel's own [list](#every-server-and-its-groups), as the daemon goes on with its list. With Kill Switch on and the VPN off it is always so, since the panel has no internet then.
5. **When there is no server of the pair, the panel says it and nothing runs.** Never another pair: the user would think that the traffic goes in where they said. A VPN that is up or paused stays so.

The command is `nordvpn connect --group Double_VPN se-nl18`: without `--group`, `nordvpn status` has no `Group:` line, and the user did choose Double VPN. A connect to one server that the search found stays without it, since the app sends none there.

**It is one command from the press on.** The choice is a part of the connect in the queue (`needs` in `Queue.js`), before `nordvpn` starts. So Cancel stops it with the VPN as it was, and it goes on when the panel closes. What ends the VPN waits for it, as for every connect in the queue: the daemon may not know of it yet, and the VPN would go up after a logout.

## One service for all monitors

Omarchy builds the panel once for each monitor. The panels share one `Service.qml` ([#180](https://github.com/imurashka/omarchy-nordvpn/issues/180)): `manifest.json` has the kind `service` beside `bar-widget`, so Omarchy's shell starts one service with the plugin, and ends it when the plugin is turned off or reloaded. All that is known about NordVPN is in it, so a connect started on one monitor is cancelled on another. What belongs to one panel stays in it: the tab, the search, the cursor, a question on screen.

- **A panel takes the service from the bar**, `bar.shell.serviceFor("imurashka.nordvpn")`, and reads it as `Panel.vpn`. A bar from a third party gets no service from Omarchy's shell, on purpose: the panel there works with a `Service` of its own.
- **A service knows its panels** (`Service.panels`). With none it starts nothing. The first one also does what must happen once: it saves the last place, and sends the notification of a new version.
- **`keepLoaded` is not in the manifest**: Omarchy would then keep the old service after an update that brings a new panel. For the same reason the service and the panel are in one folder, which `tools/check.mjs` checks.
- **`Service.qml` and what it uses hold no inline component** (`component Name: ...`): the shell loads the file as the service and again as a type of the panel, and Omarchy's Quickshell then says that `Name` is not a type, and the widget is missing from the bar. The sandbox has the same `//@ pragma OmarchyLoadPatch` as Omarchy's `shell.qml`, so every case fails on it.

When Omarchy ends the service in the middle of a connect, the `nordvpn connect` it runs is killed and NordVPN goes on connecting. The new service treats that as a connect from elsewhere.

## An update

A newer release shows a dot on the shield, an Update button and a "What's new" link in the head, and one Omarchy notification per version (the version told is kept in the cache). **Update** runs `omarchy-plugin-update imurashka.nordvpn` in a floating terminal, with `GIT_PAGER=cat`, so the question follows the changes at once ([omacom/omarchy#13345](https://github.com/omacom/omarchy/pull/13345)). It never passes `--yes`: the user sees what comes and agrees to it, and the Marketplace's reviewer holds a plugin that skips this.

A running shell never reads a QML or JS file a second time ([omacom/omarchy#6981](https://github.com/omacom/omarchy/issues/6981)), so the old code runs until the shell restarts ([#183](https://github.com/imurashka/omarchy-nordvpn/issues/183)).

- **The panel knows which version runs**: `VERSION` in `Release.js` is part of the code, and `version` in `manifest.json` is read from the disk. When they differ, the head shows **Restart shell**. A release that is newer than the files goes first, because its Update ends with the restart too.
- **Update restarts the shell by itself**, when it has brought another version. A no in the terminal restarts nothing. Omarchy does the same at the end of `omarchy update`.
- **The code's folder sorts before `manifest.json`** (`app/`), so git writes the code first, and a reload in the middle of an update never finds the new manifest without it. Under a new name it would run at once, with no restart, since the shell has not read it yet.
- **The old code runs with the new texts** until the restart: Omarchy's `Translations` reads `texts/` again at once. So a text that the code of the last release asks for stays, with its placeholders, until a release no longer asks for it, and a new text gets a new key ([#212](https://github.com/imurashka/omarchy-nordvpn/issues/212)). `tools/check.mjs` compares with `main` and names the key; CI runs it on every PR.

## Safety

- **Commands** run as an argument list, never through a shell with a value in it. Each `nordvpn` command has a time limit and a limit of 200 KB for what it prints (`Output.qml`), or of 20,000 characters for a login (`Login.step`), as a client that prints without end would fill the memory of the whole shell.
- **What comes from outside** is checked field by field and dropped when it is not as expected; every text is shown as it is, never as markup (`app/views/PlainText.qml`).
- **The network** is HTTPS only, with a time limit and a size limit and no redirect, so the plugin talks to the two hosts of the README and to no other.
- **The cache** is read up to a limit, and written through new files that are moved into place (`Cached.part`), so nothing is written through a link with one of its names, nor into a folder that is a link.
- **The account's** email, plan and details are kept in memory only.
- **The page that `nordvpn login` prints** goes to the browser only when it is https on `nordvpn.com` or `nordaccount.com` (or a subdomain), printable ASCII, at most 1000 characters (`Login.page`).

**The panel puts a pasted access token in no command line, environment, file or log, not for a moment** ([#230](https://github.com/imurashka/omarchy-nordvpn/issues/230)): every user of the computer can read the arguments of a process, and the token logs in with no password and no MFA. NordVPN's own way for it is a hidden prompt, which `nordvpn login --token` shows only in a terminal ([nordvpn-cli.md](nordvpn-cli.md#login---token-token)). So the panel runs that command under util-linux's `script` (`Login.TOKEN_COMMAND`), which gives it a terminal with the echo off and keeps no record, and writes the token to its stdin once, when the prompt is the last thing the client has printed (`Login.step`). `SIGN-55` to `SIGN-57` look at every process while a login works, fails and hangs.

The token is checked before anything runs (`Login.accessToken`): 32 to 256 letters and digits, so no line break and no Ctrl key reaches the terminal. The field is masked, has no copy, and is emptied at submit, when the panel closes, and when the login view hides. `Login.qml` keeps the token until the login ends, 30 s at most, and an answer that contains it is replaced by the exit code. A token you copied stays in the clipboard and in Omarchy's clipboard history, which the panel cannot help.

## When NordVPN cannot work

Every `nordvpn` command first pings the daemon and, when that fails, prints why and exits with 1 ([the texts](nordvpn-cli.md#when-the-daemon-does-not-answer)). `Cli.statusProblem` and `Answer.next` make a state of a failed `nordvpn status`:

| State | What the CLI prints | The panel under the map |
|---|---|---|
| not installed | nothing: `command -v nordvpn` fails; checked again on every poll | Set up NordVPN, and no map |
| connecting to the service | nothing yet: no answer since the shell started | nothing |
| does not answer | nothing for 5 s (a frozen daemon), `We couldn't reach System Daemon.`, or any other failure or word | one line and nothing to press |
| daemon down | `The NordVPN background service isn't running` | Set up NordVPN |
| no access | `Permission denied`: not in the `nordvpn` group, or not logged in again since | Set up NordVPN |

- **In none of them does the panel say how the VPN is.** The way in, the last place, the settings and the account stay in memory until the next answer. A right click on the icon and `toggleVpn` only ask again, since nobody knows whether to connect or to disconnect.
- **A daemon that stops or restarts says `Permission denied` too**, for 0.7 s at most, to a user who has access. So "no access" shows only when the client says it for 0.9 s or longer.
- **While NordVPN does not answer, the line says what is wrong in plain words** ([Nielsen Norman Group, 10 Usability Heuristics](https://www.nngroup.com/articles/ten-usability-heuristics/), no. 9) and to restart the computer. The app also shows the commands for the user group, which do not help a frozen service. Set up NordVPN is not offered: the service does run, and the installer would change nothing.
- **Set up NordVPN** runs `omarchy-install-service-nordvpn` in a floating terminal, as Omarchy's menu does; each of its steps is a no-op when done. The plugin itself never asks for root: the Marketplace security baseline would flag that as the `privilege` and `service-management` capabilities, so the words for those tools stay out of the plugin's code and the README.
- **There is no "update required" state.** The client says that it is outdated only on a terminal, and goes on with the command. The panel meets that only at the login with a token and leaves the line out (`Login.TERMINAL_ASIDES`). The update comes with the system update.

## Files

`omarchy plugin add` clones the whole repo; the shell loads only the manifest's two entry points, `app/Service.qml` and `app/Panel.qml`, and what they import. Everything outside `app/` and `texts/` is for development and never runs on a user's machine. `manifest.json`, `README.md` and `LICENSE` stay at the root, where Omarchy and the Marketplace look for them. `texts/` is at the root too, so translators find it without opening the plugin's code. The `omarchy-make-plugin` skill calls it `i18n/` and puts it beside the QML, but no Omarchy rule fixes its name or place. A running shell loses the strings when that folder is moved or renamed under it, until `omarchy-restart-shell`.

The head of each file says what it holds. The map:

| Where | What |
|---|---|
| `app/Panel.qml`, `PointerGate.qml` | The bar icon, the order of the blocks (a tree over `KeyboardPanel`), the keys, the questions, the IPC calls, what is saved in `shell.json`. It applies what `Cursor.js` and `Press.js` return, scrolls and focuses. The gate tells a pointer that rests from one that moves, and a second click, a second `Enter` and a held key from a press |
| `app/Service.qml`, `Read.qml`, `Output.qml`, `Cached.qml`, `Login.qml` | The processes and the polling. A command that only reads is a `Read`; a list of NordVPN's API that is kept in the cache is a `Cached`; every command the user asks for goes through `Queue.js`; the login is a process of its own, a `Login` |
| `app/views/` | One QML file for each block of the panel |
| `app/logic/` | What can be tested without QML: what `nordvpn` prints and takes (`Cli`), its login (`Login`), whether it answers (`Answer`), the queue of commands (`Queue`), the end of a pause (`Pause`), the error and the notes that a command leaves (`Notices`), countries (`Catalog`, `countries.jq`), targets (`Target`), servers and groups (`Servers`, `servers.jq`), the rows of the lists and the search (`Rows`, `KeyLayouts`, `layout_keys.py`), the pages and the rows of Settings (`Settings`), what a press on them does or asks (`Press`), the keyboard cursor (`Cursor`), every word and glyph (`Labels`), the line of key hints (`Hints`), the map (`Geo`, `WorldMask`), the plugin's update (`Release`), the cup (`Coffee`) |
| `texts/` | The panel's strings, one file for each of Omarchy's 50 languages: [texts.md](texts.md) |
| `tests/` | [tests/README.md](../tests/README.md) |
| `tools/check.mjs` | Checks the manifest, the version, `texts/` and the links of the docs |
| `tools/look-panel.sh`, `tools/sandbox/`, `tools/fake-nordvpn.sh` | The panel drawn offscreen, and the sandbox and the fake `nordvpn` that the integration cases use too |
| `tools/make-world-mask.mjs` | Makes `WorldMask.js` |
| `.github/ci/` | CI's scripts, here because the Marketplace's security scan skips `.github/` (an installer elsewhere makes every listing need a review): [tests/README.md](../tests/README.md#ci-and-the-badges), [docs/agents/git.md](agents/git.md) |

How the code is put together:

- **Logic lives in plain JS libraries** (`.pragma library`) with no QML in them, so `node --test` runs them; the QML files lay out, bind, run processes and draw. A module imports another with `.import "Catalog.js" as Catalog`, the way Omarchy's notifications plugin does. Text goes through a translator the panel passes in (`tr`, described at the top of `Labels.js`).
- **A command is in the queue from the press until the panel can see its result** (`Queue.js`). A press that is not a whole command yet, a pair or a change of the user's own list, names what it needs; `Service.qml` reads that, and only a whole command starts. When it has ended it stays until the next `nordvpn status` (a connect) or `nordvpn settings` (a setting) shows what it did, so nobody presses a control that still has the old value.
- **A block gets the `Panel` as `required property var panel`** and reads everything through it (`panel.vpn`, `panel.strings`, `panel.metrics`, `panel.rows`); it never reaches outside by an unqualified name. What only draws (`WorldMap`, `CoffeeCup`, `FitText`, `Pulse`) gets its values one by one.
- **A file name must not match a type in `QtQuick.Controls` or `qs.Ui`**: an imported type wins over a file in the folder, so `TabBar.qml` would be ignored.
- **`KeyLayouts.js` and `layout_keys.py` are copied from Omarchy's menu** ([omacom/omarchy#21289](https://github.com/omacom/omarchy/pull/21289)): when Omarchy ships them as a shared helper, the plugin moves to it.

When the plugin gets a NordVPN feature, change its status in [nordvpn-features.md](nordvpn-features.md) in the same PR. CI draws the features of the README from it, as a picture, because GitHub strips the styles that a table would need to look like the panel.
