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

   When the client is missing, `nordvpnd` is not running, or your user may not use it, the panel says so and shows a Set up NordVPN tile instead. It runs step 1 in a terminal, where you type your password; every step that is already done is skipped.

4. Optional: turn off Nord's own tray icon, which the bar icon replaces, under Settings > Tray icon in the panel, or with `nordvpn set tray off`.

Update with `omarchy plugin update imurashka.nordvpn`; remove with `omarchy plugin remove imurashka.nordvpn`.

## What it shows

- **Bar icon:** a shield for connected, off, connecting, paused, or Kill Switch blocking the internet (in the urgent color), and for the NordVPN service not running or not reachable by your user (in the urgent color too). Left click opens the panel, right click turns the VPN on or off, middle click refreshes. It works on a bar at any edge of the screen, left and right included.
- **Hero:** state, protocol, and the on/off switch. The switch connects to the last place used, or the fastest server; while paused it resumes.
- **World map:** land as dots, home as a white dot, the server as an accent dot that pulses, and an arc between them that a packet runs along. While connecting, the arc grows toward the server. Favorites show as rings. Home comes from the system time zone (`Europe/Warsaw`, or the old `Poland`), matched against Nord's city list; without a match the map shows the server alone.
- **Place:** on the map's card, with the numbers: the flag, the city, the country, the server number and its IP; while connected, pause for 5, 15 or 30 minutes or an hour.
- **Numbers:** uptime, traffic down and up, and the server's load with a meter. While off: Kill Switch, auto-connect, Threat Protection and LAN discovery.
- **Favorites and recent places:** two rows of tiles, favorites on top: a country shows its flag and ISO code, a city its flag and name, a group its glyph and a short name. As many as fit in the width share each row. A click connects, a right click (or `x`) takes the tile out of its row: it unstars a favorite and drops a recent place.
- **Locations:** the search field takes the keyboard when the panel opens. Without a query: the fastest server, then every country with its server and city counts, a country's cities a click away. With one: countries (by name in your language or in English, or by ISO code, `UK` included) and cities, exact matches first, then the start of a name, then the start of a word, then anywhere; accents do not matter. A query typed on the wrong keyboard layout (`пук` on `us,ru`) finds what the same keys type on your other layouts. Country names follow the shell's language; cities stay in English.
- **Specialty:** the server groups `nordvpn groups` lists (Double VPN, Onion over VPN, P2P, Obfuscated; which ones depends on the protocol), a card each with what the group is for. A click connects through the group, or disconnects when it is the connection. They are cards, not switches: one connection is up at a time.
- **Settings:** Kill Switch, auto-connect (to the last place used), LAN discovery, Threat Protection, post-quantum encryption, Nord's notifications and tray icon, the protocol, the subscription and sign-out (it asks first).

Signed out, the panel offers one tile that runs `nordvpn login` in a floating terminal and checks the account every 3 seconds for 2 minutes.

## Keys

| Where | Keys |
|---|---|
| Search field | type to filter, `↑` `↓` move (`↑` from the first row leaves the field), `Enter` connect, `Ctrl+S` star, `←` `→` close and open a country's cities, `Esc` clear, then close |
| Elsewhere | `j` `k` or arrows move, `h` `l` close and open a country's cities, `Enter` activate, `f` star, `x` or `Delete` take a tile out of its row (unstar a favorite, drop a recent place), `/` search, `1` `2` `3` tabs, `c` connect, `d` disconnect, `r` refresh, `Esc` close, `Tab` the next panel on the bar |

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

## Network and privacy

Besides the NordVPN client itself, the plugin connects only to `api.nordvpn.com`, over HTTPS, for the list of countries and cities (once a day) and the current server's load. Your favorites and recent places stay in `~/.config/omarchy/shell.json`. How it works inside: [docs/how-it-works.md](docs/how-it-works.md).

## License

MIT, in [LICENSE](LICENSE).
