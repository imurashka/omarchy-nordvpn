# NordVPN features

Every feature of the NordVPN Linux client 6.2.1 and whether the panel has it. NordVPN lists the commands in [How to install the NordVPN app on Linux](https://support.nordvpn.com/hc/en-us/articles/20196094470929-How-to-install-the-NordVPN-app-on-Linux-distributions), and `man nordvpn` explains each one. `nordvpn gui`, which only opens NordVPN's own app, `nordvpn version` and `nordvpn help` have no row.

This file is the one list. CI draws it as the features picture of the README and counts it for the numbers card (`.github/ci/features-card.mjs`): a Yes row counts as one, a Partly row as half, a Not yet row as zero. When the panel gets a feature, change its status here in the same PR. Each `##` area is one block of the picture; the picture splits the areas into two columns in this order, so keep the two halves about the same length.

## Connecting

| Feature | Command | Status | Notes |
|---|---|---|---|
| Connect to the recommended server | `nordvpn connect` | Yes | **Quick connect**, a right click on the bar icon, or **Fastest server** on Favorites and Locations |
| Connect to a country | `nordvpn connect <country>` | Yes | Locations tab or search: by name, ISO code (`UK` finds `GB`) or translated name |
| Connect to a city | `nordvpn connect <country> <city>` | Yes | Open a country with `→` or its arrow |
| Connect to a server group | `nordvpn connect <group>` | Yes | Specialty tab: Double VPN, Onion Over VPN, Dedicated IP and more |
| Disconnect | `nordvpn disconnect` | Yes | **Disconnect**, or a right click on the bar icon |
| Browse countries | `nordvpn countries` | Yes | Flags and server counts |
| Browse cities | `nordvpn cities` | Yes | Under each country |
| Browse server groups | `nordvpn groups` | Yes | Each group with a line on what it is for |
| View connection status | `nordvpn status` | Yes | On the panel; the host name of the server, post-quantum encryption and ECH when you hold the pointer on the shield in the bar or on the line with the place |
| Connect to a specific server | `nordvpn connect <server>` | Yes | Search for `#277`, `pl277` or `Poland 277` |
| Connect to a group in a country | `nordvpn connect --group <group> <country>` | Yes | Open Double VPN, Onion Over VPN or Obfuscated on the Specialty tab with `→` or its arrow; also a city there, and for Double VPN the entry country |

## Pause and resume

| Feature | Command | Status | Notes |
|---|---|---|---|
| Pause for 5 minutes to 1 hour | `nordvpn pause <time>` | Yes | 5, 15, 30 or 60 minutes; the last pick stays lit |
| Resume before the pause ends | `nordvpn connect` | Yes | **Resume now** |
| Pause for 24 hours | `nordvpn pause 24h` | Yes | The last of the five lengths |

## Account

| Feature | Command | Status | Notes |
|---|---|---|---|
| Log in | `nordvpn login` | Yes | From the panel, with no terminal of its own: in the browser (NordVPN's small window may show when the browser hands the login back) |
| Log out | `nordvpn logout` | Yes | Asks first, then runs in the background with no terminal; it disconnects the VPN |
| View account details | `nordvpn account` | Yes | Settings: the email, the subscription (Manage opens your subscriptions in Nord Account), and on the page **Account details** the date of the account, Dedicated IP, Dedicated Server, MFA and the terms |
| Log in with a token, or revoke it | `nordvpn login --token` | Partly | The logged-out panel takes a pasted access token; a token is revoked in Nord Account: after a logout by token, the panel says that it still works |
| Create an account | `nordvpn register` | Not yet | [#151](https://github.com/imurashka/omarchy-nordvpn/issues/151) |

## Extras

| Feature | Command | Status | Notes |
|---|---|---|---|
| Rate the last connection | `nordvpn rate` | Not yet | [#60](https://github.com/imurashka/omarchy-nordvpn/issues/60) |
| Collect diagnostics | `nordvpn diagnostics` | Not yet | [#61](https://github.com/imurashka/omarchy-nordvpn/issues/61) |

## Settings

| Feature | Command | Status | Notes |
|---|---|---|---|
| Connect at startup | `nordvpn set autoconnect` | Yes | Settings tab: the switch, and **Auto-connect to** for the fastest server, a country, a city or a server group, also one in a country or a city. The command does not print the saved place, so the panel names it only when you have just chosen it |
| NordVPN notifications | `nordvpn set notify` | Yes | Settings, **General** |
| NordVPN tray icon | `nordvpn set tray` | Yes | Settings, **General** |
| VPN protocol | `nordvpn set protocol` | Yes | NordLynx, OpenVPN over UDP or TCP, NordWhisper; asks before it reconnects the VPN |
| View current settings | `nordvpn settings` | Yes | All but Meshnet, which belongs to its own switch ([#59](https://github.com/imurashka/omarchy-nordvpn/issues/59)) |
| Analytics | `nordvpn set analytics` | Yes | Settings, **General**, "App performance data"; asked in the panel before the first login |
| Restore default settings | `nordvpn set defaults` | Yes | Settings, **General**, **Restore**; Kill Switch, App performance data and the login stay |

## Network and security

| Feature | Command | Status | Notes |
|---|---|---|---|
| Real-time protection | `nordvpn set protection` | Yes | Settings tab; asks before NordVPN removes your own DNS servers |
| Kill Switch | `nordvpn set killswitch` | Yes | Settings tab; the bar icon warns when it blocks the internet; logged out, the login can turn it off and on again |
| Find devices on the local network | `nordvpn set lan-discovery` | Yes | Settings, **Security and privacy**; asks before NordVPN removes private subnets from the allowlist |
| Post-quantum encryption | `nordvpn set post-quantum` | Yes | Settings, **Security and privacy**; NordLynx only |
| Custom DNS | `nordvpn set dns` | Yes | Settings, **Security and privacy**, **Custom DNS**; up to three IPv4 servers; asks before NordVPN turns Real-time protection off |
| Firewall | `nordvpn set firewall` | Yes | Settings, **Security and privacy**; Kill Switch needs it |
| Firewall mark | `nordvpn set fwmark` | Yes | Settings, **Security and privacy**; a new mark works after a restart of NordVPN's service, which the panel asks for and does not do |
| Traffic routing | `nordvpn set routing` | Yes | Settings, **Security and privacy**, "Route traffic through the VPN"; the bar icon and the panel warn while the VPN is connected with it off |
| Ignore ARP requests | `nordvpn set arp-ignore` | Yes | Settings, **Security and privacy** |
| Encrypted Client Hello | `nordvpn set ech` | Yes | Settings, **Security and privacy**; NordWhisper only |
| Allowlist ports and subnets | `nordvpn allowlist` | Yes | Settings, **Security and privacy**, **Allowlist**; ports, port ranges and subnets; asks before a subnet deletes those inside it |

## Meshnet and file sharing

Left out of the work on Network and security (the maintainer, 2026-12-24). [#59](https://github.com/imurashka/omarchy-nordvpn/issues/59) has all of it, the on/off switch too.

| Feature | Command | Status | Notes |
|---|---|---|---|
| Turn Meshnet on or off | `nordvpn set meshnet` | Not yet | [#59](https://github.com/imurashka/omarchy-nordvpn/issues/59) |
| Meshnet devices and permissions | `nordvpn meshnet peer` | Not yet | [#59](https://github.com/imurashka/omarchy-nordvpn/issues/59) |
| Meshnet invitations | `nordvpn meshnet invite` | Not yet | [#59](https://github.com/imurashka/omarchy-nordvpn/issues/59) |
| Share files | `nordvpn fileshare` | Not yet | [#59](https://github.com/imurashka/omarchy-nordvpn/issues/59) |
