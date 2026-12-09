# What the NordVPN CLI does

What NordVPN CLI 6.1.1 (`nordvpn-bin`) prints for the commands of sign-in, sign-out and analytics consent: the texts a parser or [tools/fake-nordvpn.sh](../tools/fake-nordvpn.sh) matches, the exit codes, and the times a timeout depends on. Recorded on 2026-12-08 against the real client and Nord Account (MFA on), and read in the source at tag `6.1.1` of [nordvpn-linux](https://github.com/NordSecurity/nordvpn-linux) (`cli/`, `daemon/`, `config/`). Each command ran with no terminal and stdin `/dev/null`, unless said otherwise: the panel keeps the stdin of `login` open (see [the consent question](#the-consent-question)). The fake must print what this page says; where it does not, [the fake's deviations](#the-fakes-deviations) say so.

## Rules for every command

- Every message goes to **stdout**, errors too. stderr stays empty.
- Exit code 0 on success, 1 on every error, `You're already logged in.` included.
- Without a terminal: no colour, no spinner. With one: a spinner (`\r-\r  \r`), green or red text, `\e[0m` at the end.
- A problem with the daemon comes before every other check, in about 0.00 s, rc 1. Service stopped:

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

## `settings`: the consent line

`User Consent: enabled|disabled|undefined` is always line 5. The daemon keeps consent as undefined, granted or denied. In the fresh-install state (rc 0, 0.02-0.05 s):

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
Post-quantum VPN: disabled
ARP Ignore: enabled
```

6.1.1 has no `Analytics:`, `IPv6:` or `Virtual Location:` line. `Post-quantum VPN:` shows only with NordLynx, `ECH:` only with NordWhisper, `Allowlisted ports:` and `Allowlisted subnets:` only when not empty.

## `set analytics on|off`

The values are case-insensitive: on is `1 true enable enabled on`, off is `0 false disable disabled off`. `yes` and `no` are not values. No terminal needed, no question, signed in or out, 0.02-0.12 s.

| Before | Output | rc |
|---|---|---|
| undefined, either value | `Analytics has been successfully set to 'enabled'.` or `'disabled'.` | 0 |
| the other value | `Analytics has been successfully set to '<value>'.` | 0 |
| the same value | `Analytics is already set to '<value>'.` | 0 |
| any, a value not in the lists | `The command you entered is not valid. Run 'nordvpn set analytics --help' to view available options.` | 1 |
| any, two values | `The command you entered has an incorrect number of arguments. Run 'nordvpn set analytics --help' to view available options.` | 1 |

`set analytics` with no value always asks the consent question below. `logout` and `set defaults` keep consent. Only a new `/var/lib/nordvpn/data/settings.dat` (a fresh install) makes it undefined again. From the source only: when the analytics library fails to start, `set analytics` prints nothing and exits 0.

## The consent question

While consent is undefined, every `login` form (`login`, `login --callback`, `login --token`) and `register` asks it **first**, before any argument is read and before "already logged in". `account`, `status`, `connect`, `logout`, `settings` and `set` work as usual. The text ends with an empty line:

```
We value your privacy.

That's why we want to be transparent about what data you agree to give us. We only collect the bare minimum of information required to offer a smooth and stable VPN experience.

By pressing "y" (yes), you allow us to collect and use limited app performance data. This helps us keep our features relevant to your needs and fix issues faster, as explained in our Privacy Policy.
https://my.nordaccount.com/legal/privacy-policy/?utm_medium=app&utm_source=nordvpn-linux-cli&utm_campaign=settings_account-privacy_policy&nm=app&ns=nordvpn-linux-cli&nc=settings-privacy_policy

Press "n" (no) to send only the essential data our app needs to work.

Your browsing activities remain private, regardless of your choice.

```

Then the prompt, with no newline and no space after it: `Do you allow us to collect and use limited app performance data? (y/n)`.

- Each try reads stdin once and looks at the first character only: `y`/`Y` is yes, `n`/`N` is no (`yes`, `no`, `nope` pass). On a pipe, the rest of that read is thrown away.
- An answer prints the `set analytics` line right after the prompt, as the answer is not echoed: `...(y/n)Analytics has been successfully set to 'disabled'.` Then the command goes on as if consent had been set before; consent stays set even when the sign-in then fails.
- Anything else prints `Invalid response. Please answer with yes/no.` and the prompt again. **EOF counts as anything else, and the loop never ends**: with stdin `/dev/null` or a closed pipe, the line `Do you allow us to collect and use limited app performance data? (y/n)Invalid response. Please answer with yes/no.` repeats about 1.25 million times a second, 431-443 MB in 3 s. A program that runs `login` without a terminal must read `User Consent` first and never hand `login` a closed stdin.
- **An open stdin that never gets data makes it wait**, with no loop, checked live on 2026-12-08 (consent set to undefined in `settings.dat`, then the old file put back, which undid the light logout: the token sign-in came back). Each `login` form and `register`, stdin a pipe kept open and never written: the text and the prompt, 805 bytes, then nothing for 5 s until killed (rc 124 from `timeout`); with stdin `/dev/null`, 144.7 MB in 1 s; with the pipe closed after 3 s, 145.6 MB in the next second. A Quickshell `Process { stdinEnabled: true }` with a `SplitParser` got 6 lines (734 bytes) in 4 s and no more; stopped (`running = false`) at the first line, it exited 15 in 18-20 ms having read 806 bytes, with stdin open or closed (5 runs each). The panel runs `login` and `login --token` this way and stops at the first line.
- Piping `y` or `n` in answers it in 0.02 s, without a terminal.

**Region.** At start, with consent undefined, the daemon asks the Nord API for the country. In the US, Canada, Japan and Australia it grants consent at once, and no question is ever asked. Everywhere else (and on an API error, or with Kill Switch on) consent stays undefined. A user who was signed in then gets a **light logout**: the daemon signs them out with no message (`account` says `You're not logged in.`), keeps the other settings, and setting consent afterwards does not sign them back in. This is how a NordVPN update can leave a user signed out and asked for consent.

## `login` (browser) and `register`

| State | Output | rc | Time |
|---|---|---|---|
| signed out | `Continue in the browser: https://api.nordvpn.com/v1/users/oauth/login-redirect?attempt=<uuid v4>` | 0 | 0.16-0.21 s |
| signed in | `You're already logged in.` | 1 | 0.03 s |

- Every call makes a new `attempt`. The CLI opens no browser and does not wait: it exits at once. Extra arguments are ignored.
- `register` is the same with the sign-up type: the same line, and its Continue link carries `action=signup`.
- In the browser, the URL leads to Nord Account's sign-in, then to the success page `https://nordaccount.com/product/nordvpn/login/success?exchange_token=<base64>&redirect_upon_open=1&return=1`. Its **Continue** link is `nordvpn://login?action=login&exchange_token=<base64, = as %3D>&status=done`.

## `login --callback <link>`

| Input | Output | rc |
|---|---|---|
| no argument | `Expected a url.` | 1 |
| a scheme other than `nordvpn` | `Expected a url with nordvpn scheme.` | 1 |
| a `nordvpn://` link without `exchange_token` | `The exchange token is missing. Please try logging in again. If the issue persists, contact our customer support.` | 1 |
| an unknown or used exchange token | `[Code 905159] Invalid exchange token: Bad Request.` | 1 |
| a real Continue link | the Welcome text below; signed in | 0, 3.5 s |
| signed in, any link | `You're already logged in.` | 1 |

Only the scheme is checked: host and `action` are ignored. No terminal needed. With both `--callback` and `--token`, `--callback` wins.

## `login --token <token>`

| Input | Output | rc |
|---|---|---|
| no argument or `""` | `We couldn't prompt for a login token, because the command is not running in a terminal. For non-interactive mode, provide the token as an argument using the 'nordvpn login --token <TOKEN>' command.` | 1 |
| only spaces | `Token parameter value is missing.` | 1 |
| wrong, revoked or too long | `We couldn't log you in - the access token is not valid. Please check if you've entered the token correctly. If the issue persists, contact our customer support.` | 1, 0.16 s |
| valid (64 hex characters); spaces around it are trimmed | the Welcome text; signed in | 0, 2.3 s |
| signed in | `You're already logged in.` | 1 |

A token passes MFA. From a pipe, stdin is refused: the token goes only as an argument. A second argument is ignored. Texts in the source, not seen: `Username or password is not correct. Please try again.` (HTTP 400), `We couldn't log you in. Make sure your credentials are correct. If you have turned on MFA, log in using the 'nordvpn login' command.` (401). Offline, any `login`: `You’re offline.` and `We can’t run this action without an internet connection. Please check it and try again.`, with typographic apostrophes. Tokens are made on the Nord Account page `https://my.nordaccount.com/dashboard/nordvpn/access-tokens`, for 30 days or without an end; a new token does not replace older ones.

The Welcome text of both `--callback` and `--token`:

```
Welcome to NordVPN! You can now connect to the VPN by using 'nordvpn connect'.

NOTE: By default, all users who are members of the 'nordvpn' group have permission to control the NordVPN application.
To limit access exclusively to the root user, remove all users from the 'nordvpn' group.
```

## `logout`

No question, no terminal. A connected VPN is disconnected. Consent stays.

| State | Output | rc |
|---|---|---|
| signed in through the browser | `You're logged out.` | 0, 0.7 s |
| signed in with a token | the three lines below | 0, 0.3-0.5 s |
| a token, `--revoke-token` | `You are logged out. Access token revoked.` | 0 |
| signed out | `You're not logged in.` | 1 |

```
You are logged out. Your access token is still valid and can be used to log in again.
To revoke it: log in with the same token, then run `nordvpn logout --revoke-token`
Manage tokens: https://my.nordaccount.com/dashboard/nordvpn/access-tokens
```

`login --help` says tokens are revoked at logout; only `--revoke-token` revokes.

## `set defaults`

From the source (`daemon/rpc_set_defaults.go`, `config/config.go` at tag 6.1.1), and run live once from the panel on 2026-12-09: the VPN went down, notifications and the tray icon went on, auto-connect and LAN discovery off, and Kill Switch, the sign-in, the consent and NordLynx stayed. The texts below are from the source; the panel does not show them on success. It disconnects the VPN, then writes a new config: NordLynx, auto-connect, LAN discovery, Threat Protection, post-quantum and Meshnet off, notifications and the tray icon on, the client's list of recent connections cleared. Kill Switch, the sign-in and the analytics consent stay. `--off-killswitch` also turns Kill Switch off, `--logout` also signs out. Success prints `Settings were successfully restored to defaults.` with rc 0; a setting the network could not apply prints `Some default settings could not be applied. ...` with rc 1.

## `account`

Signed out: `You're not logged in.` rc 1, 0.02 s. Signed in, rc 0, 1.1-1.4 s:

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

## Kill Switch while signed out

Read in the source ([NordSecurity/nordvpn-linux](https://github.com/NordSecurity/nordvpn-linux) at `126afab`, 2026-11-26), not seen live:

- Kill Switch is a firewall rule set, on whenever `Kill Switch: enabled`, signed in or not (`networker/networker.go`, `setKillSwitch`). With no tunnel up, it drops all traffic except loopback, the allowlist and LAN discovery. Signed out, the VPN cannot come up, so the computer has no internet, and the browser cannot load Nord's sign-in page.
- The daemon's own traffic passes: its HTTP client marks every socket with the firewall mark (`Firewall Mark: 0xe1f1` in `settings`; `cmd/daemon/transports.go`, `network/fwmark.go`), and the rules accept that mark (`daemon/firewall/nft/nft.go`). So `login --token` (the daemon checks the token with Nord's API, `daemon/rpc_login.go`) and the `nordvpn://` link should still work with Kill Switch on; only the browser is blocked. Seen live on 2026-12-09: `login --token` signs in with Kill Switch on, and Kill Switch stays on.
- `logout` leaves Kill Switch as it is: it drops the VPN and Meshnet only (`daemon/access/access_logout.go`).
- `set killswitch` needs `Firewall: enabled`; otherwise the daemon refuses it (`daemon/rpc_set_killswitch.go`).
- Nord's own Linux app (`gui/lib/widgets/login_form.dart`) turns off Log in and Create account while Kill Switch is on and shows a "Turn off Kill Switch" checkbox: "Kill Switch is blocking the login. Turn it off for now to continue." It does not turn Kill Switch on again after the sign-in.

## The `nordvpn://` link from the browser

`/usr/share/applications/nordvpn.desktop` handles `x-scheme-handler/nordvpn` with `Exec=nordvpn click %u` and `Terminal=true`. The browser opens the Continue link through the desktop portal, which honours `Terminal=true`: a small terminal runs `nordvpn click <link>`. For `nordvpn://login` that does what `login --callback` does, then prints `Press 'Enter' to close this window.` and waits: up to 10 s on success (read in the source, not seen live), with no limit on an error (seen live: still open after 13 s). A refused link prints `[Code 905159] Invalid exchange token: Bad Request.` there (seen live). `xdg-open` ignores `Terminal=true`. `nordvpn://consent` runs `login` with the consent question.

## The fake's deviations

- The problem texts are short paraphrases (`We couldn't reach System Daemon.`, `Permission denied. Please grant necessary permissions to access NordVPN.`), so `tools/` holds no command that asks for root; the panel's parser matches both forms.
- The consent loop stops after 2000 lines with exit 124. The fake reads one character per try, so a piped `x` then `n` is taken on a later try, where the real client loses it.
- An exchange token comes from `fake-nordvpn.sh browser-continue` (random hex, not base64, always `action=login`) and works once; there is no "latest attempt only" rule. Valid access tokens are `VALID_TOKENS`.
- Every sign-in is at once (the real `--callback` takes 3.5 s, `--token` 2.3 s), and so is `account` (1.1-1.4 s signed in) unless `ACCOUNT_SECONDS` is set. The account is created on `Jan 3, 2020`.
- `set defaults` takes no `--off-killswitch` or `--logout` (the panel runs the plain command), has no recent-connections list to clear and never fails in part; `SET_FAIL` makes it fail whole.
- No regions (no auto-grant, no light logout at start: the preset `consent` is the state after it), no `click`, no `register` (the panel does not run it), no `--revoke-token` (plain logout), no `set analytics` without a value, no argument-count error, no `--callback`/`--token` precedence, no offline or server texts. Kill Switch is only a setting: it blocks nothing.

## Not checked

- Whether a newer `login` makes an older attempt's Continue link fail. Two sign-ins failed while several attempts were open: one with HTTP 400, one on the real bar with `Invalid exchange token: Bad Request.`; which attempt's link was pressed is not known. A new `login` and the newest tab's Continue then worked.
- Whether the portal's terminal really closes by itself 10 s after a successful sign-in, as the source says.
- The real text for MFA turned off and for an account with no subscription.
- The region auto-grant live, and Kill Switch on at daemon start with consent undefined.
