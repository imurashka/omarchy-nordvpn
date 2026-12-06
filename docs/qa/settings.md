# Settings

The Settings tab: seven switches, the protocol and the account, in this order. A switch runs `nordvpn set <name> on|off`, and its state is read back from `nordvpn settings`, so a switch shows what the client has, not what was clicked. The keys are in [keys.md](keys.md).

## The switches

| ID | P | Run | Case | Expected |
|---|---|---|---|---|
| SET-01 | 1 | sandbox | Open the Settings tab | In order: Kill Switch, Auto-connect, LAN discovery, Threat Protection, Post-quantum encryption, Notifications, Tray icon, Protocol, Account. Each switch shows the value `nordvpn settings` prints |
| SET-02 | 1 | sandbox | Each switch's lines | Kill Switch `Block the internet whenever the VPN is down`; LAN discovery `Reach printers, TVs and computers at home while connected`; Threat Protection `Block scam and phishing sites and most ads`; Post-quantum encryption `NordLynx only; off for dedicated IP and Meshnet`; Notifications `NordVPN's own messages on connect and disconnect`; Tray icon `NordVPN's icon in the tray, beside this one`. Each is true of what the client does (see [research: what nordvpn 6.1.1 does for every command the panel runs](https://github.com/imurashka/omarchy-nordvpn/issues/55)) |
| SET-03 | 1 | sandbox, bar | Click Kill Switch (off) | Runs `nordvpn set killswitch on`; the switch turns on after the settings are read again; the line the CLI prints shows for 3.5 s |
| SET-04 | 1 | bar | Kill Switch on; disconnect | The head says `Kill Switch is blocking the internet`, the bar icon is urgent, the map's accent turns urgent; a web page does not load |
| SET-05 | 1 | bar | SET-04, then connect | The tunnel comes up; nothing is blocked; the icon is the connected shield |
| SET-06 | 2 | sandbox, bar | Click LAN discovery, Threat Protection, Notifications, Tray icon in turn | Each runs `nordvpn set lan-discovery`, `protection`, `notify`, `tray` with `on` or `off`, the opposite of what it shows; each switch follows. `set lan-discovery` to the value it already has exits 1 (`LAN discovery is already set to ...`): the panel must not show that as a failure |
| SET-07 | 2 | bar | Tray icon on | NordVPN's own icon shows in the tray; off hides it |
| SET-08 | 2 | bar | Threat Protection on while connected | `nordvpn settings` prints it enabled; the switch is on |
| SET-09 | 1 | sandbox, bar | Protocol NordLynx; click Post-quantum encryption | Runs `nordvpn set post-quantum on`; the switch turns on |
| SET-10 | 2 | sandbox, bar | Protocol OpenVPN UDP or NordWhisper | `nordvpn settings` prints no `Post-quantum VPN` line, so the switch shows off; clicking it shows `Post-quantum encryption is not compatible with OpenVPN UDP. Switch to NordLynx to use this encryption.` in the message line |
| SET-11 | 2 | sandbox | A `set` fails (the CLI exits 1) | Its first line shows in the urgent color; the switch stays as the client has it |
| SET-12 | 2 | sandbox | `nordvpn settings` cannot be read (daemon just stopped) | The switches keep their last values; the panel turns to the daemon-down state (ST-12) |
| SET-13 | 2 | sandbox | Click two switches fast | The second click does nothing while the first `set` runs (one command at a time) |
| SET-14 | 3 | sandbox | Switches while the settings were never read (the first second after the shell starts) | The switches show off until read; a click in that moment turns the setting on even if it already was. Known limit |

## Auto-connect

| ID | P | Run | Case | Expected |
|---|---|---|---|---|
| SET-20 | 1 | sandbox | Auto-connect off; last place used Poland | Line: `Off · turning it on picks Poland` |
| SET-21 | 1 | sandbox, bar | SET-20; click Auto-connect | Runs `nordvpn set autoconnect on pl`; the line says `At startup, to Poland`. The release client prints only `Auto-connect: enabled` in `nordvpn settings`, never the target, so the line must not claim `the fastest server` when it cannot know |
| SET-22 | 2 | sandbox, bar | Last place used New York; turn Auto-connect on | Runs `nordvpn set autoconnect on United_States New_York`; the line says New York, United States |
| SET-23 | 2 | sandbox, bar | Last place used Double VPN; turn Auto-connect on | Runs `nordvpn set autoconnect on Double_VPN`, or what the client takes for a group; the line names Double VPN |
| SET-24 | 2 | sandbox | Last place used the fastest server; turn on | Runs `nordvpn set autoconnect on`; line `At startup, to the fastest server` |
| SET-25 | 1 | sandbox, bar | Auto-connect on; click it | Runs `nordvpn set autoconnect off`; the line goes back to `Off · turning it on picks …` |
| SET-26 | 1 | bar | Auto-connect on to Poland; reboot | The client connects to Poland at startup; the bar icon shows it |

## Protocol

| ID | P | Run | Case | Expected |
|---|---|---|---|---|
| SET-30 | 1 | sandbox | Protocol card | Four buttons `NordLynx`, `UDP`, `TCP`, `Whisper`; the one in use selected. Their tooltips: `NordLynx: WireGuard, the fastest`, `OpenVPN over UDP`, `OpenVPN over TCP, for networks that block UDP`, `NordWhisper, for networks that block VPNs` |
| SET-31 | 1 | sandbox, bar | Click `TCP` | Runs `nordvpn set protocol openvpn_tcp`; the selected button and the protocol beside the title follow; the groups are read again |
| SET-32 | 1 | bar | Connected; switch the protocol | The client keeps the tunnel on the old protocol and prints `You are connected to the VPN. Please reconnect to apply the setting.`; the panel shows that line and the head stays true to `nordvpn status`; `Reconnect` applies it |
| SET-33 | 2 | sandbox | Click the protocol already in use | Nothing breaks: either nothing runs, or the client's "already set" line shows briefly |

## Account

| ID | P | Run | Case | Expected |
|---|---|---|---|---|
| SET-40 | 1 | sandbox | Signed in | Card `Account`, line `Subscription: Active until Aug 14, 2027` (the text `nordvpn account` prints after `Subscription:`), a `Sign out` button. The email is never shown |
| SET-41 | 2 | sandbox | `nordvpn account` prints no subscription line | `Subscription unknown` |
| SET-42 | 2 | bar | An expired subscription | `Subscription: Inactive` |
| SET-43 | 1 | sandbox | Click `Sign out` | The confirm dialog (KEY-130); nothing runs before a yes |
| SET-44 | 3 | sandbox | A subscription text with `%1` in it | Shown as is, not filled |
