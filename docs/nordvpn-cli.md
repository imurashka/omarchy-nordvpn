# What the NordVPN CLI does

What NordVPN CLI 6.2.1 (`nordvpn-bin`) prints and does for every command the panel runs: the texts a parser or [tools/fake-nordvpn.sh](../tools/fake-nordvpn.sh) matches, the exit codes (rc), the times a time limit depends on, what happens when two commands meet, and what a user sees while the daemon does not answer. Recorded on 2026-12-23 against the real client and Nord Account, signed in with an access token; the [network settings](#network-settings) and the [allowlist](#allowlist) on 2026-12-24, [a server by its name](#a-server-by-its-name), [the place of auto-connect](#the-place-of-auto-connect) and [the public API](#nordvpns-public-api) on 2026-12-29. Each command ran with no terminal and stdin `/dev/null`, unless said otherwise: the panel keeps the stdin of `login` open (see [the consent question](#the-consent-question)).

How each fact was found:

- **No mark**: seen on 6.2.1.
- **(6.1.1)**: seen on 6.1.1 on 2026-12-08 or 2026-12-09, and not again on 6.2.1. The code behind these does the same at both tags.
- **(source)**: read in the source at tag `6.2.1` of [nordvpn-linux](https://github.com/NordSecurity/nordvpn-linux/tree/6.2.1) (`cli/`, `client/`, `daemon/`, `networker/`, `core/`, `config/`; NordVPN's app is `gui/`, its tray icon `tray/`), not seen.

The fake must print what this page says; where it does not, [the fake's deviations](#the-fakes-deviations) say so.

Every week CI compares this page with the client of the day and names what changed ([tests/README.md](../tests/README.md#the-weekly-run)). It runs the client signed out, so it sees no sign-in that works and no connect, and of the times only the 20 s of a daemon that hangs.

## What 6.2 changed

- The consent question has new words ([below](#the-consent-question)).
- Post-quantum encryption is on in a new installation and after `set defaults`. An update from 6.1.1 keeps the user's value (source).
- `connect Dedicated_Server` with post-quantum on has a text of its own.
- On a terminal, the line about a new version names it: `NordVPN <version> is available.` and a link to the changes. Without a terminal nothing is printed (source), so the panel meets it only at [the login with a token](#login---token-token).

Everything else on this page that was compared with 6.1.1 is the same.

## Rules for every command

- Every message goes to **stdout**, errors too. stderr stays empty.
- Exit code 0 on success, 1 on every error, `You're already logged in.` included. **The exit code does not say what is true now**: these print a sentence and exit 0 although nothing happened: a second `connect` while one runs, a cancelled `connect`, `set killswitch` with the firewall off, `set firewall off` with Kill Switch on. And `set lan-discovery` with the value it already has exits 1. `login --token` prints nothing and exits 0 when NordVPN's API answers with HTTP 500, and nobody is signed in (source). Read `status` and `settings` after a command.
- Without a terminal: no colour, no spinner. With one: a spinner (`\r-\r  \r`), green or red text, `\e[0m` at the end.
- Most commands answer in 0.03-0.1 s. The daemon ends a connect after 30 s, and what [waits for that connect](#when-two-commands-meet) waits as long. A daemon that does not answer at all gives an error [after 20 s](#when-the-daemon-does-not-answer). The daemon waits 15 s for each answer of NordVPN's API (source), so without the API [a login with a token](#login---token-token) takes 15 s and [`account`](#account) 30 s. There is no other time limit.
- A problem with the daemon comes before every other check, in 0.01-0.05 s, rc 1. The service stopped:

  ```
  Couldn't find /run/nordvpn/nordvpnd.sock. To fix the issue, you may need to reinstall the app.
  The NordVPN background service isn't running. Execute the "systemctl enable --now nordvpnd" command with root privileges to start the background service. If you're using NordVPN in an environment without systemd (a container, for example), use the "/etc/init.d/nordvpn start" command.
  ```

  User not in the `nordvpn` group:

  ```
  Permission denied. Please grant necessary permissions before using the application by executing the following commands:

  sudo groupadd nordvpn
  sudo usermod -aG nordvpn $USER

  After doing so, reboot your device afterwards for this to take an effect.
  ```

  What each command prints while the daemon stops, starts or hangs is in [When the daemon does not answer](#when-the-daemon-does-not-answer).

## `status`

One line while disconnected (`Status: Disconnected`) or connecting (`Status: Connecting`: no place, no server). Paused has two, except in [its last moment](#pause):

```
Status: Paused
Pause time left: 04:58
```

Connected:

```
Status: Connected
Server: Poland #277
Hostname: pl277.nordvpn.com
IP: 187.15.162.116
Country: Poland
City: Warsaw
Protocol: NordLynx
Post-quantum VPN: Disabled
Transfer: 15.61 MiB received, 16.41 MiB sent
Uptime: 44 minutes 57 seconds
```

- `Protocol:` is `NordLynx`, `OpenVPN (UDP)`, `OpenVPN (TCP)` or `NordWhisper`, in `status`, `settings` and every sentence.
- `Post-quantum VPN:` shows with every protocol. Both lines tell about the tunnel that is up, not about the settings: after a `set` they keep the old value until the next connect.
- `ECH: Enabled` or `Disabled` shows with NordWhisper, after `Post-quantum VPN:`; `Transfer:` only once it is not zero (source).
- `Uptime:` leaves out what is zero, has the singular for 1 and starts with years, weeks or days when there are some: `1 week 2 days 5 seconds`. `Pause time left:` has three parts from an hour up: `23:59:58` (both source).
- `Group:` is Double VPN, Onion Over VPN, Dedicated IP or Obfuscated (the name for `connect`, with spaces), and it is the group that was **asked for** last, not the group of the server (source: `client/status.go`, `RequestedConnParams` in `daemon/rpc_connect.go`):
  - A connect to a server by its name has no `Group:` line, also when the server is a Double VPN one (seen with `connect se-nl18`), an Onion Over VPN or a dedicated IP one (source). `connect --group Double_VPN se-nl18` goes to the same server and has the line.
  - A refused `connect` leaves the VPN up but changes the line: after a refused `connect pl99999` a Double VPN connection has no line any more, and after a refused `connect Dedicated_IP` an ordinary connection says `Group: Dedicated IP` (source).
  - `Standard_VPN_Servers` and `Dedicated_Server` never have the line. A dedicated server is the only one with no `Hostname:` line (source).
- The server's own name says two of the groups: "United Kingdom - Netherlands #10" (`uk-nl10`) is Double VPN, "Switzerland Onion #2" (`ch-onion2`) is Onion Over VPN. So it was for all 141 and 5 of them in Nord's public API on 2026-12-23. The 1543 dedicated IP servers there have ordinary names; only the API tells them apart (group 9).
- `Country:` and `City:` of a Double VPN server are its exit, the place sites see: Netherlands and Amsterdam for "Sweden - Netherlands #18". The entry is only in the server's name.
- It answers at once also while a connect runs.

## `settings`

rc 0, 0.03-0.1 s. A fresh install, before any command:

```
Protocol: NordLynx
Firewall: enabled
Firewall Mark: 0xe1f1
Routing: enabled
User Consent: undefined
Kill Switch: disabled
Real-time protection: disabled
Notify: enabled
Tray: enabled
Auto-connect: disabled
Meshnet: disabled
DNS: disabled
LAN Discovery: disabled
Post-quantum VPN: enabled
ARP Ignore: enabled
```

- `User Consent: enabled|disabled|undefined` is always line 5. The daemon keeps consent as undefined, granted or denied.
- `Post-quantum VPN:` shows only with NordLynx, `ECH: enabled` only with NordWhisper, before `ARP Ignore:`; `Allowlisted ports:` and `Allowlisted subnets:` only when not empty.
- With DNS servers of the user's own (three at most, IPv4 only) and subnets on the allowlist, these lines say so; the subnets come last, each after a tab:

  ```
  DNS: 1.1.1.1, 8.8.8.8
  Allowlisted subnets:
  	8.8.8.0/24
  	192.168.1.0/24
  ```

- Ports on the [allowlist](#allowlist) come before the subnets. Neighbours with the same protocols are one range, and the lines are padded to the longest port:

  ```
  Allowlisted ports:
             22 (UDP|TCP)
             80 (UDP)
    3000 - 3010 (UDP|TCP)
    3011 - 3020 (TCP)
  ```

- The place of auto-connect is not printed: `Auto-connect country:`, `city:` and `group:` exist only in NordVPN's development builds (source). The daemon has it, and NordVPN's app reads it there (`auto_connect_data` in the answer of its call `Settings`).

**The price of a poll**, 60 calls of each, one after another, connected: `settings` took 58 ms (the longest 89 ms), `status` 66 ms (76 ms). One call costs about 8-10 ms of processor time in the command and 6 ms in the daemon.

## `connect`

`nordvpn connect [<country>|<code>|<city>|<group>|<server>|<country> <city>]`. Success, rc 0:

```
Connecting to Germany #1689 (de1689.nordvpn.com)
You are connected to Germany #1689 (de1689.nordvpn.com)!
```

The first line comes after 0.12-0.22 s, when the server is chosen. The whole command took 0.3-0.6 s with NordLynx (post-quantum on or off), 1.5-1.6 s with OpenVPN and 0.7 s with NordWhisper. Two of six connects with post-quantum on took 8.4 s: the exchange of the post-quantum keys timed out after 8 s (the log of the daemon), and then the connect went through.

- With no place it asks NordVPN for the recommended server. That can be another country: once it was the United States from Europe.
- The place where the VPN already is connects again, mostly to another server of it: the daemon takes one of the ten best at random ([below](#nordvpns-public-api)).
- `connect --group <group> <country> [<city>]` connects to a group in one place: `connect --group Double_VPN Netherlands` went to "Switzerland - Netherlands #17", and with `Amsterdam` too it stayed there on another server. NordVPN's app sends the same for a country or a city under a specialty server, and its Reconnect sends the group, the country and the city of the last request again, or only the name when it was for a server (source).
  - `Double_VPN` and `Onion_Over_VPN` have servers in few places (12 cities and 3 on 2026-12-23, API). Another place is refused as "not available". The place of a Double VPN server is where it ends.
  - `Obfuscated` with NordWhisper takes every place: it is the ordinary servers over that protocol.
  - `Dedicated_IP` and `Dedicated_Server` come from the account and ignore the place. With several dedicated IPs the daemon takes one at random.

| `connect` ... | Output | rc |
|---|---|---|
| the servers do not answer, or the network drops the protocol | the `Connecting to` line, then after 30 s `We couldn't connect you to the VPN. Please check your internet connection and try again. If the issue persists, contact our customer support.` | 1, 30.1-30.2 s |
| a second one while a connect runs | `Connecting to NordVPN is already in progress.` | **0** |
| signed out | `You're not logged in.` | 1 |
| an unknown place | `The specified server does not exist.` | 1 |
| an unknown server, or a group the protocol does not have (Double VPN with NordWhisper) | `The specified server is not available at the moment or does not support your connection settings.` | 1 |
| `--group` with an unknown group | `The specified group does not exist.` | 1 |
| `P2P` | `P2P group is no longer available. All servers now support P2P.` | 1 |
| `Dedicated_IP`, no subscription | `You don’t have a dedicated IP subscription. To get a personal IP address, continue in the browser: ` and a link on the next line | 1 |
| `Dedicated_Server`, no subscription, NordLynx, post-quantum off | `Get a server that's exclusively yours. [...] To get a personal dedicated server, continue in the browser: ` and a link | 1 |
| `Dedicated_Server`, post-quantum on | `Post-quantum encryption is not compatible with Dedicated Server.` | 1 |
| `Dedicated_Server`, another protocol | `Connection to Dedicated Server requires NordLynx protocol.` | 1 |
| too many in a short time | [below](#too-many-connects) | 1 |

These refusals take 0.05-0.13 s and leave a VPN that is up as it is. The two links hold a pass for the user's Nord Account when the daemon has one (`trusted_pass_token=`, source), and so does the link of an expired subscription: never show or log them.

Two more refusals that the parser knows, rc 1 (source): `Your account has expired. Renew your subscription now to continue enjoying the ultimate privacy and security with NordVPN. ` and a link on the same line, and for a dedicated IP with no server picked `Please select the preferred server location for your dedicated IP in Nord Account.`

### A server by its name

A server's name is the first part of its host name: `pl277`, `se-nl18`. Seen on 2026-12-29 with NordLynx and post-quantum on, unless the state says something else.

| State | Command | Output | rc |
|---|---|---|---|
| any | `connect pl277`, an ordinary server | `Connecting to Poland #277 (pl277.nordvpn.com)` and on the next line `You are connected to Poland #277 (pl277.nordvpn.com)!` | 0 |
| connected to `pl277` | `connect pl277` | `Connecting to Poland #277 (pl277.nordvpn.com)` and on the next line `You are connected to Poland #277 (pl277.nordvpn.com)!` | 0 |
| any | `connect se-nl18`, a Double VPN server | `Connecting to [...]` and on the next line `You are connected to [...]!`, both with "Sweden - Netherlands #18 (se-nl18.nordvpn.com)" | 0 |
| any | `connect --group Double_VPN se-nl18` | `Connecting to [...]` and on the next line `You are connected to [...]!`, as without the group | 0 |
| any | `connect pl99999`, no such server | `The specified server is not available at the moment or does not support your connection settings.` | 1 |
| NordWhisper | `connect se-nl18` or `connect de678`, which do not have it | `The specified server is not available at the moment or does not support your connection settings.` | 1 |
| NordLynx, no subscription for a dedicated IP | `connect de678`, a dedicated IP server | `You don’t have a dedicated IP subscription. To get a personal IP address, continue in the browser: ` and a link on the next line | 1 |
| any | `connect "Poland #277"` | `The specified server does not exist.` | 1 |

- With NordWhisper `connect nl1304` prints the same two lines, and `status` has no `Group:` line either; after `connect --group Obfuscated nl amsterdam` it says `Group: Obfuscated`.
- **The server in use connects again**: the tunnel goes down and comes up to the same server in 0.4 s, and `Uptime:` starts again. The client never says that it is connected there already.
- **A refusal leaves a VPN that is up on its server**, and takes 0.06-0.16 s. All of them come before the `Connecting to` line. Only the `Group:` line can [go](#status).
- **A refusal ends a pause**: paused, `connect pl99999` printed its sentence, `status` said `Disconnected`, and the VPN stayed off.
- One sentence stands for a server that does not exist, one that is offline (source) and one the protocol does not have. Only the [public API](#nordvpns-public-api) tells them apart.
- A name is two letters, maybe a dash and more letters, and a number, in any case (source: `daemon/serverpicker/tag.go`). What does not look like one is taken for a place, so it "does not exist".
- The daemon looks a name up in its own list of servers, which it renews about every hour, and then asks the API whether the server is online now (source). A server newer than the list is refused.
- `--group` with a name is not checked: an ordinary server with `--group Double_VPN` connects, and `status` calls it Double VPN (source).

### Too many connects

NordVPN's servers count the connects of an account. When there are too many, a connect prints its `Connecting to` line and then, after 0.3-1.7 s, rc 1:

```
Too many connection attempts. Wait a while before trying again. Retrying now can make the waiting period longer. If the issue persists, check our help guide for other possible causes: https://support.nordvpn.com/hc/en-us/articles/47181405478417-I-get-the-Session-Limit-Reached-error-on-NordVPN?utm_medium=app&utm_source=nordvpn-linux-cli&utm_campaign=ens_error-session_limit&nm=app&ns=nordvpn-linux-cli&nc=ens_error-session_limit.
```

NordVPN's [help page](https://support.nordvpn.com/hc/en-us/articles/47181405478417) says: at most three sessions within 10 minutes; stop, wait 10 minutes, try once. In the test seven connects within 25 seconds passed and the eighth was refused; ten minutes later connects worked again. Auto-connect meets the limit too and goes on trying by itself. With NordWhisper there is no such text: the connect fails after its 30 s.

A program must not connect again by itself after an error, and must not turn one press into several connects.

## Cancel a connect

SIGINT to the running `nordvpn connect` cancels it, rc 0, 0.1-0.15 s after the signal:

```
Connecting to Germany #1675 (de1675.nordvpn.com)
Connection to Germany #1675 (de1675.nordvpn.com) canceled.
```

**A switch has no way back.** The VPN that was up goes down as soon as the new connect starts. After a cancel, and after a connect that failed, `status` says `Disconnected`: the old VPN does not come back. While a switch finds no way through, the computer has no internet, up to 30 s; a cancel brings it back at once. From `Disconnected` the internet stays during such a connect.

- **A SIGINT in the first 0.1 s can be lost.** At 10 ms it ended the command before it asked for anything (killed by the signal, nothing connected). At 40-60 ms the command took the signal, the daemon had no connect to cancel yet, and the connect went on as if nothing had come; a second SIGINT later cancelled it. At 100 ms the first one worked, once the server was chosen. So send it again while the command still runs.
- SIGTERM and SIGKILL end the command only. The daemon goes on connecting: `status` says `Connecting`, a new `connect` says that one is already in progress.
- Only the command that started the connect can cancel it. For a connect from another program there is `disconnect`, which waits for its end.

## `disconnect`

| State | Output | rc |
|---|---|---|
| connected | `You are disconnected from NordVPN.` | 0, 0.1-0.3 s |
| connected, every fifth time since the daemon started | the same, and on the next line `How satisfied are you with your VPN connection? Rate from 1 (very dissatisfied) to 5 (very satisfied). Type 'nordvpn rate [1-5]'` | 0 |
| paused | `Pause canceled. You are disconnected from the VPN.` | 0 |
| disconnected, signed out too | `You are not connected to NordVPN.` | 0 |
| a connect runs | [waits](#when-two-commands-meet) | 0 |

## `pause`

`pause 5m|15m|30m|1h|24h`. The VPN goes down and comes back by itself.

| State | Output | rc |
|---|---|---|
| connected | `Connection paused for 5m.` | 0, 0.2 s |
| disconnected, or paused already | `You are not connected to the VPN.` | 1 |
| no duration or another one | `Provide a <duration> argument to specify how long you want to pause your connection.` and on the next line `Available durations are 5m, 15m, 30m, 1h, and 24h. For example: nordvpn pause 15m.` | 1 |

- A pause cannot be made longer or shorter: a second `pause` is refused.
- With Kill Switch on, the computer has **no internet** during the pause.
- **A refused `connect` ends the pause**, one to a server's name too. Paused, `connect Nowhere` printed `The specified server does not exist.`, `status` said `Disconnected`, and the VPN does not come back by itself. Any `connect` drops the timer before it looks at the place (source).
- `connect` with no place ends the pause too, and goes to the recommended server, not to the one that was paused (source).
- At its end the VPN comes back by itself, to the same place on another server (Poland #1277 before the pause, #1280 after it). After `connect pl277` or `connect --group Double_VPN nl-uk21` it comes back to that same server (2026-12-29). While the computer sleeps the time of a pause stands still: 3 and a half minutes were left before four hours of sleep, and after it the VPN came back 3 and a half minutes later (2026-12-29). `status`, asked every second through 5 minutes, went from `Pause time left: 00:01` to one answer with `Status: Paused` alone, with no time line, and then to `Connected`. It never said `Connecting` or `Disconnected`.
- **The daemon tries once** (`daemon/reconnection_scheduler.go`). Seen with the ports of the servers blocked: after the one `Status: Paused` with no time line, `status` said `Connecting` for 31 s and then `Disconnected`, as after a disconnect, never `Disconnected` before `Connecting`. No command says that it failed, and with `notify` on and `tray` off no notification came. By the source, NordVPN's app opens a window: "It didn't work this time", "We couldn't connect you to the VPN. Please check your internet connection and try again. If the issue persists, contact our customer support." The tray icon sends the same sentence, after "Connect error: ", as a notification, only while both `notify` and `tray` are on.
- `disconnect`, `logout` and `set defaults` end the pause at once, and so does a restart of the daemon, which forgets it: no try, no message (source).

## `set`

Each `set` takes 0.04-0.14 s; signed out too, except `set autoconnect`, `on` and `off` (`You're not logged in.`, rc 1). On is `1 true enable enabled on`, off is `0 false disable disabled off`, in any case.

| `set` ... | A new value, rc 0 | The value it has |
|---|---|---|
| `killswitch` | `Kill Switch has been successfully set to 'enabled'.` | `Kill Switch is already set to 'enabled'.` rc 0 |
| `autoconnect on [<place>]` | `Auto-connect has been successfully set to 'enabled'.` | the same: it saves the place |
| `autoconnect off` | `Auto-connect has been successfully set to 'disabled'.` | `Auto-connect is already set to 'disabled'.` rc 0 |
| `lan-discovery` | `LAN Discovery has been successfully set to 'disabled'.` | `LAN discovery is already set to disabled.` **rc 1** |
| `protection` | `Real-time protection has been successfully set to 'disabled'.` | ``Real-time protection is already set to `disabled`.`` rc 0 |
| `post-quantum` | `Post-quantum VPN has been successfully set to 'enabled'.` | `Post-quantum VPN is already set to 'enabled'.` rc 0 |
| `protocol` | `VPN Protocol has been successfully set to 'OpenVPN (UDP)'.` | `VPN Protocol is already set to 'NordLynx'.` rc 0 |
| `notify` | `Notifications are set to 'disabled' successfully.` | `Notifications are already set to 'disabled'.` rc 0 |
| `tray` | `Tray set to 'enabled' successfully.` | `Tray is already set to 'enabled'.` rc 0 |
| `firewall` | `Firewall has been successfully set to 'disabled'.` | `Firewall is already set to 'disabled'.` rc 0 |
| `analytics` | [below](#set-analytics-onoff) | |

- While connected, a new protocol or post-quantum value prints a second line, `You're connected to the VPN. Please reconnect to apply the setting.` The tunnel stays as it is. Paused or disconnected, there is no second line.
- `set killswitch on` or `off` with `Firewall: disabled` prints `Firewall must be enabled to use 'Kill Switch'.`, changes nothing and exits **0**.
- `notify` needs `Tray: enabled` (source: `cmd/norduser/main.go`, `tray/notifications.go`): the program of the tray icon sends the alerts on connect and disconnect, and with the tray off it does not watch the connection. `set notify` takes a value all the same.
- A value it does not know: `The command you entered is not valid. Run 'nordvpn set <name> --help' to view available options.` rc 1. A name it does not know: `Command '<name>' doesn't exist.` rc 1.

### The place of auto-connect

`set autoconnect on [<place>]` takes a country, a city, a group, and a group in a country or a city, written as for `connect`. It takes no server. Seen on 2026-12-29; what was saved was read from the daemon after each command, as `settings` [does not show it](#settings).

| State | Command | Output | rc |
|---|---|---|---|
| NordLynx | `set autoconnect on --group Double_VPN nl` | `Auto-connect has been successfully set to 'enabled'.` | 0 |
| NordLynx | `set autoconnect on --group Double_VPN nl amsterdam` | `Auto-connect has been successfully set to 'enabled'.` | 0 |
| NordWhisper | `set autoconnect on --group Obfuscated nl` | `Auto-connect has been successfully set to 'enabled'.` | 0 |
| any | `set autoconnect on pl277`, any server's name | `Auto-connect to a specific server is no longer supported. Use a country, city, or server group instead.` | 1 |
| any | `set autoconnect on --group Double_VPN se-nl18` | `Auto-connect to a specific server is no longer supported. Use a country, city, or server group instead.` | 1 |
| any | `set autoconnect on Nowhere`, an unknown place | `The specified server does not exist.` | 1 |
| any | `set autoconnect on --group Nope nl` | `The specified group does not exist.` | 1 |
| NordLynx | `set autoconnect on --group Double_VPN pl`, where the group has no server | `The specified server is not available at the moment or does not support your connection settings.` | 1 |
| NordLynx | `set autoconnect on --group Obfuscated nl` | `The specified server is not available at the moment or does not support your connection settings.` | 1 |
| NordWhisper | `set autoconnect on --group Double_VPN nl` | `The specified server is not available at the moment or does not support your connection settings.` | 1 |
| no subscription for a dedicated IP | `set autoconnect on --group Dedicated_IP nl` | `You don’t have a dedicated IP subscription. To get a personal IP address, continue in the browser: ` and a link on the next line | 1 |
| auto-connect to Double VPN in the Netherlands, post-quantum off | `set protocol nordwhisper` | `NordWhisper is not available with your current auto-connect settings. Set auto-connect to a different location or turn it off, then try again.` | 1 |
| auto-connect to Obfuscated in the Netherlands, NordWhisper | `set protocol nordlynx` | `NordLynx is not available with your current auto-connect settings. Set auto-connect to a different location or turn it off, then try again.` | 1 |

- **The daemon saves the group, the country and the city.** `nl` and `Netherlands` save the same. `--group Onion_Over_VPN se` and `se stockholm`, and `--group Double_VPN us new_york` were taken too.
- **After a refusal the old place stays**, and auto-connect stays on.
- `on` with no place saves no place, and auto-connect goes to the recommended server (source). `off` forgets the place.
- The name of a server is refused before anything else: also a name that does not exist, a dedicated IP server's, and signed out (source).
- The command asks the API for a server and connects nowhere, 0.1-0.2 s. A VPN that is up stays as it is.

### The protocol and post-quantum encryption

The daemon refuses both ways round and changes nothing; the same connected, paused and disconnected.

| State | Command | Output | rc |
|---|---|---|---|
| post-quantum on | `set protocol openvpn_udp` | `This setting is not compatible with post-quantum encryption. To use OpenVPN (UDP), turn off post-quantum encryption first.` | 1 |
| post-quantum on | `set protocol openvpn_tcp` | the same with `OpenVPN (TCP)` | 1 |
| post-quantum on | `set protocol nordwhisper` | the same with `NordWhisper` | 1 |
| OpenVPN or NordWhisper | `set post-quantum on` | `Post-quantum encryption is not compatible with OpenVPN (UDP). Switch to NordLynx to use this encryption.`, with the name of the protocol | 1 |
| OpenVPN or NordWhisper | `set post-quantum off` | `Post-quantum VPN is already set to 'disabled'.` | 0 |
| post-quantum on | `set autoconnect on Dedicated_Server` | `Post-quantum encryption is not compatible with Dedicated Server.` | 1 |
| auto-connect to a place the new protocol does not have (`Onion_Over_VPN`) | `set protocol nordwhisper` | `NordWhisper is not available with your current auto-connect settings. Set auto-connect to a different location or turn it off, then try again.` | 1 |
| Meshnet on (source) | `set post-quantum on` | `The post-quantum VPN and Meshnet can't run at the same time. Please turn off one feature to use the other.` | 1 |

`groups` follows the protocol, not post-quantum: `Dedicated_IP Double_VPN Onion_Over_VPN Standard_VPN_Servers Dedicated_Server` with NordLynx and both OpenVPN; `Obfuscated Standard_VPN_Servers Dedicated_Server` with NordWhisper. So `Dedicated_Server` is listed where it cannot be used.

### What a switch deletes

Two switches delete something of the user's when they go on. The daemon does not ask; the command says it in a line before the usual one. NordVPN's app asks first (source).

| State | Command | Output | rc |
|---|---|---|---|
| DNS servers of the user's own | `set protection on` | `Disabling DNS.` and on the next line `Real-time protection has been successfully set to 'enabled'.` | 0 |
| private subnets on the allowlist | `set lan-discovery on` | `Turning on local network discovery will remove your private subnets from the allowlist.` and on the next line `LAN Discovery has been successfully set to 'enabled'.` | 0 |

- `DNS:` is `disabled` afterwards. Off again, the servers do not come back.
- The subnets that go are those whose address is in `10.0.0.0/8`, `172.16.0.0/12`, `192.168.0.0/16` or `169.254.0.0/16` (link-local); the others and the ports stay. NordVPN's app does not ask when only a link-local subnet goes (source).
- The other way round, `set dns` turns Real-time protection off (`Turning off Real-time protection` before the usual line), and with LAN discovery on a private subnet is refused. A wide subnet deletes the [subnets it covers](#allowlist).
- `set autoconnect off` forgets its place, and `on` replaces it; neither the command nor the app says so (the app: source). No other switch deletes a value of the user's; a change from NordWhisper to another protocol puts ECH that is on back to NordVPN's default, and leaves ECH that is off ([below](#set-ech)). `set defaults` deletes all of them.

### `set defaults`

Success prints `Settings were successfully restored to defaults.` rc 0, 0.08 s with no VPN and 0.17 s connected. A connected VPN goes down, with no word about it. The settings are then those of [a fresh install](#settings), so post-quantum is **on**, with three things kept: Kill Switch, the sign-in and the analytics consent. The client's list of recent connections is cleared (source). All the [network settings](#network-settings) are reset and the allowlist is empty; a new firewall mark still needs the restart of the daemon, also the one that this command puts back (source).

`--off-killswitch` also turns Kill Switch off, `--logout` also signs out (source). A setting the network could not apply prints `Some default settings could not be applied. ...` with rc 1 (source).

## Network settings

Six `set` commands and [`allowlist`](#allowlist), all recorded on 2026-12-24.

- They say the same with the VPN up, paused and off, and a value that is set with no VPN is used at the next connect. Only `set ech` has a [second line](#set-ech) while connected.
- **They work at once** on a VPN that is up, except `fwmark` (after a restart of the daemon) and `ech` (at the next connect).
- `status` never says anything about them, except ECH.
- A command with no value (or with one too many, source): `The command you entered has an incorrect number of arguments. Run 'nordvpn set <name> --help' to view available options.` rc 1.

What a connected VPN does with the firewall and the routing on or off, the same with NordLynx, OpenVPN (UDP) and NordWhisper (both off was not tried with OpenVPN, the allowlist only with NordLynx). `status` says `Connected` in all four:

| Firewall | Routing | The traffic | The allowlist |
|---|---|---|---|
| on | on | through the VPN | subnets and ports go past the VPN |
| off | on | through the VPN | subnets go past it, ports do **not** |
| on | off | **none: the computer has no internet** | subnets and ports go past the VPN, the only ones that work |
| off | off | **past the VPN: sites see the real address** | makes no difference |

- With routing off the tunnel is up and nothing is sent into it. The rules of the firewall then drop what does not go into the tunnel, so with the firewall on, as NordVPN has it by default, nothing gets out.
- With no VPN, paused too, neither setting changes the traffic: it goes out as it always does, as long as Kill Switch is off.

### `set dns`

| State | Command | Output | rc |
|---|---|---|---|
| any | `set dns 1.1.1.1 1.0.0.1` | `DNS has been successfully set to '1.1.1.1, 1.0.0.1'.` | 0 |
| any | `set dns off` | `DNS has been successfully set to 'disabled'.` | 0 |
| Real-time protection on | `set dns 9.9.9.9` | `Turning off Real-time protection` and on the next line `DNS has been successfully set to '9.9.9.9'.` | 0 |
| the same servers, in any order | `set dns 1.0.0.1 1.1.1.1` | `DNS is already set to 1.0.0.1, 1.1.1.1.` | 1 |
| no servers | `set dns off` | `DNS is already set to disabled.` | 1 |
| any | `set dns 1.1.1.1 1.0.0.1 9.9.9.9 8.8.8.8` | `You can add up to 3 DNS addresses only.` | 1 |
| any | `set dns 2606:4700:4700::1111` | `The provided IP address is invalid.` | 1 |

- The command takes the whole list and replaces the one before. The order stays as given; the same servers in another order change nothing.
- Also invalid: `abc`, `1.1.1`, `01.1.1.1`, `1.1.1.1,8.8.8.8`, `on`. The client takes the same server twice, `0.0.0.0` and `127.0.0.1`.
- Off again, Real-time protection does not come back.

**Who answers**, asked with names that say which server looked them up (`whoami.akamai.net`, `o-o.myaddr.l.google.com`), over NordLynx in the Netherlands and in Poland (NextDNS, Level3, Verisign, Yandex and DNS4EU in Poland only):

| The server | Who answers while the VPN is up |
|---|---|
| Cloudflare, Google, Quad9, OpenDNS, AdGuard, NextDNS | the server itself |
| CleanBrowsing, Control D, DNS.Watch, Level3, Verisign, Yandex, DNS4EU | **NordVPN's own DNS** |
| every other public address that was tried, also one with no DNS server on it (`192.0.2.53`) | **NordVPN's own DNS** |
| a private address (`192.168.1.1`) | nobody: no name is found |

- It looks as if NordVPN answers port 53 in the tunnel itself for all but a few well-known servers. Nothing says so: `settings` and the system's resolver show the server that was set. CleanBrowsing's family filter blocked a site with no VPN and not through the tunnel. So an answer does not prove that the chosen server gave it.
- To see who answers: `resolvectl query --cache=no on.quad9.net` gives another address when Quad9 answers than when any other server does, and `resolvectl query --cache=no -t TXT o-o.myaddr.l.google.com` gives the address of the server that asked Google.
- **A private address** is blocked by the firewall's rules for port 53. It worked with the firewall off, and with it on only with port 53 on the allowlist **and** either LAN discovery on or its subnet on the allowlist. LAN discovery alone or the subnet alone did not help. Measure these cases again before relying on them: in [nordvpn-linux#501](https://github.com/NordSecurity/nordvpn-linux/issues/501) (3.18.4), with port 53 and the subnet allowed, a query sent straight to the server worked and the system's own lookups did not. Use a name that only the private server knows, with `resolvectl query --cache=no`.

### `set firewall`

The texts are in [`set`](#set), the refusal while Kill Switch is on in [Kill Switch](#kill-switch), the traffic [above](#network-settings).

- Off, NordVPN's rules (`table inet nordvpn` of nftables) are gone at once; on, they are back at once. With no VPN and no Kill Switch there are no rules either way.
- Off, nothing blocks what goes past the tunnel, and the ports on the allowlist do nothing.

### `set fwmark`

| State | Command | Output | rc |
|---|---|---|---|
| any | `set fwmark 0x1234` | ``Restart the daemon to apply this setting. For example, use the command `sudo systemctl restart nordvpnd` on systemd distributions.`` and on the next line `Firewall Mark has been successfully set to '0x1234'.` | 0 |
| the same mark | `set fwmark 0x1234` | `Firewall Mark is already set to '0x1234'.` | 0 |
| any | `set fwmark 0xzz` | `Strconv.ParseUint: parsing "zz": invalid syntax.` | 1 |
| any | `set fwmark 0` | `Strconv.ParseUint: parsing "": invalid syntax.` | 1 |
| any | `set fwmark 0x100000000` | `Strconv.ParseUint: parsing "100000000": value out of range.` | 1 |

- **The number is always read as hex**, with `0x` or without: `4660` is saved as `0x4660`. The message repeats what was typed; `settings` prints small letters and no leading zeros (`0x00ab` is `0xab`). `0X1234` is refused. The largest is `0xffffffff`; zero cannot be set.
- `settings` shows the new mark at once. The daemon keeps the old one, also through a new connect, until it restarts; the VPN works all the time. After the restart its rules carry the new mark, and a connect worked with it.
- The daemon does not say which mark it uses, and set back to the old value it asks for a restart again.

### `set routing`

| State | Command | Output | rc |
|---|---|---|---|
| on | `set routing off` | `Routing has been successfully set to 'disabled'.` | 0 |
| off | `set routing on` | `Routing has been successfully set to 'enabled'.` | 0 |
| off | `set routing off` | `Routing is already set to 'disabled'.` | 0 |
| Meshnet on (source) | `set routing off` | `Routing is currently used by Meshnet. Disable it first.` | 0 |

- What it does to a connected VPN is [above](#network-settings). `connect` with routing off says `You are connected to ...!`, as always.
- **On again does not always bring the internet back.** When the daemon started with routing off (a restart of the computer) and connected, `set routing on` left the computer with no internet: the tunnel sent its own packets into itself, gigabytes in seconds, while `status` said `Connected`. Off and on again did not help. A connect does, also over the VPN that is up, and so does `disconnect` (tried twice; whether a reconnect to the same server is enough was not told apart). The daemon puts the route into the wrong table then (source: `TableID` in `daemon/routes/`). When the daemon started with routing on, `set routing on` brings the traffic back at once.

### `set arp-ignore`

| State | Command | Output | rc |
|---|---|---|---|
| on | `set arp-ignore off` | `You’ve turned off arp-ignore. This is an advanced privacy setting and should only be off if your network setup requires ARP responses.` and on the next line `ARP ignore set to 'disabled' successfully.` | 0 |
| off | `set arp-ignore on` | `ARP ignore set to 'enabled' successfully.` | 0 |
| on | `set arp-ignore on` | `ARP ignore is already set to 'enabled'.` | 0 |

It sets `net.ipv4.conf.all.arp_ignore` of the system to 1 while the VPN is up, and puts the old value back on `off`, `pause` and `disconnect`. Where the system has 1 itself, as Omarchy sets it (`/etc/sysctl.d/90-omarchy-arp.conf`), the switch changes nothing.

### `set ech`

| State | Command | Output | rc |
|---|---|---|---|
| NordWhisper | `set ech off` | `ECH has been successfully set to 'disabled'.` | 0 |
| NordWhisper, connected | `set ech off` | `ECH has been successfully set to 'disabled'.` and on the next line `You're connected to the VPN. Please reconnect to apply the setting.` | 0 |
| NordWhisper, the same value | `set ech on` | `ECH is already set to 'enabled'.` | 0 |
| NordLynx or OpenVPN | `set ech on` or `off` | `ECH is only available for the NordWhisper protocol. To turn it on, switch to NordWhisper first.` | 1 |
| NordWhisper, turned off by NordVPN for everybody (source) | `set ech on` or `off` | `ECH is currently unavailable for all connections.` | 1 |

- `nordvpn set --help` lists `ech` with NordWhisper only, and so does `settings` its line.
- `ECH:` in `status` tells about the tunnel that is up: after a `set` it keeps the old value until the next connect.
- **A change of protocol** keeps the choice: ECH that was off is off again when NordWhisper is back. ECH that was on goes to NordVPN's default, which was on.

## `allowlist`

| State | Command | Output | rc |
|---|---|---|---|
| any | `allowlist add port 53 protocol TCP` | `Port 53 (TCP) has been successfully added to the allowlist.` | 0 |
| on the list | `allowlist add port 53 protocol TCP` | `Port 53 (TCP) is already on the allowlist.` | 1 |
| any | `allowlist add port 0` | `Port 0 value is out of range [1 - 65535].` | 1 |
| any | `allowlist add ports 3000 3010 protocol TCP` | `Ports 3000 - 3010 (TCP) have been successfully added to the allowlist.` | 0 |
| any | `allowlist add ports 5000 4000` | `Ports 5000 - 4000 value is out of range [1 - 65535].` | 1 |
| on the list | `allowlist remove port 53 protocol TCP` | `Port 53 (TCP) has been deleted from the allowlist.` | 0 |
| not on the list | `allowlist remove port 53 protocol TCP` | `Port 53 (TCP) is not on the allowlist.` | 1 |
| on the list | `allowlist remove ports 3000 3010 protocol TCP` | `Ports 3000 - 3010 (TCP) have been deleted from the allowlist.` | 0 |
| one of them is not on the list | `allowlist remove ports 3000 3010 protocol TCP` | `Ports 3000 - 3010 (TCP) are not on the allowlist.` | 1 |
| any | `allowlist add subnet 192.0.2.0/24` | `Subnet 192.0.2.0/24 has been successfully added to the allowlist.` | 0 |
| on the list, or inside a subnet of the list | `allowlist add subnet 192.0.2.0/24` | `Subnet 192.0.2.0/24 is already on the allowlist.` | 1 |
| any | `allowlist add subnet 11.0.0.0/8` | `Adding this subnet range may be unsafe. The subnet range you entered is too large and may allow unprotected traffic to enter or leave your device.` and on the next line `Subnet 11.0.0.0/8 has been successfully added to the allowlist.` | 0 |
| LAN discovery on | `allowlist add subnet 192.168.55.0/24` | `Allowlisting a private subnet is not available while local network discovery is turned on.` | 1 |
| any | `allowlist add subnet abc` | `The command you entered is not valid. Run 'nordvpn allowlist add subnet --help' to view available options.` | 1 |
| on the list | `allowlist remove subnet 192.0.2.0/24` | `Subnet 192.0.2.0/24 has been deleted from the allowlist.` | 0 |
| not on the list | `allowlist remove subnet 192.0.2.0/24` | `Subnet 192.0.2.0/24 is not on the allowlist.` | 1 |
| any, an empty list too | `allowlist remove all` | `All ports and subnets have been deleted from the allowlist.` | 0 |

Ports:

- With no `protocol` it is both, and the text says `(UDP|TCP)`. The protocol is in capitals: `udp` and `SCTP` get the `is not valid` line, and so does a port that is not a number.
- `add port` with no protocol is refused as "already on the allowlist" when one of the two is there, and the other is **not** added. `remove port` with no protocol is refused when one of the two is missing, and removes nothing.
- `add ports` never says "already": a range that is on the list, whole or in part, is a success.
- The daemon keeps single ports, not ranges, and `settings` puts neighbours with the same protocols together. So a range can come back in pieces, `remove ports 3004 3006` cuts a hole in one, and `add ports 4000 4000` is one port. A line of `settings` can be removed as it stands, with its protocol.
- **A port is one of this computer**, not of the site: with 443 on the list a web page still went through the VPN, and a connection **from** local port 40000 went past it. By the source, the port then also takes connections from outside.

Subnets:

- IPv4 only, always with `/<bits>`: `198.51.100.7` alone is not valid, `198.51.100.7/32` is.
- The text stays as typed. `192.0.2.77/24` is saved so, counts as the same range for "already", and is removed only by the same text.
- The warning about a large range comes for `/8` and wider, `0.0.0.0/0` too, and the range is added all the same. `/9` has no warning.
- With LAN discovery on, `remove subnet` of a private one prints nothing and exits 0.

**A range that covers subnets of the list** asks, on a line with no end:

```
The range you are trying to add includes previously allowed subnets. To prevent conflicts, we'll delete the redundant ones. Do you want to remove overlapping subnets? [Y/n]
```

Only a first letter `n` or `N` is a no: nothing changes, nothing more is printed, rc 0. Anything else is a **yes**, a closed stdin too: the covered subnets are gone, the range is added, and its success text follows the question on the same line. So a program with no terminal deletes them with no question.

**Two at once lose one.** Of an `add port` and an `add subnet` that waited together behind a connect, both said success and only the subnet was on the list afterwards: each saves the whole list as it was when the command came.

## NordVPN's public API

What `https://api.nordvpn.com/v1/servers` says about servers and groups, with no sign-in. The command `nordvpn` does not say where a group has servers, and the daemon asks the same API. Measured on 2026-12-29; the numbers change.

**The list**, `/v1/servers?limit=0&fields[servers.name]&fields[...]`: every server in one answer, 6756 of them, in about half a second. The name, the host name, the groups, the technologies, the country code and the city are 51 KB on the wire and 1.7 MB of JSON; with `specifications` 54 KB and 2.3 MB. The answer holds only the fields that were asked for, and a field that does not exist is left out with no error.

| Field | What it says |
|---|---|
| `name`, `hostname` | "Sweden - Netherlands #18", `se-nl18.nordvpn.com`; no two servers share one. The part before the first dot is the name for `connect` |
| `status` | `online` for all 6756; the daemon asks for these alone, with `filters[servers.status]=online` |
| `groups[].id` | 1 Double VPN (141 servers), 3 Onion Over VPN (5), 9 Dedicated IP (1543), 11 Standard VPN servers (5010); the others are regions and P2P |
| `technologies[].id` | 35 NordLynx, 3 OpenVPN (UDP), 5 OpenVPN (TCP), 51 NordWhisper. With `technologies[].pivot.status` it says whether the server has it now |
| `locations[0].country`, `.city` | `code`, `name` and `id`. One place for each server; for Double VPN it is the exit |
| `specifications[]` with the identifier `entry_location_country_code` | the entry of a Double VPN server, as `SE`. All 141 have it, and it always is the country in the host name, where `GB` is `uk` |

- **57 of them are no VPN servers**: `socks-nl1.nordvpn.com` and the like, with technology 7 and in none of the four groups. The daemon's own list had exactly the other 6699.
- Every server but these has NordLynx and both OpenVPN. NordWhisper is missing on all Double VPN, Onion Over VPN and dedicated IP servers and on 28 ordinary ones, in Australia and Japan.
- **Obfuscated is no group of the API.** It is group 11 with technology 51, and so the daemon asks for it.
- `filters[servers.name]=Poland #277` gives that one server, or `[]` when there is none; the panel reads its `load` this way. A filter by the host name is ignored.

**The recommendations**, `/v1/servers/recommendations?limit=100&filters[servers_groups]=1&filters[country_id]=153&filters[servers_technologies]=35`: the servers of a group in a country (or `filters[country_city_id]`) with a technology, 0.2 s. The ids of the countries and cities are those of `/v1/servers/countries`.

- **Nothing to give is an empty list**, `[]` with HTTP 200: a country or a city where the group has no server (Double VPN in Poland), an unknown country or city, an unknown technology, a technology the group does not have (Double VPN with 51), group 100 (the daemon's own number for Obfuscated).
- **A filter it does not understand is ignored**, also with HTTP 200: `filters[servers_groups]=abc` gave ordinary servers, an empty `filters[country_id]=` gave the servers of no filter, and a filter by the entry, the name or the host name changed nothing. So check that each server of the answer is what was asked for.
- **`limit` is how many of the best come back, and their order is random.** Asked six times each, `limit=5` and `limit=10` gave the same servers every time, those with the lowest `load` in the city, in another order each time. The daemon asks for 10 and takes the first, so it takes one of the ten best at random.
- So with a high `limit` the first server is any server, not the best one: with `limit=100` Double VPN in the Netherlands gave all its 20, and the first had a load from 4 to 18 (the lowest was 3). And a low one can leave a pair out: of the ten best only one came in from Switzerland, of the five best none.
- With no `limit` there are 20 at most. `limit=0` gives all of Double VPN in a country, but of the ordinary ones in the United States 1375 of 1587. With no country it gives those of one country only: asked from the United Kingdom, its 660, where `limit=5000` gave 4408 in 69 countries (2026-12-30). `fields[...]` works as for the list: the 20 of Double VPN in the Netherlands are 9 KB with what the panel reads, and 54 KB without it.

## When two commands meet

A connect holds the daemon's network code until it ends: it succeeds, fails after 30 s, or is cancelled. What the others do meanwhile was measured with a connect that could not get through (the VPN servers' ports blocked), so it ran its 30 s:

| Sent while a connect runs | What happens |
|---|---|
| `status`, `settings`, `groups`, `account` | answer at once |
| another `connect` | refused at once: `Connecting to NordVPN is already in progress.`, rc 0. It is not queued |
| `set notify`, `tray`, `analytics`, `autoconnect` | done at once |
| `set protocol`, `set post-quantum` | saved at once: `settings` shows the new value. The command itself comes back only when the connect ends. The running connect keeps the old value |
| `set fwmark` | done at once |
| `set routing`, `set ech` | saved at once: `settings` shows the new value. The command itself comes back only when the connect ends |
| `set killswitch`, `lan-discovery`, `protection`, `dns`, `firewall`, `arp-ignore`, `allowlist` | wait. The value is saved, and `settings` shows it, only when the connect ends |
| `pause` | waits. After a connect that failed or was cancelled: `You are not connected to the VPN.`, rc 1. After one that got through it pauses the new VPN: `Connection paused for 5m.`, rc 0 |
| `disconnect` | waits. After a connect that failed or was cancelled: `You are not connected to NordVPN.`, rc 0. After one that got through it takes the new VPN down: `You are disconnected from NordVPN.` |
| `disconnect` in the first 0.1 s of a connect | comes back at once with `You are not connected to NordVPN.`, and the connect goes on |
| `logout` | waits, then signs out as always. `account` shows the user as signed in until then |
| `set defaults` | waits (source) |

- Everything that waits is let go at the same moment, in no fixed order. A cancel (SIGINT) frees it too: a `disconnect` that waited came back 0.13 s after the signal.
- **A command that waits is not taken back when it is stopped** (SIGTERM). `set lan-discovery off`, stopped after 1 s, was carried out when the connect ended. So after a time limit the change can still come: read `settings` and `status` again.
- With Kill Switch waiting behind a connect that then fails, the computer has no internet from that moment.
- **The checks are made before the wait.** `set firewall off` and `set killswitch on` that waited together both succeeded, although each is refused after the other: `settings` said `Firewall: disabled` and `Kill Switch: enabled`. Kill Switch cannot be turned off then until the firewall is on again.

## When the daemon does not answer

| The daemon | What a command prints | rc, time |
|---|---|---|
| stopped | `Couldn't find /run/nordvpn/nordvpnd.sock. ...` and `The NordVPN background service isn't running. ...`, every command the same | 1, 0.01 s |
| in the moment it stops (`systemctl stop` or `restart`, or a crash) | the text of a user without access, `Permission denied. Please grant necessary permissions ...`, although the user has access | 1, 0.01-0.7 s |
| dies while the command waits for it | `Error reading from server: EOF.`, after the lines that came before | 1 |
| starts | nothing; the answer comes after 0.2-0.5 s. While a restart waits for a connect to end, commands hang too: 5 s in the test | 0 |
| frozen (SIGSTOP) | nothing for 20 s, then `We couldn't reach System Daemon.` | 1, **20.03 s** |

- **A restart** (`systemctl restart`) took 0.3-0.8 s, and 5 s with a connect running. `status` goes from `Permission denied` for up to 0.7 s to `Disconnected`. After a **crash** (SIGKILL) systemd waits 5 s, so the socket is missing for about 5.2 s.
- The daemon forgets the connection: after any restart `status` says `Disconnected`, also when the VPN was up. With auto-connect on, it connects again by itself (`Connected` 0.6-0.8 s after the first answer); with it off, the user stays without a VPN.
- Auto-connect that fails tries again and again by itself, first after 5-10 s, then every 10-60 s, later up to every 10 minutes (source; the waits seen were 8, 41 and 47 s). `status` says `Connecting` during each try. Turning auto-connect off stops it.
- Kill Switch stays on through `restart` and a new start. `systemctl stop` turns its rules off until the daemon is back (source).
- `We couldn't reach System Daemon.` is the client's text for every failed ping that is neither a missing socket nor a refused access (source, `cli/cli_ping.go`). It does not say that the service is not running.
- **Frozen**, the VPN goes on: the internet worked, and `status` said the same place after the freeze. Every command asks the daemon for a sign of life first, so a command that is given up during the freeze is never carried out: a `connect`, a `disconnect` and a `set` stopped after 8 s changed nothing. A command that had already started before the freeze (a `connect`) waits longer than 20 s; a SIGINT sent to it in the freeze works once the daemon is back.

## `set analytics on|off`

The values are case-insensitive: on is `1 true enable enabled on`, off is `0 false disable disabled off`. `yes` and `no` are not values. No terminal needed, no question, signed in or out, 0.04-0.06 s.

| Before | Output | rc |
|---|---|---|
| undefined, either value | `Analytics has been successfully set to 'enabled'.` or `'disabled'.` | 0 |
| the other value | `Analytics has been successfully set to '<value>'.` | 0 |
| the same value | `Analytics is already set to '<value>'.` | 0 |
| any, a value not in the lists | `The command you entered is not valid. Run 'nordvpn set analytics --help' to view available options.` | 1 |
| any, two values | `The command you entered has an incorrect number of arguments. Run 'nordvpn set analytics --help' to view available options.` | 1 |

`set analytics` with no value always asks the consent question below. `logout` and `set defaults` keep consent. Only a new `/var/lib/nordvpn/data/settings.dat` (a fresh install) makes it undefined again. When the analytics library fails to start, `set analytics` prints nothing and exits 0 (source).

## The consent question

While consent is undefined, every `login` form (`login`, `login --callback`, `login --token`) and `register` asks it **first**, before any argument is read and before "already logged in". `account`, `status`, `connect`, `logout`, `settings` and `set` work as usual. The text ends with an empty line:

```
Before you log in, choose whether to help improve NordVPN.

NordVPN can collect limited app performance data, such as app stability and feature usage information. This helps us find issues faster and improve the Linux app.

This does not include your browsing activity. Your VPN traffic remains private regardless of your choice.

Privacy Policy: https://my.nordaccount.com/legal/privacy-policy/?utm_medium=app&utm_source=nordvpn-linux-cli&utm_campaign=settings_account-privacy_policy&nm=app&ns=nordvpn-linux-cli&nc=settings-privacy_policy

Allow limited app performance data collection?
  y - Yes, share limited app performance data
  n - No, send only the essential data, required for the app to work

```

Then the prompt, with no newline and no space after it: `Your choice: [y/n]`. `set analytics` with no value asks the same, with the first line `Choose whether to help improve NordVPN.`

6.1.1 asked in other words: the text began with `We value your privacy.` and ended with `Your browsing activities remain private, regardless of your choice.`, and the prompt was `Do you allow us to collect and use limited app performance data? (y/n)`.

- Each try reads stdin once and looks at the first character only: `y`/`Y` is yes, `n`/`N` is no (`yes`, `no`, `nope` pass). On a pipe, the rest of that read is thrown away.
- An answer prints the `set analytics` line right after the prompt, as the answer is not echoed: `Your choice: [y/n]Analytics has been successfully set to 'disabled'.` Then the command goes on as if consent had been set before; consent stays set even when the sign-in then fails.
- Anything else prints `Invalid response. Please answer with yes/no.` and the prompt again. **EOF counts as anything else, and the loop never ends**: with stdin `/dev/null` or a closed pipe, the line `Your choice: [y/n]Invalid response. Please answer with yes/no.` repeats without end, as fast as the reader takes it (17 MB in 1 s for a slow one; 6.1.1 reached 140 MB in 1 s). A program that runs `login` without a terminal must read `User Consent` first and never hand `login` a closed stdin.
- **An open stdin that never gets data makes it wait**, with no loop: each `login` form, `register` and `set analytics`, stdin a pipe kept open and never written, printed the text and the prompt and then nothing until it was stopped after 3 s. So does `login --token` in a terminal. The panel runs both this way and stops at the first line.
- Piping `y` or `n` in answers it at once, without a terminal.

**Region.** At start, with consent undefined, the daemon asks the Nord API for the country. In the US, Canada, Japan and Australia it grants consent at once, and no question is ever asked (source). Everywhere else (and on an API error, or with Kill Switch on) consent stays undefined. A user who was signed in then gets a **light logout**: the daemon signs them out with no message (`account` says `You're not logged in.`), keeps the other settings, and setting consent afterwards does not sign them back in. This is how a NordVPN update can leave a user signed out and asked for consent.

## `login` (browser) and `register`

| State | Output | rc | Time |
|---|---|---|---|
| signed out, Kill Switch on or off | `Continue in the browser: https://api.nordvpn.com/v1/users/oauth/login-redirect?attempt=<uuid v4>` | 0 | 0.22-0.26 s |
| signed in | `You're already logged in.` | 1 | 0.08 s |

- After about 40 calls in 25 minutes from one address NordVPN's API answered HTTP 429 for a while, and `login` printed `Something went wrong. Please try again. If the problem persists, contact our customer support.` rc 1.
- When NordVPN's API cannot be reached (source): `You’re offline.` and on the next line `We can’t run this action without an internet connection. Please check it and try again.`, with typographic apostrophes, rc 1. A login with a token [says something else](#login---token-token).
- Every call makes a new `attempt`. The CLI opens no browser and does not wait: it exits at once. Extra arguments are ignored.
- `register` is the same with the sign-up type: the same line, and its Continue link carries `action=signup` (6.1.1).
- In the browser (6.1.1), the URL leads to Nord Account's sign-in, then to the success page `https://nordaccount.com/product/nordvpn/login/success?exchange_token=<base64>&redirect_upon_open=1&return=1`. Its **Continue** link is `nordvpn://login?action=login&exchange_token=<base64, = as %3D>&status=done`.

## `login --callback <link>`

| Input | Output | rc |
|---|---|---|
| no argument | `Expected a url.` | 1 |
| a scheme other than `nordvpn` | `Expected a url with nordvpn scheme.` | 1 |
| a `nordvpn://` link without `exchange_token` | `The exchange token is missing. Please try logging in again. If the issue persists, contact our customer support.` | 1 |
| an unknown or used exchange token | `[Code 905159] Invalid exchange token: Bad Request.` | 1 |
| a real Continue link (6.1.1) | the Welcome text below; signed in | 0, 3.5 s |
| signed in, any link | `You're already logged in.` | 1 |

Only the scheme is checked: host and `action` are ignored. No terminal needed. With both `--callback` and `--token`, `--callback` wins.

## `login --token <token>`

| Input | Output | rc |
|---|---|---|
| no argument or `""` | `We couldn't prompt for a login token, because the command is not running in a terminal. For non-interactive mode, provide the token as an argument using the 'nordvpn login --token <TOKEN>' command.` | 1 |
| only spaces | `Token parameter value is missing.` | 1 |
| wrong, revoked or too long | `We couldn't log you in - the access token is not valid. Please check if you've entered the token correctly. If the issue persists, contact our customer support.` | 1, 0.25 s |
| valid (64 hex characters); spaces around it are trimmed | the Welcome text; signed in | 0, 0.65-0.8 s (2.3 s on 6.1.1) |
| signed in | `You're already logged in.` | 1 |

The same with Kill Switch on, which stays on. A token passes MFA. A second argument is ignored. The client also holds `Username or password is not correct. Please try again.` and `We couldn't log you in. Make sure your credentials are correct. If you have turned on MFA, log in using the 'nordvpn login' command.`, but the daemon never asks for them (source). Tokens are made on the Nord Account page `https://my.nordaccount.com/dashboard/nordvpn/access-tokens`, for 30 days or without an end; a new token does not replace older ones.

**With no token and stdin a terminal the client asks for it**, at a prompt that hides the answer: `Enter access token: `, with no newline after it. In its [source](https://github.com/NordSecurity/nordvpn-linux/blob/6.2.1/cli/cli_login.go#L106-L118) this is the secure way, and the token as an argument is only for "backwards compatibility". From a pipe it is refused, as the table says. Seen with a wrong and with a valid token in the terminal that util-linux's `script -qe -E never -c 'nordvpn login --token' /dev/null` makes, stdin and stdout pipes, as the panel runs it:

- It takes one line, prints none of it, ends the line of the prompt and goes on as in the table, with the same texts, codes and times. An empty line is "only spaces".
- What can end it before comes before the prompt: "already logged in", the consent question, a daemon that does not answer.
- **The echo**: the client prints the prompt first and turns the terminal's echo off a moment later. In a terminal with the echo on, a token that was sent early came back in the output. `-E never` has the echo off from the start, and nothing came back.
- **In a terminal** the texts have colours and the lines end with `\r\n`. A spinner runs in front of them while the daemon works (`\r-`, `\r  \r`); `DISABLE_TUI_LOADER=1` in the environment turns it off. With a newer version out, every command names it first: `NordVPN <version> is available.`, then `See what's changed: https://github.com/NordSecurity/nordvpn-linux/releases` (source).
- **How it stops**: the end of stdin (Ctrl+D) does not end the prompt. SIGKILL to `script` takes the terminal away, and the client ends at once. After SIGTERM `script` prints a line of its own, waits 2 s for the client and exits with 0.
- **No answer from NordVPN's API**: after 15 s `It's not you, it's us. We're having trouble reaching our servers. If the issue persists, please contact our customer support.` rc 1. The same, sooner, for any other error of the API but HTTP 401, which is the "not valid" of the table, and HTTP 500, which [prints nothing](#rules-for-every-command) (source).

The Welcome text of both `--callback` and `--token`:

```
Welcome to NordVPN! You can now connect to the VPN by using 'nordvpn connect'.

NOTE: By default, all users who are members of the 'nordvpn' group have permission to control the NordVPN application.
To limit access exclusively to the root user, remove all users from the 'nordvpn' group.
```

## `logout`

No question, no terminal. A connected VPN is disconnected first; until Nord's API has answered, `account` still shows the user as signed in (source). The settings stay: consent, Kill Switch, auto-connect and all others, also through the next `login`.

| State | Output | rc |
|---|---|---|
| signed in through the browser (6.1.1) | `You're logged out.` | 0, 0.7 s |
| signed in with a token, Kill Switch on or off | the three lines below | 0, 0.4 s |
| a token, `--revoke-token` (6.1.1) | `You are logged out. Access token revoked.` | 0 |
| a connect runs | the same, but only [when the connect ends](#when-two-commands-meet) | 0 |
| signed out | `You're not logged in.` | 1 |

```
You are logged out. Your access token is still valid and can be used to log in again.
To revoke it: log in with the same token, then run `nordvpn logout --revoke-token`
Manage tokens: https://my.nordaccount.com/dashboard/nordvpn/access-tokens
```

`login --help` says tokens are revoked at logout; only `--revoke-token` revokes.

A logout after a login in the browser needs NordVPN's API. When that fails, it prints `Please check your internet connection and try again.`, rc 1: the user stays signed in, but the VPN is down already (source).

## `account`

Signed out: `You're not logged in.` rc 1, 0.07 s. Signed in, rc 0, 0.6-0.9 s (1.1-1.4 s on 6.1.1); for a minute after that the daemon answers from memory in 0.08 s, with no internet too. Then it asks Nord's API again (source; seen as 0.55 s after 62 s). Signed out, it does not ask the API (source). When the API gives no answer, `account` prints `Something went wrong. Please try again. If the problem persists, contact our customer support.`, rc 1, after 30 s. The daemon does not keep that: the next `account` asks the API again and took 30 s too (seen with the daemon's calls to the API blocked and the plan known; with the API back the answer came in 0.6 s). Not seen (source: `daemon/rpc_account.go`): `We couldn't load your account data. Check your internet connection and try again. If the issue persists, please contact our customer support.`, rc 1, when it is the plan or the dedicated IP that the daemon cannot read. A good answer:

```
Account information
Email address: someone@example.com
Account created: Apr 15, 2026
Subscription: Active until Aug 14, 2027
Dedicated IP: Inactive
Dedicated Server: Inactive
Multi-factor authentication (MFA): Turned on

Terms of Service - https://my.nordaccount.com/legal/terms-of-service/?utm_medium=app&utm_source=nordvpn-linux-cli
Auto-renewal terms - https://my.nordaccount.com/legal/terms-of-service/subscription/?utm_medium=app&utm_source=nordvpn-linux-cli
Privacy Policy - https://my.nordaccount.com/legal/privacy-policy/?utm_medium=app&utm_source=nordvpn-linux-cli
```

Not seen (source: `cli/cli_account.go`, `daemon/rpc_account.go`): a line `Username:` before the email, only when it differs from the email; `Dedicated IP` and `Dedicated Server` with a date, in the words of the subscription; MFA as `Turned off`, or `unknown`. The line of the subscription or of an add-on is left out when NordVPN gives it another status.

When NordVPN does not take the access token any more (it was revoked, or its time is over), the daemon signs the user out and takes the VPN down. The command that found it out prints `You're not logged in.` or `Your current access token has expired or been revoked. Please request a new one to continue.`, rc 1 (source).

## `countries`

The countries with servers for the protocol, 150 with NordLynx on 2026-12-30, signed in or out, rc 0. With no terminal it is one name a line, as `groups` prints its names: `_` for a space and no apostrophe, `Lao_Peoples_Democratic_Republic`. With no list yet both print `We couldn’t load the list of [...]. Please try again later.`, rc 1 (source).

## Kill Switch

- Kill Switch is a firewall rule set, on whenever `Kill Switch: enabled`, signed in or not. With no tunnel up, it drops all traffic except loopback, the allowlist (seen for a subnet) and LAN discovery (source). Seen with no VPN: the internet is gone at once, and back within 2 s after `set killswitch off`.
- `disconnect`, `pause`, `logout`, `set defaults` and a restart of the daemon leave it on, so each of them can leave the computer with no internet.
- **Signed out**, the VPN cannot come up, so there is no internet, and the browser cannot load Nord's sign-in page. The daemon's own traffic passes: it marks its sockets with the firewall mark (`Firewall Mark: 0xe1f1`) and the rules accept that mark (source). So `login`, `login --token` and `logout` work with Kill Switch on, as fast as without it, and Kill Switch stays on through all three.
- Nord's own Linux app (`gui/lib/widgets/login_form.dart`) turns off Log in and Create account while Kill Switch is on and shows a "Turn off Kill Switch" checkbox: "Kill Switch is blocking the login. Turn it off for now to continue." It does not turn Kill Switch on again after the sign-in (source).
- `set killswitch` needs `Firewall: enabled` ([`set`](#set)). The other way round, `set firewall off` with Kill Switch on prints `Firewall is currently used by Kill Switch. Disable it first.`, changes nothing and exits 0.

## The `nordvpn://` link from the browser

All of this on 6.1.1.

`/usr/share/applications/nordvpn.desktop` handles `x-scheme-handler/nordvpn` with `Exec=nordvpn click %u` and `Terminal=true`. The browser opens the Continue link through the desktop portal, which honours `Terminal=true`: a small terminal runs `nordvpn click <link>`. For `nordvpn://login` that does what `login --callback` does, then prints `Press 'Enter' to close this window.` and waits: up to 10 s on success (read in the source, not seen live), with no limit on an error (seen live: still open after 13 s). A refused link prints `[Code 905159] Invalid exchange token: Bad Request.` there (seen live). `xdg-open` ignores `Terminal=true`. `nordvpn://consent` runs `login` with the consent question.

## The fake's deviations

[tests/unit/fake.test.mjs](../tests/unit/fake.test.mjs) reads the texts and exit codes from this page and holds the fake to them. What a case can set (`CONNECT_FAIL_LATE`, `LOOKUP_SECONDS`, `FROZEN`, `restart` and others) is in the head of [tools/fake-nordvpn.sh](../tools/fake-nordvpn.sh). Where the fake differs, it is on purpose:

- **The start of a state**: signed in, consent answered, LAN discovery on, notifications and the tray icon off. The rest is as in [a fresh install](#settings), so post-quantum is on.
- **Texts cut short**: the daemon that is stopped and the user without access get only the first sentences, and `set fwmark` does not name the command that restarts the daemon, so `tools/` holds no command that asks for root. The links for a subscription go to `https://nordvpn.com/` with the pass `fake-pass`.
- **Times**: every answer comes at once, a connect takes 0.2 s, and a lookup of the server takes no time, so no SIGINT is lost, unless a case sets the time. The sign-ins are at once too (the real `--callback` takes 3.5 s, `--token` 0.7 s).
- **The servers** are the 262 of [tools/look-panel/servers.json](../tools/look-panel/servers.json), a part of the API's answer; eight of them are made up (`pl318`, `de1234`). A place gives the first one there, and connected to that one, the next number, which may not be in the list. Poland, Germany, the Netherlands, Sweden, the United Kingdom, France, the United States and Japan have one fixed server each instead, for a city that does not exist too; Krakow, Berlin and New York have their own. `--group` in a place looks in the list.
- **`status`**: `Uptime:` is always in the plural, stops at hours and keeps `0 seconds`. `Transfer:` never changes, and every connect gets the same `IP:`.
- **`countries`** prints seven names.
- **An unknown name after `set`** gets the text of an unknown value.
- **The limit on connects** is off unless `CONNECT_LIMIT` is set, and only `CONNECTS=0` ends it.
- **The end of a pause** shows with the next command: the daemon's try starts then, not at the second the time is up.
- **The daemon**: `restart` does not wait for a running connect, it ends it. Auto-connect tries once after it. The preset `connecting` connects for good.
- **The consent loop** stops after 2000 lines with exit 124. The fake reads one character per try, so a piped `x` then `n` is taken on a later try, where the real client loses it.
- **An exchange token** comes from `fake-nordvpn.sh browser-continue` (random hex, not base64, always `action=login`) and works once; there is no "latest attempt only" rule. Valid access tokens are `VALID_TOKENS`. In a terminal the texts have no colours, and there is no spinner. The account is created on `Jan 3, 2020`.
- **`set defaults`** takes no `--off-killswitch` or `--logout` (the panel runs the plain command), has no recent-connections list to clear and never fails in part; `SET_FAIL` makes it fail whole.
- **Not there**: regions (no auto-grant, no light logout at start: the preset `consent` is the state after it), Meshnet, `click`, `register` (the panel does not run it), `--revoke-token` (plain logout), `allowlist` without a full command (the real one prints its help), `set analytics` without a value, `--callback`/`--token` precedence, offline and server texts. Kill Switch and the [network settings](#network-settings) are only settings: they block nothing and move no traffic, and no DNS server is asked.

## Not checked

- Whether a newer `login` makes an older attempt's Continue link fail. Two sign-ins failed while several attempts were open: one with HTTP 400, one on the real bar with `Invalid exchange token: Bad Request.`; which attempt's link was pressed is not known. A new `login` and the newest tab's Continue then worked.
- Whether the portal's terminal really closes by itself 10 s after a successful sign-in, as the source says.
- The real text for MFA turned off and for an account with no subscription. The source has `Turned off` and `Subscription: Inactive`.
- The region auto-grant live, and Kill Switch on at daemon start with consent undefined.
- Dedicated IP and Dedicated Server on an account that has them, and Meshnet.
- What makes the servers' limit on connects start and end.
- ECH that NordVPN turned off for everybody, and routing with Meshnet on.
- Whether other VPN servers let the same DNS servers answer by themselves as the two that were asked.
