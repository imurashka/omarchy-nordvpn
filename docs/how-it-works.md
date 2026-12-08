# How it works

This guide covers where the panel gets its data, how it handles that data, and where to find the code. See the [panel guide](features.md) for what users can see and do.

## Where the data comes from

| Data | Source | When |
|---|---|---|
| State, server, IP, traffic, uptime | `nordvpn status` | every second while the panel is open, every 1.5 s while connecting, every `refreshIntervalSec` (10 s) otherwise |
| Settings (with the analytics consent), groups, sign-in | `nordvpn settings`, `nordvpn groups`, `nordvpn account` | when the panel opens, and after a change |
| Countries, cities, coordinates, server counts | `https://api.nordvpn.com/v1/servers/countries`, cached in `~/.cache/imurashka.nordvpn/countries.json` | once a day, when the panel opens; the cache shows at once. Without it the list falls back to `nordvpn countries`: names only |
| Server load | `https://api.nordvpn.com/v1/servers?filters[servers.name]=<server>` | only while the panel is open: when it opens, when the server changes, and every minute. The API ignores a `hostname` filter and answers with some other server, so the query goes by the name `nordvpn status` prints (`Germany #1671`), and only an answer about that server counts |
| A newer version of the plugin | `https://api.github.com/repos/imurashka/omarchy-nordvpn/releases/latest`, against `version` in `manifest.json` (`Release.js`) | every six hours and when the network comes back, as Omarchy's own update icon does; a failed check keeps the last answer. A newer release shows a dot on the shield, an Update button and a "What's new" link in the head, and one Omarchy notification per version (the version told is kept in `~/.cache/imurashka.nordvpn/notified-version`). Update runs `omarchy-plugin-update imurashka.nordvpn` in a floating terminal |
| Home | `readlink /etc/localtime` | once |
| Keyboard layouts | `plugin/logic/layout_keys.py`: `python3` over libxkbcommon, the layouts from `hyprctl getoption input:kb_layout` | the first time a search finds nothing while the panel is open; kept until it closes |

The CLI names a country with underscores and drops apostrophes (`Lao_Peoples_Democratic_Republic`), and lowercases what it is given, so the API's names work as connect arguments after `tagName()`.

Favorites, recent places, the last place used and the pause length picked last are saved in the widget's entry in `~/.config/omarchy/shell.json` (`favorites`, `recent`, `lastTarget`, `pauseLast`, and `autoConnectTarget`, the place auto-connect was turned on with, since the client never prints it).

## Safety

Every command runs as an argument list, never through a shell with a value in it. The catalog is checked field by field (names up to 80 characters without `<`, `>` or control characters, two-letter upper-case codes, coordinates in range) and anything else is dropped; every text is `PlainText`. `curl` runs HTTPS only, with a time limit and a size limit. The email `nordvpn account` prints never reaches the panel.

## The panel's layout

