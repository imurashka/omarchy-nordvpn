# NordVPN for the Omarchy bar

[![version](https://img.shields.io/endpoint?url=https%3A%2F%2Fraw.githubusercontent.com%2Fimurashka%2Fomarchy-nordvpn%2Fbadges%2Fversion.json)](manifest.json)
[![unit](https://img.shields.io/endpoint?url=https%3A%2F%2Fraw.githubusercontent.com%2Fimurashka%2Fomarchy-nordvpn%2Fbadges%2Funit.json)](#tested)
[![integration](https://img.shields.io/endpoint?url=https%3A%2F%2Fraw.githubusercontent.com%2Fimurashka%2Fomarchy-nordvpn%2Fbadges%2Fintegration.json)](#tested)
[![coverage](https://img.shields.io/endpoint?url=https%3A%2F%2Fraw.githubusercontent.com%2Fimurashka%2Fomarchy-nordvpn%2Fbadges%2Fcoverage.json)](#tested)
[![license](https://img.shields.io/github/license/imurashka/omarchy-nordvpn)](LICENSE)

![The panel through Double VPN on the Specialty tab in German, connected to Warsaw in English, and the Locations tab in French](https://raw.githubusercontent.com/imurashka/omarchy-nordvpn/badges/hero.png)

<sub>Rendered offscreen by CI from the latest `main`, with a stand-in for `nordvpn`.</sub>

A bar widget and keyboard-driven panel for the official NordVPN client on Omarchy. The client (`nordvpnd`, driven through the `nordvpn` CLI) does the work: it picks the least loaded server in a country, reconnects, and enforces Kill Switch. The plugin shows its state and gives it commands.

This is an unofficial plugin. It is not made, endorsed or supported by Nord Security; NordVPN is their trademark.

## Tested

Every change to `main` builds the whole panel in a clean Arch Linux container and drives it like a person would, against a stand-in for `nordvpn` 6.1.1 that answers, connects, pauses and fails the way the real client does. The numbers are from the last run.

![Unit tests, integration tests and code coverage of the last run on main](https://raw.githubusercontent.com/imurashka/omarchy-nordvpn/badges/stats.png)

- **Unit tests** check the logic in node: what `nordvpn` prints, the server catalog, the lists, the keyboard cursor, the labels, the map. **Code coverage** is the share of its lines they run. They also run on every pull request.
- **Integration tests** open the real panel in Omarchy's own shell, offscreen, and press keys and click: every state of the client, every button, key, tab, setting, bar click and IPC call, in left-to-right and right-to-left languages.

How it works: [tests/README.md](tests/README.md).

## Install

1. Install the NordVPN client the Omarchy way. This installs `nordvpn-bin`, starts `nordvpnd` and adds you to the `nordvpn` group; reboot (or log out and back in) when it asks, so the group applies:

   ```sh
   omarchy install service nordvpn
   ```

2. Add the plugin and put it on the bar. `omarchy plugin add` shows the URL, asks before it enables anything, and offers a bar section (`centerEnd`, right of the clock, by default; a VPN's state is worth keeping in sight). `omarchy bar move imurashka.nordvpn --section right` moves it later:

   ```sh
   omarchy plugin add https://github.com/imurashka/omarchy-nordvpn.git --enable
   ```

3. Sign in: `nordvpn login` in a terminal, or the Sign in card in the panel.

   When the client is missing, `nordvpnd` is not running, or your user may not use it, the panel says so and shows a Set up NordVPN card instead. It runs step 1 in a terminal, where you type your password; every step that is already done is skipped.

4. Optional: turn off Nord's own tray icon, which the bar icon replaces, under Settings > Tray icon in the panel, or with `nordvpn set tray off`.

Update with `omarchy plugin update imurashka.nordvpn`; remove with `omarchy plugin remove imurashka.nordvpn`.

## What it shows

- **Bar icon:** a shield for connected, off, connecting, paused, or Kill Switch blocking the internet (in the urgent color), and for the NordVPN service not running or not reachable by your user (in the urgent color too). Left click opens the panel, right click turns the VPN on or off, middle click refreshes. It works on a bar at any edge of the screen, left and right included.
- **Head:** the state's shield, "NordVPN" with the protocol beside it, and under them where you are: a small flag, the city, the country and the server number (Double VPN shows both flags), or the state.
- **World map:** land as dots, home as a white dot, the server as an accent dot that pulses, and an arc between them that a packet runs along. While connecting, the arc grows toward the server. Favorites show as rings. Home comes from the system time zone (`Europe/Warsaw`, or the old `Poland`), matched against Nord's city list; without a match the map shows the server alone.
- **Buttons under the map:** what you do most, for the state; the cursor starts on the first one, so `Enter` right after opening reconnects, connects or resumes. Off: Quick connect, to the server NordVPN picks. Connecting: Cancel. Connected: your IP, Reconnect, Pause and Disconnect; Pause shows 5m, 15m, 30m and 1h, with the length you picked last lit. Paused: Resume now and Disconnect.
- **Numbers:** uptime, traffic down and up, and the server's load with a meter, on a card of their own; `—` while there is no connection.
- **Search:** above the tabs, and it takes the keyboard when the panel opens on a list. A query hides the tabs and finds specialty servers (Double VPN, Onion Over VPN…) and places: countries (by name in your language or in English, or by ISO code, `UK` included) and cities, exact matches first, then the start of a name, then the start of a word, then anywhere; accents do not matter. A query typed on the wrong keyboard layout (`пук` on `us,ru`) finds what the same keys type on your other layouts.
- **Favorites:** the fastest server, your favorites, then the places you connected to last; a country opens its cities as in Locations. The panel opens here when there is one; `Delete` (or `x`) unstars a favorite or drops a recent place.
- **Locations:** the fastest server, then every country with its server and city counts, a country's cities a click away. Country names follow the shell's language; cities stay in English.
- **Specialty:** the server groups `nordvpn groups` lists (Double VPN, Onion Over VPN, Dedicated IP; Obfuscated on NordWhisper: which ones depends on the protocol), a card each with what the group is for. A click connects through the group, or disconnects when it is the connection. They are cards, not switches: one connection is up at a time.
- **Settings:** Kill Switch, auto-connect (to the last place used), LAN discovery, Threat Protection, post-quantum encryption, Nord's notifications and tray icon, the protocol, the subscription and sign-out (it asks first, with Cancel selected).

Signed out, the panel offers one card that runs `nordvpn login` in a floating terminal and checks the account every 3 seconds for 2 minutes.

## NordVPN features

What the NordVPN Linux CLI 6.1.1 can do, and what the plugin already does. A row in part counts as half on the numbers card above.

| Feature | Command | In the plugin |
|---|---|---|
| Connect to the recommended server | `connect` | ✓ |
| Connect to a country | `connect <country>` | ✓ |
| Connect to a city | `connect <country> <city>` | ✓ |
| Connect to a server group | `connect <group>` | ✓ |
| Connect to a specific server | `connect <server>` | — ([#57](https://github.com/imurashka/omarchy-nordvpn/issues/57)) |
| Connect to a group in a country | `connect --group <group> <country>` | — ([#62](https://github.com/imurashka/omarchy-nordvpn/issues/62)) |
| Disconnect | `disconnect` | ✓ |
| Pause for 5 minutes to 1 hour | `pause 5m`…`1h` | ✓ |
| Pause for 24 hours | `pause 24h` | — ([#21](https://github.com/imurashka/omarchy-nordvpn/issues/21)) |
| Resume before the pause ends | `connect` | ✓ |
| Connection status | `status` | partial: no server hostname, no post-quantum state of the connection |
| Log in | `login` | ✓ |
| Log in with a token | `login --token`, `--callback`; `logout --revoke-token` | — |
| Log out | `logout` | ✓ |
| Register an account | `register` | — |
| Account information | `account` | partial: no email ([#90](https://github.com/imurashka/omarchy-nordvpn/issues/90)) |
| Countries | `countries` | ✓ |
| Cities | `cities` | ✓ |
| Server groups | `groups` | ✓ |
| Current settings | `settings` | partial: only the ones the panel can change |
| Auto-connect | `set autoconnect` | ✓ |
| Threat Protection | `set protection` | ✓ |
| Kill Switch | `set killswitch` | ✓ |
| NordVPN notifications | `set notify` | ✓ |
| NordVPN tray icon | `set tray` | ✓ |
| Protocol | `set protocol` | ✓ |
| LAN discovery | `set lan-discovery` | ✓ |
| Post-quantum encryption | `set post-quantum` | ✓ |
| Custom DNS | `set dns` | — ([#19](https://github.com/imurashka/omarchy-nordvpn/issues/19)) |
| Firewall | `set firewall` | — ([#19](https://github.com/imurashka/omarchy-nordvpn/issues/19)) |
| Firewall mark | `set fwmark` | — |
| Routing | `set routing` | — |
| Analytics | `set analytics` | — |
| Ignore ARP requests | `set arp-ignore` | — |
| Encrypted Client Hello | `set ech` | — |
| Restore default settings | `set defaults` | — ([#89](https://github.com/imurashka/omarchy-nordvpn/issues/89)) |
| Allowlist ports and subnets | `allowlist` | — ([#58](https://github.com/imurashka/omarchy-nordvpn/issues/58)) |
| Meshnet on or off | `set meshnet` | — ([#59](https://github.com/imurashka/omarchy-nordvpn/issues/59)) |
| Meshnet peers and their rights | `meshnet peer` | — ([#59](https://github.com/imurashka/omarchy-nordvpn/issues/59)) |
| Meshnet invitations | `meshnet invite` | — ([#59](https://github.com/imurashka/omarchy-nordvpn/issues/59)) |
| File sharing | `fileshare` | — ([#59](https://github.com/imurashka/omarchy-nordvpn/issues/59)) |
| Rate the last connection | `rate` | — ([#60](https://github.com/imurashka/omarchy-nordvpn/issues/60)) |
| Diagnostics | `diagnostics` | — ([#61](https://github.com/imurashka/omarchy-nordvpn/issues/61)) |

A new feature marks its row in the same PR.

## Keys

| Where | Keys |
|---|---|
| Search field | type to search, `↑` `↓` move (`↑` from the first row leaves the field), `Enter` press what the cursor is on (nothing when no cursor shows), `Ctrl+S` star, `Delete` (field empty) remove from Favorites, `→` open a country's cities with the caret at the end of the query, `←` close them on an open country or its cities (elsewhere both move the caret), `Esc` close the pause lengths, clear, then close |
| Elsewhere | `j` `k` or arrows move, `h` `l` close and open a country's cities, walk the buttons or pick the protocol, `Enter` activate, `f` star, `x` or `Delete` remove from Favorites (unstar a favorite, drop a recent place), `/` search, `1` `2` `3` `4` tabs, `c` connect, `d` disconnect, `r` refresh, `Esc` close the pause lengths, then the panel, `Tab` the next panel on the bar |

## IPC

```sh
omarchy-shell imurashka.nordvpn toggle
omarchy-shell imurashka.nordvpn connect c:DE        # "" for the last place used
omarchy-shell imurashka.nordvpn connect t:US:New\ York
omarchy-shell imurashka.nordvpn connect g:Double_VPN
omarchy-shell imurashka.nordvpn disconnect
omarchy-shell imurashka.nordvpn toggleVpn
omarchy-shell imurashka.nordvpn openView settings   # favorites, locations, specialty, settings
omarchy-shell imurashka.nordvpn status              # disconnected, connecting, connected, paused
```

A place is a key: `r` the fastest server, `c:<ISO code>` a country, `t:<ISO code>:<city>` a city, `g:<group>` a server group.

## Network and privacy

Besides the NordVPN client itself, the plugin connects only to `api.nordvpn.com`, over HTTPS, for the list of countries and cities (once a day) and the current server's load. Your favorites and recent places stay in `~/.config/omarchy/shell.json`. How it works inside: [docs/how-it-works.md](docs/how-it-works.md).

## License

MIT, in [LICENSE](LICENSE).
