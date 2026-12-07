# NordVPN for Omarchy

<a href="manifest.json"><img align="right" alt="version" src="https://img.shields.io/endpoint?url=https%3A%2F%2Fraw.githubusercontent.com%2Fimurashka%2Fomarchy-nordvpn%2Fbadges%2Fversion.json"></a> **[Install](#install)** · **[Features](#nordvpn-features)** · **[Guide](docs/features.md)** · **[Contributing](#contributing)**

<p align="right"><img alt="Three NordVPN panels: off with Quick connect in English, Double VPN with Pause and Disconnect in German, and the pause lengths over Settings in French; under them the test numbers: unit tests, integration tests, code coverage, the share of NordVPN features the plugin supports, and languages" src="https://raw.githubusercontent.com/imurashka/omarchy-nordvpn/badges/hero.png" width="100%"><br><sub>Numbers from the latest CI run on <code>main</code> · <a href="tests/README.md">how it is tested</a></sub></p>

A NordVPN panel in the Omarchy bar: connect, pick a country, a city or a specialty server, pause, and change NordVPN's settings without a terminal. Search finds a place even when you type on the wrong keyboard layout, and the shield in the bar warns when Kill Switch blocks the internet. The panel runs the official `nordvpn` client and adds no service of its own.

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

The plugin is also on the [Omarchy Plugin Marketplace](https://plugins.omarchy.org/plugin.html?id=imurashka.nordvpn), which gives the same command as step 2.

## Update or uninstall

```sh
omarchy plugin update imurashka.nordvpn   # get the latest version
omarchy plugin remove imurashka.nordvpn   # take the plugin off the bar and delete it
```

Removing the plugin leaves the NordVPN client and its settings as they are.

## NordVPN features

Every feature of the NordVPN Linux client 6.1.1 and whether the panel has it. A tick means the panel has it and PARTLY means it has part of it. A grey row is not done yet and shows the issue that tracks it. The [full list](docs/nordvpn-features.md) adds notes and links.

<a href="docs/nordvpn-features.md"><img alt="NordVPN features by area, each with its command and whether the panel supports it" src="https://raw.githubusercontent.com/imurashka/omarchy-nordvpn/badges/features.png" width="100%"></a>

## Network and privacy

The official NordVPN client makes the VPN connection. The plugin itself talks only to `api.nordvpn.com` over HTTPS: it fetches the country and city list once a day, and the current server's load while the panel is open. Favorites and recent places stay on your machine, in `~/.config/omarchy/shell.json`. [How it works](docs/how-it-works.md)

## Contributing

Bugs and ideas go to [Issues](https://github.com/imurashka/omarchy-nordvpn/issues). A pull request goes to `main` from its own branch and passes `node tools/check.mjs` and `node --test tests/`. [How it works](docs/how-it-works.md) says which file holds what, and the [test guide](tests/README.md) says how a change is checked.

## License

[MIT](LICENSE). An unofficial plugin; NordVPN is a trademark of Nord Security.