Picked by the maintainer in [#46](https://github.com/imurashka/omarchy-nordvpn/issues/46) from renders made with `tools/look-panel.sh`, and after a first use in the bar (PRs 49-51):

- **One layout in every state.** The head, button caption, stats and key hints each have their own line heights. The numbers show `—` while there is no connection. Setup and sign-in use a shorter panel.
- **The head** says "NordVPN" with the protocol beside it, small and grey, and under it where you are with a small flag and the server number. It has no "Protected": a place there says it.
- **No power switch.** The buttons under the map are what you press most: Quick connect; Cancel; Reconnect, Pause and Disconnect; Resume now and Disconnect. The cursor starts on the first button when the panel opens. When the VPN state changes the buttons, the button cursor goes back to the first one. Enter presses the button under the cursor. The keyboard stays in the search field, so typing searches at once. The main one of the state (Quick connect, Resume now) is in the kit's selected fill. NordVPN's own Windows app has Pause and Disconnect side by side too.
- **Pause** turns its row into one frame of lengths, 5m, 15m, 30m, 1h. The cursor starts on the last length picked (5m at first) and returns to Pause when the lengths close in the connected state. Turned down: one button as wide as the four chips, a button as wide as its text, a text link, chips with a label, a ✕ beside the lengths, a list that drops over the numbers, a split button, and one press with the length in Settings.
- **The numbers** sit on a card of their own, a rule between the columns.
- **One search above the tabs** finds places and specialty servers; settings are not searched (there are ten, all on one tab).
- **Favorites is a tab**, the first, and the panel opens on it when there is a favorite or a recent place. It is a list like Locations: favorites, then the recent places under a header. Two rows of tiles above the tabs, with or without headings, and one card for both were turned down: they read as one more grid of buttons.
- **The tabs** are flat, the one on show underlined in the accent.
- **The map stays.** Taking it out was weighed: it adds little but its look, and the maintainer keeps it for that. Each city label sits to the right of its marker, with room for the ring around the dot. It goes to the left if it would pass the right edge. The map keeps its direction in right-to-left languages.
- **An error shows in the head** in the urgent color until the next action or until the panel closes. A long error can wrap to three lines. A successful setting change shows on its switch.
- **The head's line** shows Double VPN as two flags, entry then exit (`🇬🇧 › 🇳🇱 Amsterdam, Netherlands · #10`); the server number is isolated left to right, so right-to-left languages show `#282`.
- **Reconnect** uses the way in if the panel made the connection. For a connection made outside the panel, including auto-connect at boot, it keeps a saved target that matches the status or uses the place `nordvpn status` names (`Catalog.wayInTarget`, `Catalog.reconnectTarget`).
- **Resume now** uses the same rule with the last connected status. The map keeps that place with a dashed arc while paused (`Panel.resumeTarget`, `Service.lastConnected`).
- **The caption over the buttons** (your IP, or what is going on) stays until the maintainer has used the panel for a while.
- **Favorites rows** open a country's cities as in Locations; `Delete` or `x` takes a favorite or recent place out. A city under an open country stays. The cursor stays at the same index, skips the Recent header, or goes to the previous row if it was at the end. The tiles' right click went with the tiles.
- **The current place** keeps its selected fill under the cursor. The cursor uses the same theme fill and outline as on other rows.
- **The search field's arrows**: `→` opens a country's cities only with the caret at the end of the query, and `←` closes them only on an open country or its cities; otherwise both move the caret, so a typo can be fixed.
- **Enter acts on what the cursor shows**, and on nothing when no cursor shows (after `Esc` clears a query). With a query typed, the first result has the cursor.
- **Sign out asks with `Cancel` selected**, unlike the shell's other confirm dialogs: `Enter` on Account, then `Enter` again, must never sign out and drop the VPN.
- **`Fastest server` is a place like any other**: a way in where NordVPN picks the country. Connected through it (Quick connect, the row, or Reconnect after them), the head reads `Fastest server › 🇵🇱 Warsaw, Poland · #318`, the tooltip `NordVPN: Fastest server › Warsaw, Poland`, its row is current and a click on it disconnects; Poland's row is not current, so a click there pins the connection to Poland. A group the client names no `Group` line for reads the same way (`Onion Over VPN › …`); Double VPN keeps its two flags. The panel remembers the way in of its own connect while the server stays the one that connect landed on; once the server changes without the panel (a connect from a terminal), it shows the place `nordvpn status` names. Reconnect through it asks NordVPN again, so it may land in another country.
- **The Favorites tab starts with `Fastest server`**, as Locations does, so it is one key away on the tab the panel opens on, and the tab is never empty.
- **The tab area** has six 40 px rows and five 4 px gaps, for 260 logical px. The gap between blocks is 6 logical px.
- **The list scrollbar** has a 5 px gutter at the right, with a 3 px thumb and 2 px of space. The cursor boxes sit 2 px in from each edge of the list area before the gutter. The thumb uses the theme's foreground and stays visible whenever the list overflows. Drag the thumb or click the track to scroll. The 12 px mouse area extends into the row padding and leaves the row controls clear. The mouse wheel also scrolls the list. Every tab and search reserves the gutter even when its rows fit. The tabs and search field line up with the cursor boxes. The gutter stays on the right in right-to-left languages.
- **The page scrollbar** sits on the left when the page needs to scroll, so the list scrollbar has the right edge to itself. It is hidden when the page fits.
- **Inside each list row**, the first glyph or flag and the outer edge of the last slot or control sit 14 px from their cursor edges. Headers have 14 px of space on both sides of their text area. These are logical pixels at the default spacing. Right-to-left languages mirror the row contents.
- **Panel height** is 715 logical px with English font metrics, or 894 px at 1.25 scale.
- **Taller fonts** give Bengali, Hindi and Uzbek 717 px, Hebrew 719 px, Chinese (both), Japanese and Korean 722 px, Thai 726 px, Arabic and Urdu 750 px, and Persian 755 px.
- The panel may grow by at most about one button's height over 718 px. On a small screen (MacBook size), that is all the room below it. More room comes from re-layout.
- **The star and chevron** have fixed columns on Favorites, Locations, Specialty and in search results. The chevron slot sits at the trailing inset and stays empty on rows with no cities. The star sits just before it. A city under an open country keeps its text indented.
- **List headers** take one row slot with their text at the bottom. The first Specialty group lines up with Fastest server on Favorites and Locations. The panel head names the protocol.
- **Settings** starts with six whole rows. Each row uses the same height, row gap, text inset and cursor fill as Locations. Settings has a 20 px glyph column with an 8 px gap before its text, and place rows have a 24 px flag column with a 4 px gap. Switch rows leave 8 px between the text area and the switch. Protocol and Account each use one slot when the text and controls fit side by side, or two slots when the controls need their own line.
- **One line** for list headers, row titles and descriptions, tab labels, button labels, stat labels and key hints. Shorten translations to fit at the normal font size. The head can shorten a long server or place name with an ellipsis.
- **Key hints** use arrows and the same key names on each tab, with dots between the hints. Each key and its label are isolated as a pair so they stay together in right-to-left languages. Each tab shows keys that work there. The chevron shows that a country can open.

## Files

`omarchy plugin add` clones the whole repo; the shell loads only the manifest's entry point, `plugin/Panel.qml`, and what it imports. Everything outside `plugin/` and `texts/` is for development and never runs on a user's machine. `manifest.json`, `README.md` and `LICENSE` stay at the root, where Omarchy and the Marketplace look for them. The panel's strings sit at the root too, in `texts/` (what Omarchy's plugins call `i18n/`), so translators find them without opening the plugin's code; `Panel.qml` reads them as `Qt.resolvedUrl("../texts")`. A running shell loses the strings when this folder is moved or renamed under it, and shows the keys until `omarchy-restart-shell`. No Omarchy rule fixes the folder's name or place: its tools do not check them, and plugins.omarchy.org does not mention it; only the `omarchy-make-plugin` skill and the built-in plugins keep an `i18n/` beside the QML.

