# NordVPN for Omarchy [![version](https://img.shields.io/endpoint?url=https%3A%2F%2Fraw.githubusercontent.com%2Fimurashka%2Fomarchy-nordvpn%2Fbadges%2Fversion.json)](manifest.json)

**[Install](#install)** · **[Features](#nordvpn-features)** · **[Keyboard](#keyboard)** · **[Guide](docs/features.md)** · **[Contributing](#contributing)**

![Three NordVPN panels: connected to Warsaw on Favorites, Double VPN on Specialty, and the Settings tab][hero]

![The test numbers: unit tests, integration tests, code coverage, the share of NordVPN features the plugin supports, and languages][stats]

<p align="center"><sub>Numbers from the latest CI run on <code>main</code> · <a href="tests/README.md">how it is tested</a></sub></p>

A NordVPN panel in the Omarchy bar. Connect, pick a country, a city or a specialty server, pause, and change NordVPN's settings without a terminal. It drives the official `nordvpn` client, so nothing else stands between you and the VPN.

- **Live map**: a dotted world map marks the server you use, with uptime, traffic and server load under it.
- **Enter to connect**: open the panel and press `Enter`. Favorites and recent places wait on the first tab.
- **Search that forgives**: every country, city and specialty server, by name, ISO code or translated name, even typed on the wrong keyboard layout.
- **Keyboard first**: arrows or `h` `j` `k` `l`, tabs on `1`–`4`, `c` to connect, `d` to disconnect. The mouse works too.
- **50 languages**: every Omarchy language, right-to-left ones included. The panel also opens beside a vertical bar.
- **A shield in the bar**: it shows the VPN state and warns when Kill Switch blocks the internet. Right click turns the VPN on or off.

## NordVPN features

Every feature of the NordVPN Linux client 6.1.1, and whether the panel has it: ✅ yes · 🟡 partly · ⬜ not yet, with the issue that tracks it.

<table width="100%">
<tr><th align="left" width="46%">Feature</th><th width="10%">Status</th><th align="left" width="44%">Notes</th></tr>
<tr><td colspan="3"><b>Connecting</b></td></tr>
<tr><td>Connect to the recommended server</td><td align="center">✅</td><td><b>Quick connect</b>, or <b>Fastest server</b> on Favorites</td></tr>
<tr><td>Connect to a country</td><td align="center">✅</td><td>Locations tab or search, by name, ISO code or translated name</td></tr>
<tr><td>Connect to a city</td><td align="center">✅</td><td>Open a country with <code>→</code> or a click</td></tr>
<tr><td>Connect to a server group</td><td align="center">✅</td><td>Specialty tab: Double VPN, Onion Over VPN, Dedicated IP and more</td></tr>
<tr><td>Disconnect</td><td align="center">✅</td><td><b>Disconnect</b>, <code>d</code>, or a right click on the bar icon</td></tr>
<tr><td>Browse countries</td><td align="center">✅</td><td>Flags, server counts, favorites and recent places</td></tr>
<tr><td>Browse cities</td><td align="center">✅</td><td>Under each country, with server counts</td></tr>
<tr><td>Browse server groups</td><td align="center">✅</td><td>Each group with a line on what it is for</td></tr>
<tr><td>View connection status</td><td align="center">🟡</td><td>Leaves out the server hostname and the post-quantum mark</td></tr>
<tr><td>Connect to a specific server</td><td align="center">⬜</td><td><a href="https://github.com/imurashka/omarchy-nordvpn/issues/57">#57</a></td></tr>
<tr><td>Connect to a group in a chosen country</td><td align="center">⬜</td><td><a href="https://github.com/imurashka/omarchy-nordvpn/issues/62">#62</a></td></tr>
<tr><td colspan="3"><b>Pause and resume</b></td></tr>
<tr><td>Pause for 5 minutes to 1 hour</td><td align="center">✅</td><td>5, 15, 30 or 60 minutes; the last pick stays lit</td></tr>
<tr><td>Resume before the pause ends</td><td align="center">✅</td><td><b>Resume now</b></td></tr>
<tr><td>Pause for 24 hours</td><td align="center">⬜</td><td><a href="https://github.com/imurashka/omarchy-nordvpn/issues/21">#21</a></td></tr>
<tr><td colspan="3"><b>Account</b></td></tr>
<tr><td>Sign in</td><td align="center">✅</td><td>Browser sign-in from the panel</td></tr>
<tr><td>Sign out</td><td align="center">✅</td><td>Asks first</td></tr>
<tr><td>View account details</td><td align="center">🟡</td><td>Leaves out the email address · <a href="https://github.com/imurashka/omarchy-nordvpn/issues/90">#90</a></td></tr>
<tr><td>Sign in with a token or link, or revoke a token</td><td align="center">⬜</td><td><a href="https://github.com/imurashka/omarchy-nordvpn/issues/88">#88</a></td></tr>
<tr><td>Create an account</td><td align="center">⬜</td><td><a href="https://github.com/imurashka/omarchy-nordvpn/issues/88">#88</a></td></tr>
<tr><td colspan="3"><b>Settings</b></td></tr>
<tr><td>Connect at startup</td><td align="center">✅</td><td>Switch on the Settings tab</td></tr>
<tr><td>NordVPN notifications</td><td align="center">✅</td><td>Switch on the Settings tab</td></tr>
<tr><td>NordVPN tray icon</td><td align="center">✅</td><td>Switch on the Settings tab</td></tr>
<tr><td>VPN protocol</td><td align="center">✅</td><td>NordLynx, OpenVPN over UDP or TCP, NordWhisper</td></tr>
<tr><td>View current settings</td><td align="center">🟡</td><td>Shows the settings the panel can change</td></tr>
<tr><td>Analytics</td><td align="center">⬜</td><td><a href="https://github.com/imurashka/omarchy-nordvpn/issues/19">#19</a></td></tr>
<tr><td>Restore default settings</td><td align="center">⬜</td><td><a href="https://github.com/imurashka/omarchy-nordvpn/issues/89">#89</a></td></tr>
<tr><td colspan="3"><b>Network and security</b></td></tr>
<tr><td>Threat Protection</td><td align="center">✅</td><td>Switch on the Settings tab</td></tr>
<tr><td>Kill Switch</td><td align="center">✅</td><td>Switch; the bar icon warns when it blocks the internet</td></tr>
<tr><td>Find devices on the local network</td><td align="center">✅</td><td>Switch on the Settings tab</td></tr>
<tr><td>Post-quantum encryption</td><td align="center">✅</td><td>Switch on the Settings tab</td></tr>
<tr><td>Use custom DNS</td><td align="center">⬜</td><td><a href="https://github.com/imurashka/omarchy-nordvpn/issues/19">#19</a></td></tr>
<tr><td>Firewall</td><td align="center">⬜</td><td><a href="https://github.com/imurashka/omarchy-nordvpn/issues/19">#19</a></td></tr>
<tr><td>Firewall mark</td><td align="center">⬜</td><td><a href="https://github.com/imurashka/omarchy-nordvpn/issues/19">#19</a></td></tr>
<tr><td>Traffic routing</td><td align="center">⬜</td><td><a href="https://github.com/imurashka/omarchy-nordvpn/issues/19">#19</a></td></tr>
<tr><td>Ignore ARP requests</td><td align="center">⬜</td><td><a href="https://github.com/imurashka/omarchy-nordvpn/issues/19">#19</a></td></tr>
<tr><td>Encrypted Client Hello</td><td align="center">⬜</td><td><a href="https://github.com/imurashka/omarchy-nordvpn/issues/19">#19</a></td></tr>
<tr><td>Allowlist ports and subnets</td><td align="center">⬜</td><td><a href="https://github.com/imurashka/omarchy-nordvpn/issues/58">#58</a></td></tr>
<tr><td colspan="3"><b>Meshnet and file sharing</b></td></tr>
<tr><td>Turn Meshnet on or off</td><td align="center">⬜</td><td><a href="https://github.com/imurashka/omarchy-nordvpn/issues/59">#59</a></td></tr>
<tr><td>Manage Meshnet devices and permissions</td><td align="center">⬜</td><td><a href="https://github.com/imurashka/omarchy-nordvpn/issues/59">#59</a></td></tr>
<tr><td>Manage Meshnet invitations</td><td align="center">⬜</td><td><a href="https://github.com/imurashka/omarchy-nordvpn/issues/59">#59</a></td></tr>
<tr><td>Share files</td><td align="center">⬜</td><td><a href="https://github.com/imurashka/omarchy-nordvpn/issues/59">#59</a></td></tr>
<tr><td colspan="3"><b>Extras</b></td></tr>
<tr><td>Rate the last connection</td><td align="center">⬜</td><td><a href="https://github.com/imurashka/omarchy-nordvpn/issues/60">#60</a></td></tr>
<tr><td>Collect diagnostics</td><td align="center">⬜</td><td><a href="https://github.com/imurashka/omarchy-nordvpn/issues/61">#61</a></td></tr>
</table>

<details>
<summary><b>More screenshots</b>: every state, and four of the 50 languages</summary>
<br>

![Four NordVPN panels: Quick connect when off, Cancel while connecting, Resume now while paused, and the sign-in card when signed out][states]

![NordVPN panels in German, Russian, Japanese and Arabic, the Arabic one laid out from right to left][languages]

</details>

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

[hero]: https://raw.githubusercontent.com/imurashka/omarchy-nordvpn/preview/readme-assets/hero.png
[stats]: https://raw.githubusercontent.com/imurashka/omarchy-nordvpn/preview/readme-assets/stats.png
[states]: https://raw.githubusercontent.com/imurashka/omarchy-nordvpn/preview/readme-assets/states.png
[languages]: https://raw.githubusercontent.com/imurashka/omarchy-nordvpn/preview/readme-assets/languages.png
