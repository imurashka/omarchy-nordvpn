# NordVPN for the Omarchy bar

A bar widget and keyboard-driven panel for the official NordVPN client on Omarchy. The client (`nordvpnd`, driven through the `nordvpn` CLI) does the work: it picks the least loaded server in a country, reconnects, and enforces Kill Switch. The plugin shows its state and gives it commands.

This is an unofficial plugin. It is not made, endorsed or supported by Nord Security; NordVPN is their trademark.

## Install

1. Install the NordVPN client the Omarchy way. This installs `nordvpn-bin`, starts `nordvpnd` and adds you to the `nordvpn` group; reboot (or log out and back in) when it asks, so the group applies:

   ```sh
   omarchy install service nordvpn
   ```

2. Add the plugin and put it on the bar. `omarchy plugin add` shows the URL, asks before it enables anything, and offers a bar section (`centerEnd`, right of the clock, by default; a VPN's state is worth keeping in sight). `omarchy bar move imurashka.nordvpn --section right` moves it later:

   ```sh
   omarchy plugin add https://github.com/imurashka/omarchy-nordvpn.git --enable
   ```

3. Sign in: `nordvpn login` in a terminal, or the Sign in tile in the panel.

4. Optional: turn off Nord's own tray icon, which the bar icon replaces, under Settings > Tray icon in the panel, or with `nordvpn set tray off`.

Update with `omarchy plugin update imurashka.nordvpn`; remove with `omarchy plugin remove imurashka.nordvpn`.

## What it shows

- **Bar icon:** a shield for connected, off, connecting, paused, or Kill Switch blocking the internet (in the urgent color). Left click opens the panel, right click turns the VPN on or off, middle click refreshes.
- **Hero:** state, protocol, and the on/off switch. The switch connects to the last place used, or the fastest server.
- **World map:** land as dots, home as a white dot, the server as an accent dot that pulses, and an arc between them that a packet runs along. While connecting, the arc grows toward the server. Favorites show as rings. Home comes from the system time zone (`Europe/Warsaw`, or the old `Poland`), matched against Nord's city list; without a match the map shows the server alone.
- **Place:** the flag, the city, the country, the server number and its IP; pause for 5, 15 or 30 minutes or an hour, or resume.
- **Numbers:** uptime, traffic down and up, and the server's load with a meter. While off: Kill Switch, auto-connect, Threat Protection and LAN discovery.
- **Favorites:** tiles of flags; a click connects, a right click unpins.
- **Locations:** the search field takes the keyboard when the panel opens. Without a query: the fastest server, up to three recent places (a cross on hover drops one from Recent), then every country with its server and city counts, a country's cities a click away. With one: countries (by name or ISO code) and cities, exact matches first, then the start of a name, then the start of a word, then anywhere; accents do not matter.
- **Specialty:** the server groups `nordvpn groups` lists (Double VPN, Onion over VPN, P2P, Obfuscated; which ones depends on the protocol), a card each with what the group is for. A click connects through the group, or disconnects when it is the connection. They are cards, not switches: one connection is up at a time.
- **Settings:** Kill Switch, auto-connect (to the last place used), LAN discovery, Threat Protection, post-quantum encryption, Nord's notifications and tray icon, the protocol, the subscription and sign-out.

Signed out, the panel offers one tile that runs `nordvpn login` in a floating terminal and checks the account every 3 seconds for 2 minutes.

## Keys

| Where | Keys |
|---|---|
| Search field | type to filter, `↑` `↓` move, `Enter` connect, `Ctrl+S` star, `Shift+Delete` drop a recent place, `Esc` clear, then leave the field |
| Elsewhere | `j` `k` or arrows move, `h` `l` close and open a country's cities, `Enter` activate, `f` star, `x` or `Delete` drop a recent place, `/` search, `1` `2` `3` tabs, `c` connect, `d` disconnect, `r` refresh, `Esc` close, `Tab` the next panel on the bar |

## IPC

```sh
omarchy-shell imurashka.nordvpn toggle
omarchy-shell imurashka.nordvpn connect c:DE        # "" for the last place used
omarchy-shell imurashka.nordvpn connect t:US:New\ York
omarchy-shell imurashka.nordvpn connect g:Double_VPN
omarchy-shell imurashka.nordvpn disconnect
omarchy-shell imurashka.nordvpn toggleVpn
omarchy-shell imurashka.nordvpn openView settings   # locations, specialty, settings
omarchy-shell imurashka.nordvpn status              # disconnected, connecting, connected, paused
```

A place is a key: `r` the fastest server, `c:<ISO code>` a country, `t:<ISO code>:<city>` a city, `g:<group>` a server group.

## Where the data comes from

| Data | Source | When |
|---|---|---|
| State, server, IP, traffic, uptime | `nordvpn status` | every second while the panel is open, every 1.5 s while connecting, every `refreshIntervalSec` (10 s) otherwise |
| Settings, groups, sign-in | `nordvpn settings`, `nordvpn groups`, `nordvpn account` | when the panel opens, and after a change |
| Countries, cities, coordinates, server counts | `https://api.nordvpn.com/v1/servers/countries`, cached in `~/.cache/imurashka.nordvpn/countries.json` | once a day, when the panel opens; the cache shows at once. Without it the list falls back to `nordvpn countries`: names only |
| Server load | `https://api.nordvpn.com/v1/servers?filters[servers.name]=<server>` | when the server changes, and every minute while the panel is open. The API ignores a `hostname` filter and answers with some other server, so the query goes by the name `nordvpn status` prints (`Germany #1671`), and only an answer about that server counts |
| Home | `readlink /etc/localtime` | once |

The CLI names a country with underscores and drops apostrophes (`Lao_Peoples_Democratic_Republic`), and lowercases what it is given, so the API's names work as connect arguments after `tagName()`.

Favorites, recent places and the last place used are saved in the widget's entry in `~/.config/omarchy/shell.json` (`favorites`, `recent`, `lastTarget`).

## Safety

Every command runs as an argument list, never through a shell with a value in it. The catalog is checked field by field (names up to 80 characters without `<`, `>` or control characters, two-letter upper-case codes, coordinates in range) and anything else is dropped; every text is `PlainText`. `curl` runs HTTPS only, with a time limit and a size limit. The email `nordvpn account` prints never reaches the panel.

## Files

| File | What it holds |
|---|---|
| `Panel.qml` | The bar icon, the panel, the keyboard cursor |
| `Service.qml` | The processes, polling and watchdogs |
| `WorldMap.qml` | The map: a dot layer repainted on change, an overlay repainted per frame while the panel is open |
| `Model.js` | Parsing, validation, search, the list's rows; no QML |
| `WorldMask.js` | Land on a 1.5° grid, generated by `tools/make-world-mask.mjs` from the coastlines of Omarchy's Elsewhen globe |
| `i18n/` | English and Russian strings |
| `tests/model.test.mjs` | Tests for `Model.js`: `node --test tests/` |
| `tools/check.mjs` | Checks `manifest.json`, and that `i18n/en.json` and `i18n/ru.json` hold the same keys: `node tools/check.mjs` |

The output formats `Model.js` parses are those of nordvpn-linux 6.1.1 (`cli/cli_status.go`, `cli/cli_settings.go`, `cli/cli_account.go`).

## License

MIT, in [LICENSE](LICENSE).