Logic lives in plain JS libraries (`.pragma library`) with no QML in them, so `node --test` runs them; the QML files lay out, bind, run processes and draw. A JS module that needs another imports it with `.import "Catalog.js" as Catalog`, the way Omarchy's notifications plugin does. Text goes through a translator the panel passes in (`tr` in `Panel.qml`, described at the top of `Labels.js`), so the modules never call `strings.t` themselves. `plugin/` holds the entry point `Panel.qml` and the process adapter `Service.qml` at its top, the QML blocks in `views/` (`Panel.qml` imports the folder with `import "views"`), the JS modules in `logic/`, and the cups in `animations/`. An import path is relative to the file that has it: a view imports `"../logic/Geo.js"`, `Coffee.js` imports `"../animations/Cup01.js"`.

Each block of the panel is a QML file of its own. It gets the `Panel` as `required property var panel` and reads everything through it (`panel.vpn`, `panel.strings`, `panel.metrics`, `panel.rows`); it never reaches outside by an unqualified name. A file name must not match a type in `QtQuick.Controls` or `qs.Ui`: an imported type wins over a file in the folder, so `TabBar.qml` would be ignored.

The plugin gives Omarchy's `KeyboardPanel` the bar and its NordVPN button. On a left or right bar, Omarchy uses them to open the panel beside the bar. The `BAR-29` case checks this in the real bar. [Test guide](../tests/README.md)

