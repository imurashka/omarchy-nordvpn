<h1>NordVPN for Omarchy <a href="manifest.json"><img align="right" alt="version" src="https://img.shields.io/endpoint?url=https%3A%2F%2Fraw.githubusercontent.com%2Fimurashka%2Fomarchy-nordvpn%2Fbadges%2Fversion.json"></a></h1>

**[Install](#install)** · **[Features](#nordvpn-features)** · **[Keyboard](#keyboard)** · **[Guide](docs/features.md)** · **[Contributing](#contributing)**

<p align="right"><img alt="Three NordVPN panels (Favorites connected to Warsaw, Double VPN on Specialty, Settings) above the test numbers: unit tests, integration tests, code coverage, the share of NordVPN features the plugin supports, and languages" src="https://raw.githubusercontent.com/imurashka/omarchy-nordvpn/preview/readme-assets/hero.png?v=2" width="100%"><br><sub>Numbers from the latest CI run on <code>main</code> · <a href="tests/README.md">how it is tested</a></sub></p>

A NordVPN panel in the Omarchy bar: connect, pick a country, a city or a specialty server, pause, and change NordVPN's settings without a terminal. It drives the official `nordvpn` client, so nothing else stands between you and the VPN.

## Install

You need a NordVPN subscription, Omarchy with plugin support, and the NordVPN client 6.x.

1. **Install the NordVPN client.** Omarchy sets it up, starts its service and adds you to the `nordvpn` group. Reboot or sign out and back in when it asks.

   ```sh
   omarchy install service nordvpn
   ```

2. **Add the plugin.** Confirm the URL and pick its place on the bar; the default is right of the clock.

   ```sh
   omarchy plugin add https://github.com/imurashka/omarchy-nordvpn.git --enable
   ```

3. **Sign in.** Select **Sign in to NordVPN** in the panel, or run `nordvpn login`. If the panel shows **Set up NordVPN**, it runs step 1 for you.

Move the widget with `omarchy bar move imurashka.nordvpn --section right`. Hide NordVPN's own tray icon in **Settings → Tray icon**. Update with `omarchy plugin update imurashka.nordvpn`, remove with `omarchy plugin remove imurashka.nordvpn`.

## What it does

- **Live map**: a dotted world map marks the server you use, with uptime, traffic and server load under it.
- **Enter to connect**: open the panel and press `Enter`. Favorites and recent places wait on the first tab.
- **Search that forgives**: every country, city and specialty server, by name, ISO code or translated name, even typed on the wrong keyboard layout.
- **Keyboard first**: arrows or `h` `j` `k` `l`, tabs on `1`–`4`, `c` to connect, `d` to disconnect. The mouse works too.
- **50 languages**: every Omarchy language, right-to-left ones included. The panel also opens beside a vertical bar.
- **A shield in the bar**: it shows the VPN state and warns when Kill Switch blocks the internet. Right click turns the VPN on or off.

<details>
<summary><b>More screenshots</b>: every state, and four of the 50 languages</summary>
<br>

<img alt="Four NordVPN panels: Quick connect when off, Cancel while connecting, Resume now while paused, and the sign-in card when signed out" src="https://raw.githubusercontent.com/imurashka/omarchy-nordvpn/preview/readme-assets/states.png?v=2" width="100%">

<img alt="NordVPN panels in German, Russian, Japanese and Arabic, the Arabic one laid out from right to left" src="https://raw.githubusercontent.com/imurashka/omarchy-nordvpn/preview/readme-assets/languages.png?v=2" width="100%">

</details>

## NordVPN features

Every feature of the NordVPN Linux client 6.1.1 and whether the panel has it. A tick is in, a frame is in part, a grey row is not yet, with the issue that tracks it. The [full list](docs/nordvpn-features.md) adds notes and links.

<a href="docs/nordvpn-features.md"><img alt="NordVPN features by area, each with its command and whether the panel supports it" src="https://raw.githubusercontent.com/imurashka/omarchy-nordvpn/preview/readme-assets/features.png?v=2" width="100%"></a>

## Keyboard

<details>
<summary>Every key of the panel</summary>
<br>

| Where | Keys |
|---|---|
| Search field | Type to **search**. Move with `↑` and `↓`. Pressing `↑` from the first row leaves the field. `Enter` acts when the cursor shows.<br>**Open a country's cities** with `→` at the end of the query. Use `←` to close them on the open country or its cities. The arrows move the caret elsewhere.<br>**Save favorites** with `Ctrl+S` and remove them with `Delete` when the field is empty.<br>**Exit** with `Esc` to close the pause lengths, clear the search, then close the panel. |
| Elsewhere | **Move and act** with `↑` `↓` or `k` `j` and press `Enter` to activate. Use `←` `→` or `h` `l` to close or open cities, move between buttons, or pick the protocol.<br>**Save favorites** with `f` or `Ctrl+S` in Specialty. Use `x` or `Delete` to unstar a favorite or remove a recent place.<br>**Switch tabs** with `1` `2` `3` `4`. Use `/` to search and `Tab` for the next panel on the bar. `Esc` closes the pause lengths, then the panel.<br>**Connect** with `c`, disconnect with `d`, and refresh with `r`. |

In the bar: left click opens the panel, right click turns the VPN on or off, middle click refreshes. Scripts can drive the panel through [shell commands](docs/features.md#shell-commands-ipc).

</details>

## Network and privacy

The VPN connection is the official NordVPN client's. The plugin itself talks only to `api.nordvpn.com` over HTTPS: the country and city list once a day, and the current server's load while the panel is open. Favorites and recent places stay on your machine, in `~/.config/omarchy/shell.json`. [How it works](docs/how-it-works.md)

## Contributing

Bugs and ideas go to [Issues](https://github.com/imurashka/omarchy-nordvpn/issues). A pull request goes to `main` from its own branch and passes `node tools/check.mjs` and `node --test tests/`. [How it works](docs/how-it-works.md) says which file holds what, and the [test guide](tests/README.md) says how a change is checked.

## License

[MIT](LICENSE). An unofficial plugin; NordVPN is a trademark of Nord Security.
