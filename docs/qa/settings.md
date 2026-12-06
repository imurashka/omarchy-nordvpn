# Settings

The Settings tab: seven switches, the protocol and the account, in this order. A switch runs `nordvpn set <name> on|off`, and its state is read back from `nordvpn settings`, so a switch shows what the client has, not what was clicked. The keys are in [keys.md](keys.md).

## The switches

| ID | P | Run | Case | Expected |
|---|---|---|---|---|
| SET-03 | 1 | sandbox, bar | Click Kill Switch (off) | Runs `nordvpn set killswitch on`; the switch turns on after the settings are read again; the line the CLI prints shows for 3.5 s |
| SET-04 | 1 | bar | Kill Switch on; disconnect | The head says `Kill Switch is blocking the internet`, the bar icon is urgent, the map's accent turns urgent; a web page does not load |
| SET-05 | 1 | bar | SET-04, then connect | The tunnel comes up; nothing is blocked; the icon is the connected shield |
| SET-06 | 2 | sandbox, bar | Click LAN discovery, Threat Protection, Notifications, Tray icon in turn | Each runs `nordvpn set lan-discovery`, `protection`, `notify`, `tray` with `on` or `off`, the opposite of what it shows; each switch follows. `set lan-discovery` to the value it already has exits 1 (`LAN discovery is already set to ...`): the panel must not show that as a failure |
| SET-07 | 2 | bar | Tray icon on | NordVPN's own icon shows in the tray; off hides it |
| SET-08 | 2 | bar | Threat Protection on while connected | `nordvpn settings` prints it enabled; the switch is on |
| SET-09 | 1 | sandbox, bar | Protocol NordLynx; click Post-quantum encryption | Runs `nordvpn set post-quantum on`; the switch turns on |
| SET-10 | 2 | sandbox, bar | Protocol OpenVPN UDP or NordWhisper | `nordvpn settings` prints no `Post-quantum VPN` line, so the switch shows off; clicking it shows `Post-quantum encryption is not compatible with OpenVPN UDP. Switch to NordLynx to use this encryption.` in the message line |

## Auto-connect

| ID | P | Run | Case | Expected |
|---|---|---|---|---|
| SET-21 | 1 | sandbox, bar | SET-20; click Auto-connect | Runs `nordvpn set autoconnect on pl`; the line says `At startup, to Poland`. The release client prints only `Auto-connect: enabled` in `nordvpn settings`, never the target, so the line must not claim `the fastest server` when it cannot know |
| SET-22 | 2 | sandbox, bar | Last place used New York; turn Auto-connect on | Runs `nordvpn set autoconnect on United_States New_York`; the line says New York, United States |
| SET-23 | 2 | sandbox, bar | Last place used Double VPN; turn Auto-connect on | Runs `nordvpn set autoconnect on Double_VPN`, or what the client takes for a group; the line names Double VPN |
| SET-25 | 1 | sandbox, bar | Auto-connect on; click it | Runs `nordvpn set autoconnect off`; the line goes back to `Off · turning it on picks …` |
| SET-26 | 1 | bar | Auto-connect on to Poland; reboot | The client connects to Poland at startup; the bar icon shows it |

## Protocol

| ID | P | Run | Case | Expected |
|---|---|---|---|---|
| SET-31 | 1 | sandbox, bar | Click `TCP` | Runs `nordvpn set protocol openvpn_tcp`; the selected button and the protocol beside the title follow; the groups are read again |
| SET-32 | 1 | bar | Connected; switch the protocol | The client keeps the tunnel on the old protocol and prints `You are connected to the VPN. Please reconnect to apply the setting.`; the panel shows that line and the head stays true to `nordvpn status`; `Reconnect` applies it |

## Account

| ID | P | Run | Case | Expected |
|---|---|---|---|---|
| SET-42 | 2 | bar | An expired subscription | `Subscription: Inactive` |