| File | What it holds |
|---|---|
| `plugin/Panel.qml` | The bar icon, the page's order, the keys, and the wiring: it applies what `Cursor.js` returns, scrolls and focuses |
| `plugin/views/HeroBar.qml` | The head: the state's glyph, "NordVPN" and the protocol; where you are (`Labels.heroLine`), the state, or the last error. It has no power switch: `MainAction` connects, pauses and disconnects |
| `plugin/views/MapCard.qml`, `MainAction.qml` | The map, and under it the buttons of the state (`Labels.mainActions`) with a caption: Quick connect; Cancel; Pause and Disconnect; Resume now and Disconnect. Pause turns the row into one frame of lengths, the one picked last lit |
| `plugin/views/StatsCard.qml`, `StatGrid.qml` | The numbers on a card of their own, a rule between the columns |
| `plugin/views/Pulse.qml` | The connecting pulse every glyph of the connection uses |
| `plugin/views/Tabs.qml` | Favorites, Locations, Specialty, Settings, sharing the row: flat, the one on show underlined in the accent |
| `plugin/views/SearchBox.qml` | One search over every tab, above the tabs; a query hides the tabs (`Rows.searchRows`) |
| `plugin/views/LocationsView.qml`, `LocationRow.qml` | The Favorites and Locations lists and search results. LocationRow also draws the Specialty rows |
| `plugin/views/ListRowGlyph.qml` | The leading glyph or flag, aligned to the row inset in both directions |
| `plugin/views/SpecialtyView.qml`, `SettingsView.qml`, `SettingRow.qml` | The list of server groups and the Settings rows |
| `plugin/views/Card.qml` | The setup and sign-in cards |
| `plugin/views/ScrollBox.qml`, `ScrollList.qml`, `ListScrollBar.qml` | A box and a list that scroll, with their clip off the content's edge, and the interactive Qt Quick Controls scrollbar shared by the tabs and search |
| `plugin/Service.qml` | The processes, polling and watchdogs. Cancel, and a new connect while one runs, send SIGINT to the running `nordvpn connect`: in 6.1.1 `nordvpn disconnect` does not cancel a connect, it waits for it and then drops the tunnel |
| `plugin/views/WorldMap.qml` | The map: a dot layer repainted on change, an overlay repainted per frame while the panel is open |
| `plugin/logic/Cli.js` | What `nordvpn` prints, parsed; the arguments of every change, checked; the poll interval; what a finished action means |
| `plugin/logic/Catalog.js` | The server catalog, validated and named in the UI language; targets, their keys and connect arguments; search (English or local name, ISO code, the `UK` alias); server load |
| `plugin/logic/KeyLayouts.js`, `layout_keys.py` (run by `Service.qml`) | A query typed on the wrong keyboard layout, retyped on the others; the search tries that only when the query as typed finds nothing. Copied from Omarchy's menu ([omacom/omarchy#21289](https://github.com/omacom/omarchy/pull/21289)): when Omarchy ships it as a shared helper, the plugin moves to it |
| `plugin/logic/Rows.js` | The rows of the Favorites, Locations and Specialty tabs and of a search. It also tracks favorites and recent places |
| `plugin/logic/Cursor.js` | The keyboard cursor: which areas the page has (the buttons under the map, the tabs, the content), what each key does to the cursor, what Enter, F and Delete act on |
| `plugin/logic/Labels.js` | What the bar icon and the panel say: the state, the line under the title (where you are, the state, or the last error), the buttons under the map and their caption, the numbers, the option lists, a country's name in the UI language |
| `plugin/logic/Geo.js` | The map's places, home from the time zone, the arc |
| `plugin/logic/Release.js` | The latest GitHub release, read and checked, and whether it is newer than the plugin |
| `plugin/logic/Coffee.js`, `plugin/animations/`, `plugin/views/CoffeeCup.qml` | The dot cup over Support at the right of the head (no frame): one file of frames per cup in `animations/` (14×14 dots), `Coffee.pick` takes the cup of the current minute and its frame from the clock, `CoffeeCup` draws it in round dots like the map, only while the panel is open |
| `plugin/logic/WorldMask.js` | Land on a 1.5° grid, generated by `tools/make-world-mask.mjs` from the coastlines of Omarchy's Elsewhen globe |
| `texts/` | The panel's strings, one file for each of Omarchy's 50 languages. `en` is the source and `ru` was written by hand; the others are machine translations, made with Omarchy's own strings for the language (`$OMARCHY_PATH/default/i18n/<code>/shell.json`) as the guide to tone and terms. A new or changed English string goes into every file in the same change. Brand names, NordVPN feature names (Kill Switch, Threat Protection), units and keys stay in English. `country.<CODE>` names a country in the language's usual short form; a country without one shows the English name from the catalog. Cities stay in English |
| `tests/unit/*.test.mjs` | One test file per JS module, and `cases.test.mjs`, the regression cases that need no panel: `node --test tests/` |
| `tests/unit/load.mjs` | Loads a module in node as QML does, `.import` lines included |
| `tests/unit/fixtures.mjs` | CLI output, a catalog, a translator and a Service the tests share |
| `tools/check.mjs` | Checks `manifest.json` and `texts/`: every Omarchy language has a file, and every file is an Omarchy language, holds exactly the keys of `en.json`, gives each plural entry the CLDR categories of its language, and keeps the English placeholders (`%1`, `%2`): `node tools/check.mjs`. The categories are copied from Omarchy's `Plural.js`, which CI does not have; where Omarchy is installed, the copy is compared to it |
| `tools/look-panel.sh`, `tools/look-panel/` | Draws the panel into a PNG in a quickshell of its own that renders offscreen, and prints the plugin's QML errors: `tools/look-panel.sh --state paused --out panel.png`. The states are those of `tools/fake-nordvpn.sh`; `--set view=settings` opens a tab, `--settings` gives the favorites and recent places, `--language ar` renders in one Omarchy language through `OMARCHY_LANGUAGE_FILE`, without touching the language the user picked. Only `KeyboardPanel` is swapped, for a stub that draws the same card in a plain item, since an offscreen render has no layer shell |
| `tools/fake-nordvpn.sh` | The `nordvpn` the sandbox puts on the PATH: what nordvpn-linux 6.1.1 prints ([nordvpn-cli.md](nordvpn-cli.md) has the real texts and where the fake differs), with its state kept between calls in a folder (`FAKE_NORDVPN_DIR`), so connect, cancel (SIGINT), pause, disconnect, `set`, sign-in, sign-out and the analytics consent question work as the client does them; `init <state>` starts one (connected, double, off, connecting, paused, signed-out, consent, daemon-down, no-access, blocked), `browser-continue` plays the browser after a `login` or `register`, and every call is logged. `tests/unit/fake.test.mjs` checks it against the real texts |
| `tools/look-panel/sandbox.sh` | The sandbox both tools run in: the shell's modules with the `KeyboardPanel` stub, the fake as `nordvpn`, stand-ins for the floating terminal, `curl` (also the GitHub release), `hyprctl`, Omarchy's notifications and `xdg-open`, the server catalog `tools/look-panel/countries.json` (a saved API answer, so every machine shows the same places), and a PATH with no real `nordvpn` on it |
| `tests/integration/` | The regression cases of the whole panel, one file per area ([tests/README.md](../tests/README.md)); `run.sh` runs the scripted ones, each with the panel built afresh and the fake in its state, QtTest pressing keys and clicking, and `run.sh --bar` lists those done by hand in the real bar; `cases.mjs` reads the case files in node |
| `.github/ci/` | CI's scripts, kept under `.github/` because the Marketplace's security scan skips that folder (an installer elsewhere makes every listing need a review). `release.sh` tags and releases a raised version ([docs/agents/git.md](agents/git.md#releases)). `arch-setup.sh` prepares the `archlinux` container for the integration workflow. `badges.mjs` writes the badges and uses `stats-card.mjs` to draw the numbers card and `features-card.mjs` to draw the features picture from `docs/nordvpn-features.md`. `pictures.sh` makes the README images: the hero with the card under it, and the features ([tests/README.md](../tests/README.md#ci-and-the-badges)) |
| `tools/make-preview.sh`, `tools/panel-strip.sh` | `make-preview.sh` draws the Marketplace image at `preview.png`. Both the preview and the README use `panel-strip.sh` to place the panels on a dark backdrop |

The output formats `Cli.js` parses are those of nordvpn-linux 6.1.1 (`cli/cli_status.go`, `cli/cli_settings.go`, `cli/cli_account.go`).

When the plugin adds support for a NordVPN feature, change its status in [docs/nordvpn-features.md](nordvpn-features.md) in the same PR. That file is the one list: CI draws the README's features picture from it and counts it for the numbers card. The README shows features as a picture because GitHub strips the styles a table would need to look like the panel.

## When NordVPN cannot work

Every `nordvpn` command first pings the daemon and, when that fails, prints why in red and exits with 1 (`cli/cli.go`, the texts in `cli/messages.go` and `internal/errors.go`; the full texts are in [nordvpn-cli.md](nordvpn-cli.md)). The panel reads the failed `nordvpn status` (stdout and stderr) and `Cli.statusProblem` maps it to a state:

| State | What the CLI prints |
|---|---|
| not installed | nothing: `command -v nordvpn` fails; checked again on every poll |
| daemon down | `We couldn't reach System Daemon.`, or `Couldn't find /run/nordvpn/nordvpnd.sock` and `The NordVPN background service isn't running` |
| no access | `Permission denied. Please grant necessary permissions ...` (not in the `nordvpn` group, or not logged in again since) |

Each has its own text and bar icon, and the panel shows one Set up NordVPN card instead of the rest. The card runs `omarchy-launch-floating-terminal-with-presentation omarchy-install-service-nordvpn`, as Omarchy's menu Install > Service > NordVPN does: it installs `nordvpn-bin`, enables `nordvpnd` and adds the user to the group, each step a no-op when done. The plugin itself never asks for root: the Marketplace security baseline would flag that as the `privilege` and `service-management` capabilities, so the words for those tools stay out of the plugin's code and the README.

There is no "update required" state. When the daemon says the client is outdated, the CLI prints that only on a terminal and goes on with the command, so the shell never sees it, and nothing stops working; the update comes with the system update.
