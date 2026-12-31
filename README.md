# <img src=".github/icon.svg" width="44" align="center" alt=""> NordVPN for Omarchy

<a href="manifest.json"><img align="right" alt="version" src="https://img.shields.io/endpoint?url=https%3A%2F%2Fraw.githubusercontent.com%2Fimurashka%2Fomarchy-nordvpn%2Fbadges%2Fversion.json"></a> **[Install](#install-update-uninstall)** · **[Features](#nordvpn-features)** · **[Guide](docs/features.md)** · **[Contributing](#contributing)** · **[Buy me a coffee](https://buymeacoffee.com/imurashka)**

<p align="right"><img alt="Three NordVPN panels: off with Quick connect in English, Double VPN with Reconnect, Pause and Disconnect in German, and the pause lengths over Settings in French; under them the test numbers: unit tests, integration tests, code coverage, the share of NordVPN features the plugin supports, and languages" src="https://raw.githubusercontent.com/imurashka/omarchy-nordvpn/badges/hero.png" width="100%"><br><sub>Numbers from the latest CI run on <code>main</code> · <a href="tests/README.md">how it is tested</a></sub></p>

A NordVPN panel in the Omarchy bar: connect, pick a country, a city, a specialty server, both countries of Double VPN or one server by its number, pause, and change NordVPN's settings without a terminal. Search finds a place even when you type on the wrong keyboard layout, and the shield in the bar warns when Kill Switch blocks the internet, or when traffic routing is off and the VPN protects nothing. The panel runs the official `nordvpn` client and adds no system service of its own.

## Install, update, uninstall

**Install.** You need a NordVPN subscription and Omarchy 4.6 or newer.

```sh
omarchy plugin add https://github.com/imurashka/omarchy-nordvpn.git --enable
```

Then:

1. Click the shield in the bar. It opens the panel.
2. If the panel shows **Set up NordVPN**, press it: a terminal installs the NordVPN client and asks for your password. Restart the computer when it offers that, and open the panel again.
3. If the panel asks whether NordVPN may collect app performance data, choose **Don't allow** or **Allow**.
4. Press **Log in to NordVPN**, log in on the page that opens in your browser, press **Continue** there, and let the browser open NordVPN. Or paste an access token of your Nord Account into the field under the button.

The [guide](docs/features.md) says what everything in the panel does.

**Update.** When a new version is out, the panel shows an **Update** button, the shield in the bar gets a dot, and a notification comes once. **Update** opens a terminal that shows the changes, asks, installs them and restarts Omarchy's shell. To update without the button, run this command (`q` leaves a long list of changes, and the question follows), and then press **Restart shell** in the panel:

```sh
omarchy plugin update imurashka.nordvpn
```

**Uninstall.** This takes the plugin off the bar and deletes it, with your favorites and recent places. The NordVPN client stays: remove it with Omarchy's tools if you want to. The plugin's small cache stays too: delete `~/.cache/imurashka.nordvpn` if you like.

```sh
omarchy plugin remove imurashka.nordvpn
```

## NordVPN features

Every feature of the NordVPN Linux client and whether the panel has it. A tick means the panel has it and PARTLY means it has part of it. A grey row is not done yet and shows the issue that tracks it. The [full list](docs/nordvpn-features.md) adds notes and links.

<a href="docs/nordvpn-features.md"><img alt="NordVPN features by area, each with its command and whether the panel supports it" src="https://raw.githubusercontent.com/imurashka/omarchy-nordvpn/badges/features.png" width="100%"></a>

## Network and privacy

The official NordVPN client makes the VPN connection. The plugin itself talks only to `api.nordvpn.com` and `api.github.com` over HTTPS: it fetches the lists of countries, cities and servers when you open the panel, at most once a day; the current server's load while the panel is open; a good server when you connect through two countries that you chose; and the number of its own latest release every six hours and when the network comes back. Favorites and recent places stay on your machine, in `~/.config/omarchy/shell.json`.

An access token you paste goes into the NordVPN client's own hidden prompt, and the plugin saves it nowhere. If you copied it, it is still in your clipboard and in Omarchy's clipboard history. [How it works](docs/how-it-works.md)

## Known issues

**Auto-connect to the fastest server picks a far server at boot.** Omarchy does not wait for the network at boot, so the NordVPN client starts before it can reach NordVPN's servers. It then picks a server from its cache without knowing where you are: Australia one day, Norway the next. This is a bug in Omarchy, tracked in [omacom/omarchy#22581](https://github.com/omacom/omarchy/issues/22581). Until it is fixed, give auto-connect a place of your own: **Auto-connect to** on the panel's **Settings** tab. The switch over it always sets the fastest server, as the one in NordVPN's own app does, so choose the place again after you turn the switch off and on.

## Contributing

Bugs and ideas go to [Issues](https://github.com/imurashka/omarchy-nordvpn/issues). A pull request goes to `develop` from its own branch and passes `node tools/check.mjs`, `node --test tests/` and the integration cases in English, Arabic and Russian. [How it works](docs/how-it-works.md) says which file holds what, and the [test guide](tests/README.md) says how a change is checked.

## License

[MIT](LICENSE). An unofficial plugin; NordVPN is a trademark of Nord Security.
