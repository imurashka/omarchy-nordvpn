# NordVPN for Omarchy

<a href="manifest.json"><img align="right" alt="version" src="https://img.shields.io/endpoint?url=https%3A%2F%2Fraw.githubusercontent.com%2Fimurashka%2Fomarchy-nordvpn%2Fbadges%2Fversion.json"></a> **[Install](#install-update-uninstall)** · **[Features](#nordvpn-features)** · **[Guide](docs/features.md)** · **[Contributing](#contributing)**

<p align="right"><img alt="Three NordVPN panels: off with Quick connect in English, Double VPN with Pause and Disconnect in German, and the pause lengths over Settings in French; under them the test numbers: unit tests, integration tests, code coverage, the share of NordVPN features the plugin supports, and languages" src="https://raw.githubusercontent.com/imurashka/omarchy-nordvpn/badges/hero.png" width="100%"><br><sub>Numbers from the latest CI run on <code>main</code> · <a href="tests/README.md">how it is tested</a></sub></p>

A NordVPN panel in the Omarchy bar: connect, pick a country, a city or a specialty server, pause, and change NordVPN's settings without a terminal. Search finds a place even when you type on the wrong keyboard layout, and the shield in the bar warns when Kill Switch blocks the internet. The panel runs the official `nordvpn` client and adds no service of its own.

## Install, update, uninstall

**Install.** You need a NordVPN subscription and Omarchy with plugin support. The plugin is also on the [Omarchy Plugin Marketplace](https://plugins.omarchy.org/plugin.html?id=imurashka.nordvpn).

```sh
omarchy plugin add https://github.com/imurashka/omarchy-nordvpn.git --enable  # the plugin; pick its place on the bar
omarchy install service nordvpn  # the NordVPN client, if you do not have it; reboot when it asks
```

Then select **Sign in to NordVPN** in the panel.

**Update.** Omarchy does not update plugins on its own, also not when Omarchy updates:

```sh
omarchy plugin update imurashka.nordvpn
```

**Uninstall.** This takes the plugin off the bar and deletes it; nothing else is needed. The NordVPN client stays: remove it with Omarchy's tools if you want to.

```sh
omarchy plugin remove imurashka.nordvpn
```

## NordVPN features

Every feature of the NordVPN Linux client 6.1.1 and whether the panel has it. A tick means the panel has it and PARTLY means it has part of it. A grey row is not done yet and shows the issue that tracks it. The [full list](docs/nordvpn-features.md) adds notes and links.

<a href="docs/nordvpn-features.md"><img alt="NordVPN features by area, each with its command and whether the panel supports it" src="https://raw.githubusercontent.com/imurashka/omarchy-nordvpn/badges/features.png" width="100%"></a>

## Network and privacy

The official NordVPN client makes the VPN connection. The plugin itself talks only to `api.nordvpn.com` over HTTPS: it fetches the country and city list once a day, and the current server's load while the panel is open. Favorites and recent places stay on your machine, in `~/.config/omarchy/shell.json`. [How it works](docs/how-it-works.md)

## Contributing

Bugs and ideas go to [Issues](https://github.com/imurashka/omarchy-nordvpn/issues). A pull request goes to `main` from its own branch and passes `node tools/check.mjs` and `node --test tests/`. [How it works](docs/how-it-works.md) says which file holds what, and the [test guide](tests/README.md) says how a change is checked.

## License

[MIT](LICENSE). An unofficial plugin; NordVPN is a trademark of Nord Security.
