# NordVPN for the Omarchy bar

Connect, switch locations, and see your NordVPN status from the Omarchy bar.

[![version](https://img.shields.io/endpoint?url=https%3A%2F%2Fraw.githubusercontent.com%2Fimurashka%2Fomarchy-nordvpn%2Fbadges%2Fversion.json)](manifest.json) [![unit](https://img.shields.io/endpoint?url=https%3A%2F%2Fraw.githubusercontent.com%2Fimurashka%2Fomarchy-nordvpn%2Fbadges%2Funit.json)](#tested) [![integration](https://img.shields.io/endpoint?url=https%3A%2F%2Fraw.githubusercontent.com%2Fimurashka%2Fomarchy-nordvpn%2Fbadges%2Fintegration.json)](#tested) [![coverage](https://img.shields.io/endpoint?url=https%3A%2F%2Fraw.githubusercontent.com%2Fimurashka%2Fomarchy-nordvpn%2Fbadges%2Fcoverage.json)](#tested) [![license](https://img.shields.io/github/license/imurashka/omarchy-nordvpn)](LICENSE)

![Three English NordVPN panels showing connected Favorites, Double VPN in Specialty, and connection options in Settings](https://raw.githubusercontent.com/imurashka/omarchy-nordvpn/badges/hero.png)

<sub>Favorites, Double VPN, and Settings.</sub>

This is an unofficial plugin. NordVPN is a trademark of Nord Security.

## Highlights

- See where you're connected on a live world map.
- Open the panel and press `Enter` to connect. Keep favorite and recent places close at hand.
- Search every country and city, even if you type on the wrong keyboard layout.
- Choose specialty servers like Double VPN, pause the connection, or change Kill Switch and other NordVPN settings.
- Use the panel in any of Omarchy's 50 languages, including right-to-left layouts. It also opens beside a vertical bar.

**Requirements** — A NordVPN account with a subscription, Omarchy with plugin support, and the NordVPN client 6.x. Install the client with `omarchy install service nordvpn`.

## Install

1. **Install the NordVPN client.** Omarchy sets up the client, starts its service, and adds you to the `nordvpn` group. Reboot or sign out and back in when prompted.

   ```sh
   omarchy install service nordvpn
   ```

2. **Add the plugin.** Confirm the URL and choose where it goes on the bar. The default is just right of the clock.

   ```sh
   omarchy plugin add https://github.com/imurashka/omarchy-nordvpn.git --enable
   ```

3. **Sign in.** Select **Sign in to NordVPN** in the panel or run `nordvpn login` in a terminal. If the panel shows **Set up NordVPN**, it can run step 1 for you.

You can move the widget with `omarchy bar move imurashka.nordvpn --section right`. To hide NordVPN's own tray icon, use **Settings → Tray icon** or run `nordvpn set tray off`.

Update with `omarchy plugin update imurashka.nordvpn`. Remove with `omarchy plugin remove imurashka.nordvpn`.

## What it looks like

![Four NordVPN panels showing Quick connect when off, Cancel while connecting, Resume now while paused, and the sign-in card when signed out](https://raw.githubusercontent.com/imurashka/omarchy-nordvpn/badges/states.png)

<sub>Off, connecting, paused, and signed out.</sub>

- **In the bar**, the shield shows your VPN state and warns if Kill Switch blocks internet access or the NordVPN service is unavailable. Left click opens the panel, right click turns the VPN on or off, and middle click refreshes.
- **Off or connecting**, choose **Quick connect** to use the server NordVPN picks, or **Cancel** while it connects.
- **Connected**, choose **Reconnect**, **Pause** for 5 minutes to 1 hour, or **Disconnect**. While paused, choose **Resume now** or **Disconnect**.
- **Signed out**, select **Sign in to NordVPN** to start the browser sign-in.

![NordVPN panels in German, Russian, Japanese, and Arabic, with the Arabic panel laid out from right to left](https://raw.githubusercontent.com/imurashka/omarchy-nordvpn/badges/languages.png)

<sub>German, Russian, Japanese, and Arabic.</sub>

## Tested

![Numbers card showing unit and integration test counts, code coverage, and the share of NordVPN features the plugin supports](https://raw.githubusercontent.com/imurashka/omarchy-nordvpn/badges/stats.png)

<sub>Results from the latest test run on `main`.</sub>

On `main`, unit tests check the plugin's logic, and integration tests click and type in the panel offscreen with a stand-in for NordVPN 6.1.1. See which cases they cover in the [test guide](tests/README.md).

## NordVPN features

NordVPN Linux CLI 6.1.1 support in the plugin · **✅ Yes 20** · **🟡 Partly 3** · **⬜ Not yet 20**

| Area | Yes | Partly | Not yet |
|---|---:|---:|---:|
| Connecting | 8 | 1 | 2 |
| Pause and resume | 2 | 0 | 1 |
| Account | 2 | 1 | 2 |
| Settings | 4 | 1 | 2 |
| Network and security | 4 | 0 | 7 |
| Meshnet and file sharing | 0 | 0 | 4 |
| Extras | 0 | 0 | 2 |
| **Total** | **20** | **3** | **20** |

Each partly supported feature counts as half on the numbers card.

### Connecting

| Feature | Status | Details |
|---|---|---|
| Connect to the recommended server | ✅ Yes | `nordvpn connect` |
| Connect to a country | ✅ Yes | `nordvpn connect <country>` |
| Connect to a city | ✅ Yes | `nordvpn connect <country> <city>` |
| Connect to a server group | ✅ Yes | `nordvpn connect <group>` |
| Disconnect | ✅ Yes | `nordvpn disconnect` |
| Browse countries | ✅ Yes | `nordvpn countries` |
| Browse cities | ✅ Yes | `nordvpn cities` |
| Browse server groups | ✅ Yes | `nordvpn groups` |
| View connection status | 🟡 Partly | `nordvpn status`. The panel leaves out the server hostname and whether the connection uses post-quantum encryption. |
| Connect to a specific server | ⬜ Not yet | `nordvpn connect <server>` · [#57](https://github.com/imurashka/omarchy-nordvpn/issues/57) |
| Connect to a group in a chosen country | ⬜ Not yet | `nordvpn connect --group <group> <country>` · [#62](https://github.com/imurashka/omarchy-nordvpn/issues/62) |

### Pause and resume

| Feature | Status | Details |
|---|---|---|
| Pause for 5 minutes to 1 hour | ✅ Yes | `nordvpn pause` with `5m`, `15m`, `30m`, or `1h` |
| Resume before the pause ends | ✅ Yes | `nordvpn connect` |
| Pause for 24 hours | ⬜ Not yet | `nordvpn pause 24h` · [#21](https://github.com/imurashka/omarchy-nordvpn/issues/21) |

### Account

| Feature | Status | Details |
|---|---|---|
| Sign in | ✅ Yes | `nordvpn login` |
| Sign out | ✅ Yes | `nordvpn logout` |
| View account details | 🟡 Partly | `nordvpn account`. The panel leaves out your email address. [#90](https://github.com/imurashka/omarchy-nordvpn/issues/90) |
| Sign in with a token or link, or revoke a token | ⬜ Not yet | `nordvpn login --token`, `nordvpn login --callback`, `nordvpn logout --revoke-token` · [CLI review #88](https://github.com/imurashka/omarchy-nordvpn/issues/88) |
| Create an account | ⬜ Not yet | `nordvpn register` · [CLI review #88](https://github.com/imurashka/omarchy-nordvpn/issues/88) |

### Settings

| Feature | Status | Details |
|---|---|---|
| Connect at startup | ✅ Yes | `nordvpn set autoconnect` |
| NordVPN notifications | ✅ Yes | `nordvpn set notify` |
| NordVPN tray icon | ✅ Yes | `nordvpn set tray` |
| VPN protocol | ✅ Yes | `nordvpn set protocol` |
| View current settings | 🟡 Partly | `nordvpn settings`. The panel shows the settings you can change there. |
| Analytics | ⬜ Not yet | `nordvpn set analytics` · [#19](https://github.com/imurashka/omarchy-nordvpn/issues/19) |
| Restore default settings | ⬜ Not yet | `nordvpn set defaults` · [#89](https://github.com/imurashka/omarchy-nordvpn/issues/89) |

### Network and security

| Feature | Status | Details |
|---|---|---|
| Threat Protection | ✅ Yes | `nordvpn set protection` |
| Kill Switch | ✅ Yes | `nordvpn set killswitch` |
| Find devices on the local network | ✅ Yes | `nordvpn set lan-discovery` |
| Post-quantum encryption | ✅ Yes | `nordvpn set post-quantum` |
| Use custom DNS | ⬜ Not yet | `nordvpn set dns` · [#19](https://github.com/imurashka/omarchy-nordvpn/issues/19) |
| Firewall | ⬜ Not yet | `nordvpn set firewall` · [#19](https://github.com/imurashka/omarchy-nordvpn/issues/19) |
| Firewall mark | ⬜ Not yet | `nordvpn set fwmark` · [#19](https://github.com/imurashka/omarchy-nordvpn/issues/19) |
| Traffic routing | ⬜ Not yet | `nordvpn set routing` · [#19](https://github.com/imurashka/omarchy-nordvpn/issues/19) |
| Ignore ARP requests | ⬜ Not yet | `nordvpn set arp-ignore` · [#19](https://github.com/imurashka/omarchy-nordvpn/issues/19) |
| Encrypted Client Hello | ⬜ Not yet | `nordvpn set ech` · [#19](https://github.com/imurashka/omarchy-nordvpn/issues/19) |
| Allowlist ports and subnets | ⬜ Not yet | `nordvpn allowlist` · [#58](https://github.com/imurashka/omarchy-nordvpn/issues/58) |

### Meshnet and file sharing

| Feature | Status | Details |
|---|---|---|
| Turn Meshnet on or off | ⬜ Not yet | `nordvpn set meshnet` · [#59](https://github.com/imurashka/omarchy-nordvpn/issues/59) |
| Manage Meshnet devices and permissions | ⬜ Not yet | `nordvpn meshnet peer` · [#59](https://github.com/imurashka/omarchy-nordvpn/issues/59) |
| Manage Meshnet invitations | ⬜ Not yet | `nordvpn meshnet invite` · [#59](https://github.com/imurashka/omarchy-nordvpn/issues/59) |
| Share files | ⬜ Not yet | `nordvpn fileshare` · [#59](https://github.com/imurashka/omarchy-nordvpn/issues/59) |

### Extras

| Feature | Status | Details |
|---|---|---|
| Rate the last connection | ⬜ Not yet | `nordvpn rate` · [#60](https://github.com/imurashka/omarchy-nordvpn/issues/60) |
| Collect diagnostics | ⬜ Not yet | `nordvpn diagnostics` · [#61](https://github.com/imurashka/omarchy-nordvpn/issues/61) |

## More help

Read the [panel and search guide](docs/features.md) or go to the [shell commands for scripts](docs/features.md#shell-commands-ipc).

<details>
<summary>Keyboard shortcuts</summary>

| Where | Keys |
|---|---|
| Search field | Type to **search**. Move with `↑` and `↓`. Pressing `↑` from the first row leaves the field. `Enter` acts when the cursor shows.<br>**Open a country's cities** with `→` at the end of the query. Use `←` to close them on the open country or its cities. The arrows move the caret elsewhere.<br>**Save favorites** with `Ctrl+S` and remove them with `Delete` when the field is empty.<br>**Exit** with `Esc` to close the pause lengths, clear the search, then close the panel. |
| Elsewhere | **Move and act** with `↑` `↓` or `k` `j` and press `Enter` to activate. Use `←` `→` or `h` `l` to close or open cities, move between buttons, or pick the protocol.<br>**Save favorites** with `f` or `Ctrl+S` in Specialty. Use `x` or `Delete` to unstar a favorite or remove a recent place.<br>**Switch tabs** with `1` `2` `3` `4`. Use `/` to search and `Tab` for the next panel on the bar. `Esc` closes the pause lengths, then the panel.<br>**Connect** with `c`, disconnect with `d`, and refresh with `r`. |

</details>

## Network and privacy

The plugin uses the official NordVPN client for the VPN connection. The plugin's only direct network requests go to `api.nordvpn.com` over HTTPS. It fetches the country and city list once a day and checks the current server's load while the panel is open. Your favorites and recent places stay on your machine in `~/.config/omarchy/shell.json`. See [how it works](docs/how-it-works.md).

## License

[MIT License](LICENSE).
