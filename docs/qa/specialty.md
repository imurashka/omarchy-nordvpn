# Specialty servers

The Specialty tab lists the server groups `nordvpn groups` prints, a card each, and a card connects through its group with `nordvpn connect <group>`. The facts below are those of nordvpn-linux 6.1.1, from [research: what nordvpn 6.1.1 does for every command the panel runs](https://github.com/imurashka/omarchy-nordvpn/issues/55); the group lists come from Nord's live server list and can change without a new client.

| Protocol | Groups `nordvpn groups` prints |
|---|---|
| NordLynx, OpenVPN UDP, OpenVPN TCP | `Dedicated_IP Double_VPN Onion_Over_VPN Standard_VPN_Servers Dedicated_Server` |
| NordWhisper | `Obfuscated Standard_VPN_Servers Dedicated_Server` |

P2P is no longer a group (every server allows it; `nordvpn connect p2p` fails with `P2P group is no longer available. All servers now support P2P.`). The old OpenVPN `Obfuscated_Servers` are gone, and there is no `obfuscate` setting.

| Group | What it does | What the user should see |
|---|---|---|
| Double VPN | Traffic goes through two servers in two countries; sites see the second server's address | The head shows both flags, entry then exit, and the exit place; `nordvpn status` prints `Group: Double VPN` |
| Onion over VPN | The VPN server sends the traffic on into Tor, so `.onion` sites open in an ordinary browser | Connected as usual; `Group: Onion Over VPN`; the card is current |
| Obfuscated (NordWhisper only) | Hides that the traffic is a VPN, for networks that block VPNs | `Group: Obfuscated`; the card is current |
| Dedicated IP | An address only this account uses; a paid add-on | Without it: `You don't have a dedicated IP subscription...` |
| Standard VPN servers | Ordinary servers | Connected as usual. The client prints no `Group` line for it |
| Dedicated server | A server for this account; needs NordLynx and post-quantum off | The client prints no `Group` line for it |

`nordvpn status` prints the `Group` line only while connected and only when the group was named in the connect command, and only for the four groups above that have one.

## The tab

| ID | P | Run | Case | Expected |
|---|---|---|---|---|
| SPC-05 | 1 | sandbox, bar | Protocol NordLynx | The five NordLynx groups of the table above |
| SPC-06 | 1 | bar | Switch the protocol to NordWhisper in Settings, open Specialty | The list follows at once (the groups are read again after `set protocol`): Obfuscated, Standard VPN Servers, Dedicated Server |
| SPC-07 | 2 | bar | Switch to OpenVPN UDP, then TCP, then back to NordLynx | The list follows each time |

## Double VPN

| ID | P | Run | Case | Expected |
|---|---|---|---|---|
| SPC-20 | 1 | bar | State `off`; click Double VPN | Runs `nordvpn connect Double_VPN`. The head shows `Connecting to Double VPN…`, then both flags and the exit place with the server number |
| SPC-22 | 1 | sandbox, bar | Connected through Double VPN; click its card | Disconnects |
| SPC-25 | 1 | sandbox, bar | Connected through Double VPN; `Reconnect` | Connects through Double VPN again (ACT-13) |
| SPC-26 | 2 | bar | Protocol NordWhisper; click a Double VPN favorite | The client's error (`The specified server is not available at the moment or does not support your connection settings.`) shows in the message line; the head goes back to `Not protected` |
| SPC-27 | 3 | bar | Connect from a terminal to a Double VPN server by name (`nordvpn connect uk-nl10`) | Both flags in the head (the server name holds both countries); the Double VPN card is not current (no `Group` line) |

## Onion over VPN, Obfuscated, Dedicated IP, Standard, Dedicated server

| ID | P | Run | Case | Expected |
|---|---|---|---|---|
| SPC-30 | 2 | bar | Click Onion Over VPN | Connects; the head shows the server's place; the card is current; a second click disconnects |
| SPC-31 | 1 | bar | Protocol NordWhisper; click Obfuscated | Connects; the card is current |
| SPC-33 | 2 | bar | An account without the Dedicated IP add-on; click Dedicated IP | The client's text (`You don't have a dedicated IP subscription...`) shows in the message line; the panel goes back to the state before; nothing stays pulsing |
| SPC-34 | 2 | bar | Click Standard VPN Servers | Connects like Quick connect; the card is current while connected through it, though the client prints no `Group` line for it |
| SPC-36 | 3 | bar | Post-quantum on; click Dedicated Server | The client's refusal shows in plain words |
