# The texts of the panel

What every text of [`texts/en.json`](../texts/en.json) is: where it stands on the screen, when it shows, what it means, its grammar, and how much room it has. For whoever writes or reviews one of the 49 translations `texts/<code>.json`. ``grep '^- `setting.dns' docs/texts.md`` finds an entry by its key; the five lengths of a pause share one entry, and so do the `keys` lines and the names of the countries.

The words of the project (target, head, area, page) are in the [glossary](../GLOSSARY.md), what the panel does is in the [panel guide](features.md), and why it is so in [the panel](panel.md).

## The screen

The panel is a narrow card, 420 px wide, that opens from a shield icon in the bar of Omarchy (a Linux desktop). It controls the `nordvpn` command. From top to bottom, on the normal screen:

```
(shield) NordVPN NORDLYNX                    (cup) Support    the head: its first line is the same in every language
         🇵🇱 Warsaw · #282                                     the head line: a place or a state
[ map of the world                                        ]   an error or a note stands over it
Your IP 187.15.162.116                                        the caption: one small line over the buttons
[ Reconnect ]  [ Pause ]  [ Disconnect ]                      the main buttons
  UPTIME     |   DOWN     |    UP      |   LOAD               the numbers: a label over a value
  3:26:02    |  1.81 GiB  |  3.26 GiB  |   42%
[ Search places and servers                               ]   the search field
  Favorites     Locations     Specialty     Settings          the tabs
  🇬🇧 United Kingdom                             (star) (>)     a row: a title and a grey line under it
     821 servers · 4 cities
  ↑↓ move · Enter connect · Ctrl+S star · Delete remove       the key hints
```

- **An error or a note** stands over the map, which goes dark: a title in color, the text under it, sometimes a link, and an x to close it.
- **The head line** is one line. With a newer version of the plugin an **Update** button and a link under it stand at the right end, in the place of the cup.
- **Settings** has rows with a switch, rows with an arrow that open a page, rows with buttons and rows with a text field. Over a page, the page's title with an arrow back stands in the place of the tabs.
- **A question** is a small window over the panel: the text, then **Cancel** and one more button, the yes. **Cancel** there is Omarchy's own word (`common.cancel` of its shell), not a text of this file. The yes is named in the entry of the question. So is **Open** (`common.open`), the button on the page Account details.
- **Setup, login and consent** are shorter screens: the head, the map (not while NordVPN is not installed), and cards or fields under it.
- **The bar tooltip** shows when the pointer rests on the shield in the bar, with the panel closed too.

To see a screen in a language, draw it into a picture (nothing shows on the real screen):

| What | `tools/look-panel.sh --language <code> --out file.png` and |
|---|---|
| A state | `--state connected`, `double`, `off`, `connecting`, `paused`, `signed-out`, `consent`, `daemon-down`, `no-access`, `blocked`, `not-installed` |
| NordVPN that does not answer | `--var FROZEN=1 --var FROZEN_SECONDS=0` |
| A tab | `--set view=favorites`, `locations`, `specialty`, `settings` |
| A page of Settings | `--set view=settings --set settingsPage=security`, `allowlist`, `dns`, `general`, `account-details` |
| Entries on the lists | `--var "DNS=192.168.1.1"`, `--var "PORTS=22 3000-3010/TCP"`, `--var "SUBNETS=198.51.100.0/24"` |
| The places for auto-connect | `--set view=settings --set settingsPage=autoconnect-place --set vpn.autoConnectPlace=c:PL` |
| An open server group, and a country open in it | `--set view=specialty --set openPath=g:Double_VPN`, `g:Double_VPN/g:Double_VPN:NL`; with `--set locationList.contentY=264` further down |
| The pause lengths, a search | `--set pauseOpen=true`, `--set query=dub` |
| An error over the map | `--state off --set vpn.notices.error=pause.failed --set vpn.notices.of=connect` |
| A note over the map; over the buttons | `--set vpn.notices.routing=true`, `restart`, `subnet`; `reconnect` |
| The Update button | `--release 9.0.0` |
| A question | `--set view=settings --do 't.panel.activateSetting("account")'`, `"defaults"`, or other steps of an [integration case](../tests/README.md#a-regression-case) that open it |
| The login with Kill Switch on, after a logout by token | `--state signed-out --var KILLSWITCH=enabled`, `--set vpn.notices.token=true` |

A tooltip cannot be drawn this way.

## Rules for every language

**Whose words come first.** NordVPN's own, then Omarchy's: [the words are NordVPN's](panel.md#the-whole-panel). `en` is the source. `ru` was partly written by hand; the others are machine translations, and no native speaker has read them. In an entry, "NordVPN's words" means that the English text is taken, whole or nearly, from NordVPN's Linux app or command ([6.2.1](https://github.com/NordSecurity/nordvpn-linux/tree/6.2.1): `gui/lib/i18n/en/`, `cli/messages.go`).

**What stays in English** in every language: brand and product names, NordVPN's feature names, units and keys. In the texts these are NordVPN, Nord Account, Kill Switch, Real-time protection, Meshnet, Encrypted Client Hello, NordLynx, NordWhisper, WireGuard, OpenVPN, Tor, Dedicated IP; VPN, MFA, IP, IPv4, DNS, UDP, TCP, ARP; `nordvpnd` (the service), `nordvpn` (the user group), `nordvpn set meshnet off` (a command); the keys Enter, Ctrl+S, Delete, Esc and the arrows; the examples (`3000-3010`, `192.168.1.0/24`, `1.1.1.1`, `0x1234`, `.onion`). All other names of settings are translated: Auto-connect, LAN discovery, Allowlist (German keeps it, as NordVPN's German pages do), Custom DNS, Firewall, Firewall mark, Post-quantum encryption, App performance data.

**What is not in this file**, so it shows in English or as it is: "NordVPN", "Support" and the protocol in the head; the protocol buttons NordLynx, UDP, TCP, Whisper; the names of the server groups (Double VPN, Onion Over VPN, Dedicated IP, Dedicated Server, Obfuscated, Standard VPN Servers); city names; the host name of the server in the tooltips; NordVPN's own error sentences; the subscription ("Active until Aug 14, 2027") and the values on the page Account details ("Jan 3, 2020", "Inactive", "Turned on"); the units of a size ("GiB"); "TCP+UDP", "1 - 65535" and "IPv4" on the page of the allowlist.

**Who speaks.** "You" is the person at the computer. "We", "us" and "our" is NordVPN, in sentences taken from it; the panel itself is "the panel". The form of address is the one that Omarchy's own strings use in the language (`$OMARCHY_PATH/default/i18n/<code>/shell.json`), and only that one in the whole file.

**Placeholders.** `%1` and `%2` are filled by the panel; each stays in the text, once, anywhere in it. The value comes as it is, in its base form: a country can be of any gender, number and length, and nothing can put it into a case. When a preposition would need one, take another form, such as a colon. An article or a preposition before `%1` can also depend on its first letter (Hungarian a/az, Bulgarian с/със), and a suffix after it on its sound (Turkish, Korean): write the text without them. Numbers come in the digits that Omarchy uses for the language, and the traffic with its decimal sign too ("1,81 GiB").

**Plural forms.** `servers`, `cities`, `header.countries` and `entries.any` have one form for each plural category of the language (`one`, `few`, `many`, `other`...), and `%1` is in every form. `tools/check.mjs` holds the list for each language.

**Right-to-left languages** (Arabic, Hebrew, Persian, Urdu). The panel mirrors itself. A text takes its direction from its first letter, so one that starts with a Latin word (Kill Switch, NordVPN, DNS) is laid out from left to right and its words change places. Start it with a word of the language, or with U+200F. `cityInCountry`, `placeInGroup` and `tooltip.connected` start with a Latin name in every language, so they have the mark. `placeInGroup` has a second one before its arrow: between two Latin names, or two flags, the arrow and the order would else stay as they are read from the left. A Latin name that is the whole text needs nothing.

- In the `keys.*` lines the line starts with U+200F, and each key name is inside U+2066 and U+2069 ([key hints](panel.md#keyboard-and-mouse)). `keys.open` and `keys.close` are one part of a line, so they have only the second.
- In Arabic letters `3000-3010` turns into `3010-3000`, and `.onion` shows its dot on the wrong side: put them inside U+2066 and U+2069 too.
- The server number and the parts of the hints are isolated by the code.

**No period at the end** of a text, also after the last of several sentences: so it is in English and in every translation. Only an abbreviation keeps its own.

### Words that go together, and words that must differ

| Meaning | Keys | Not to be mixed with |
|---|---|---|
| Turn the VPN on or off | `main.quick`, `main.reconnect`, `main.disconnect`, `protocol.reconnect`, `setting.reconnect`, `setting.routing.reconnect`, `error.connect`, `error.disconnect` | logging in, turning a setting on |
| Log in to or out of the NordVPN account | `signin.title`, `signin.submit`, `account.signOut`, `state.signedOut`, `error.logout` | connecting, disconnecting |
| Turn a setting on or off | `setting.protection.confirmYes`, `signin.killSwitchOff`, `signin.killSwitchOn` | disconnecting |
| **Service**: `nordvpnd`, NordVPN's program in the background | `state.daemonDown`, `state.noAccess`, `state.starting`, `setup.daemonDown`, `setup.noAccess`, `setting.fwmark.restart` | **server**: a computer of NordVPN's that the VPN goes through |
| **Client**: the `nordvpn` program on this computer | `setup.notInstalled` | the service, the plugin |
| **Shell**: Omarchy's desktop shell, which draws the bar | `update.restart`, `update.installedTip` | a terminal |
| **Terminal**: a window for commands | `setup.notInstalled`, `setup.daemonDown`, `setup.noAccess` | the shell |
| **Place**: a country, a city or a server group to connect to | `favorites.empty`, `search.placeholder`, `search.none`, `search.placeholderPlaces`, `search.nonePlaces`, `setting.autoconnect.help`, `setting.autoconnect-place.unsaid` | the user's own location |
| **Entry country**, **exit country**: where Double VPN goes in, and where it comes out | `group.Double_VPN.order`, `entries.show`, `entries.hide` | logging in and out |
| **Traffic**: the data that goes through the network | `state.routingOffNoFirewall`, `setting.routing`, `stat.down`, `stat.up` | speed |
| **Access token**: a secret text that logs in without a password | all `signin` texts with it, `account.tokenValid` | a password, a one-time code |

A text that names a setting uses the words of the title of its row, so that the user finds it: `setting.firewall`, `setting.security`, `setting.lan-discovery`, `setting.allowlist`, `setting.dns`, `setting.fwmark`, `setting.routing`, `setting.post-quantum`.

**What a setting does, not an order.** The grey line under a switch says what happens while it is on ("Block the internet whenever the VPN is down"). English has one form for this and for an order to the user; a language with two takes the first. The same goes for the cards that say "Opens a terminal": where that reads as an order, or as if the client opened it, say "Press to open a terminal".

## Rooms

**Everything is one line, except** the texts of this list. A text that does not fit is cut, ends in "…", runs under its neighbour or, in a button, gets smaller letters. So shorten the translation.

- An error or a note over the map: up to six lines, and then "…". With a link under it five, or the link leaves the map. `pause.failed`, `protocol.postQuantumOn`, `firewall.killSwitchOn`, `routing.meshnetOn`, `list.changed`, `pair.none`, `signin.timeout`, `setting.routing.reconnect`, `setting.fwmark.restart`, `setting.allowlist-subnet.large`.
- The note under a field of Settings: up to three lines, and two in a font with higher lines (Arabic, Persian, Urdu, Hindi, Bengali, Thai, Chinese, Japanese, Korean, Uzbek with its ʻ), where a third line moves the rows below down and the last one is cut. `setting.allowlist-port.note`, `setting.dns-add.note`.
- An error under the login: up to three lines, and then "…". `signin.badToken`, `signin.offline`, `signin.timeout`, `signin.notSecret`.
- Any number of lines, as the card grows: the texts of the questions, `state.noAnswerHelp`, `favorites.empty`, `search.noneWith`, the grey texts of the setup and login cards, the lines about Kill Switch and the token on the login screen, and all of the consent screen but its link and buttons. Keep them near the length of the English: the panel must fit a small screen.

The table gives the room in **characters of one line, spaces included**. Omarchy's font is JetBrains Mono unless the user picks another one; in it every character has the same width, so the number holds for Latin, Greek and Cyrillic. Arabic, Hebrew, Indic, Thai, Chinese, Japanese and Korean come from other fonts with other widths; there only the tests and a picture tell. So do single letters that JetBrains Mono does not have. The numbers were measured in the [sandbox](../tests/README.md#the-sandbox) at the normal font size, and are the same at the scales 1 and 1.25.

| Place | Room | Measured in every language by |
|---|---|---|
| **Head line**, a state | 44. Beside the link "What's new in 1.2.0", 34; less where the link is longer. A longer line ends in "…" | L10N-13, L10N-18, without the link; L10N-19 beside it, for `state.blocked` and a place |
| **Notice**, an error or a note over the map | the title 45, the text 56 a line | L10N-19 |
| **Link** under an error | 56 | L10N-19 |
| **Caption** | 53. A place in `main.resumeTo` that is too long gets a shorter form | L10N-13, L10N-18; L10N-20 for that place |
| **Main buttons** | three share 36, two share 43, one alone has 50. A few characters more only eat the margins | L10N-13 |
| **Pause lengths** | 8 each | L10N-13 |
| **Numbers** | a label 12, the value 10 | L10N-13 |
| **Search field** | 50 | L10N-13 |
| **Tab** | the four share 45. Each has the same width until a name needs more (over 11), and then the others give it | L10N-13 |
| **Message** in an empty list | 58 | no case |
| **List header** | 60 | L10N-13 |
| **List row**: Fastest server | title 42, line 50 | L10N-13 |
| **List row** with a star | title 38, line 46. Under an open row, as a city under its country: title 35, line 42. Under a country in an open server group: title 32, line 39 | L10N-13 |
| **Switch row** | title 39, line 47 | L10N-13, L10N-17 |
| **Arrow row** (opens a page) | title 41, line 50 | L10N-13, L10N-17 |
| **Field row** | title 46, line 55 | L10N-13, L10N-17 |
| **Button row** | the text and the button share the row: with the English buttons the title has 32 to 35 and the line 39 to 42. When they do not fit side by side the button takes a line of its own; then the title has 46 and the line 55 | L10N-13, the text only |
| **Note** under a field | 60 a line | L10N-13 |
| **Question** | 39 a line; the yes button 13 | L10N-19, the buttons only |
| **Card** (setup, login) | title 46, the grey text 55 a line | no case |
| **Login line** | 64 a line | SIGN-23, `signin.notSecret` only |
| **Login button** | 52; `signin.submit` beside the field 40 | SIGN-23 |
| **Consent** | title 51 a line, a heading 52, a text 57 a line, a button 25 | SIGN-13, the link and the buttons only |
| **Key hints** | 64 | L10N-13, except `keys.entries` |
| **Tooltip** | one line, any length; it does not wrap, so keep it short | no case |

In an entry, "Room" gives the number and the place of this table. The number and a comma ("Room: 44, head line") is a text of one line: `tests/unit/texts.test.mjs` counts it in the 37 languages whose letters all have one width. It counts no text that wraps ("56 a line"), that is filled in ("53 with the address") or that shares its room. For these, and in the other 13 languages, only the cases of the table and a picture tell.

## The state: `state`

A state shows in two places: on the head line, and as the first line of the bar tooltip (except while the VPN is connected). For `state.notInstalled`, `state.starting`, `state.noAnswer`, `state.daemonDown` and `state.noAccess` the shell command `toggleVpn` prints it too. They are statements, not commands, and all short.

- `state.notInstalled`: "Not installed". The `nordvpn` program is not on the computer. Subject: NordVPN, the program. Under it stands the setup card with `setup.notInstalled`. Room: 44, head line.
- `state.daemonDown`: "Service not running". NordVPN's service `nordvpnd` is stopped, so nobody knows how the VPN is. "Service" is a program on this computer, not a server and not the subscription. Under it stands the setup card with `setup.daemonDown`. Room: 44, head line.
- `state.noAccess`: "No access to the service". This user of the computer is not allowed to use the service `nordvpnd` (not in the user group `nordvpn`). It is not about access to the internet or to the account. Under it stands the setup card with `setup.noAccess`. Room: 44, head line.
- `state.signedOut`: "Logged out". Nobody is logged in to NordVPN on this computer: on the login and the consent screen. Also shown to a new user who has never logged in, so it is the state "not logged in", not the event "you have just logged out". Same verb as `account.signOut` and `signin.title`. Room: 44, head line.
- `state.connecting`: "Connecting…". The VPN is connecting, by a connect that the panel did not start: from a terminal, by auto-connect, or NordVPN's own try at the end of a pause. The panel's own connect shows `hero.connectingTo` on the head line, but the tooltip has this text for every connect. It also stands in the question for a new protocol (`protocol.confirm`) in the place of the question, while such a connect runs. A process that goes on now. Room: 44, head line.
- `state.connected`: "Secured". NordVPN's words. The VPN is connected. It shows only when NordVPN names no country for the connection; normally the head has the place there and says no "Secured". Subject: the connection (or the user, as NordVPN does not say). The opposite of `state.disconnected`: the same word, once with "not". Room: 44, head line.
- `state.paused`: "Paused". The VPN is paused, in the last second of the pause, when no time is left to show. Subject: the VPN. A state; the button is `main.pause`. Same word as in `state.pausedLeft`. Room: 44, head line.
- `state.pausedLeft`: "Paused · %1 left". The normal head line during a pause. %1 is a clock that runs down: "4:32", "59:58", "1:00:00". It is the time that remains, after which the VPN comes back by itself. Keep the " · ". Room: 44 with the time, which has up to 7; head line.
- `state.blocked`: "Kill Switch is blocking the internet". The VPN is off and Kill Switch is on, so the computer has no internet, on purpose. Shows on the head line; as the caption during a pause; and as one more line of the tooltip during a pause and while logged out. "Is blocking": now, not in general. Kill Switch stays in English. Room: 44, head line, where `state.disconnected` stands for it when the link under **Update** leaves less. 53, caption.
- `state.routingOff`: "Routing is off: no internet". A caption in the warning color, and a line of the tooltip: the VPN is connected, but the setting `setting.routing` is off and `setting.firewall` is on, so nothing gets out. "Routing" is that setting; use its noun. Room: 53, caption.
- `state.routingOffNoFirewall`: "Routing is off: traffic is not in the VPN". The same warning when `setting.firewall` is off too: the internet works, but past the VPN, and sites see the real address. The first part is the same as in `state.routingOff`. Room: 53, caption.
- `state.settingsUnread`: "NordVPN settings could not be read". A caption, and a line of the tooltip: NordVPN answers, but the panel could not read its settings, so nobody knows if Kill Switch is on. Settings then shows a dash in the place of each switch. The settings of NordVPN, not of the panel. Room: 53, caption.
- `state.disconnected`: "Not secured". NordVPN's words. The VPN is off and Kill Switch is off: the usual state before a connect. It also stands in the place of `state.blocked` where that has no room. The button under it is `main.quick`. It does not say that something was hacked or broken. Room: 44, head line.
- `state.starting`: "Connecting to the service…". Right after the desktop has started: the panel waits for the first answer of the service `nordvpnd` on this computer. It is not the VPN that connects, so it must not read like `state.connecting`. Nothing can be pressed. Room: 44, head line.
- `state.noAnswer`: "NordVPN does not answer". The service has not answered for 5 seconds. The panel does not know if the VPN is on. A state now, compare `signin.timeout` (one try that failed). Also the title over `signin.timeout` on the map. Room: 44, head line and notice title.
- `state.noAnswerHelp`: "Your VPN may still be on. The panel keeps asking. If nothing changes, restart the computer". Under the map, with `state.noAnswer`; the only text there, nothing to press. First what is possible, then that the panel goes on asking NordVPN by itself, then what the user can do (imperative to the user). Room: 58 a line, wraps.

## The head while connecting: `hero`

- `hero.connectingTo`: "Connecting to %1…". The head line while a connect of the panel runs, after a flag or a glyph. %1 is the target: "Poland", "New York, United States", "Fastest server" (`quick.title`), "Double VPN" (a server group, in English), "Poland #318" (one server), "Sweden › Netherlands" and "Any country › Netherlands" (`placeInGroup`). Any gender, number and length, always in the base form; so no case and no article that fits only some of them. Same verb as `state.connecting`. Room: 42 with the place; head line after a flag. A place that is too long gets a shorter form: a city without its country, a place in a server group without the group or the entry, two countries of Double VPN as two flags.

## The buttons and the caption: `main`

The buttons under the map depend on the state: **Quick connect** when the VPN is off; **Cancel** while it connects; **Reconnect, Pause, Disconnect** while connected; **Resume now, Disconnect** in a pause. A button is what the user tells the panel to do. The caption is one small line over them.

- `main.quick`: "Quick connect". NordVPN's words. The one button when the VPN is off: connects at once, and NordVPN picks the server. The caption over it is `quick.title`. A name of the action more than a sentence; "fast connection" (a speed) is wrong. Room: 50, main button alone.
- `main.reconnect`: "Reconnect". NordVPN's words. First button while connected: connects to the same place again, often through another server. Same verb as `protocol.reconnect`, `setting.reconnect` and `setting.routing.reconnect`, which tell the user to press it. Room: shares 36 with `main.pause` and `main.disconnect`.
- `main.cancel`: "Cancel". The only button while the VPN connects: stops this connect, and the VPN is off then, also when it was connected to another place before. Best the word that Omarchy uses for Cancel in its questions. Room: 50, main button alone.
- `main.pause`: "Pause". Second button while connected: a verb. It does not pause at once, it opens the lengths (`main.pauseHow`). After the pause the VPN comes back by itself, which is the difference from `main.disconnect`. Room: shares 36 with `main.reconnect` and `main.disconnect`.
- `main.resume`: "Resume now". First button in a pause: ends the pause and connects again at once, before the time is up. "Now" matters, as the VPN would come back later anyway. Not the word of `update.restart` or of a reboot. `main.resumeTo` repeats these words. Room: shares 43 with `main.disconnect`.
- `main.disconnect`: "Disconnect". NordVPN's words. Last button while connected and in a pause: turns the VPN off until the user connects again. Not the word of `account.signOut` and not that of `setting.protection.confirmYes`. Room: shares 36 with `main.reconnect` and `main.pause`, and 43 with `main.resume`.
- `main.ip`: "Your IP %1". The caption while connected. %1 is the IP address of this connection as NordVPN gives it, like "187.15.162.116", the one that sites see. A label and a value, no verb. Room: 53 with the address, caption.
- `main.connectingHelp`: "Finding the server". NordVPN's words. The caption over `main.cancel` for as long as the VPN connects. NordVPN looks for a server; a process, no user action. Room: 53, caption.
- `main.cancelWaits`: "The VPN disconnects when this attempt ends". The caption after a press on `main.cancel` when the running connect was started elsewhere (a terminal, auto-connect). Such a connect cannot be stopped, so the panel turns the VPN off as soon as it has ended, 30 seconds at most. "This attempt" is the connect that runs now; it can end with a connection or without one. Room: 53, caption.
- `main.pausedHelp`: "Back on by itself when the time is up". The caption in a normal pause. Subject: the VPN; it turns itself on again when the pause ends. Room: 53, caption.
- `main.resumeTo`: "Resume now: %1". The caption in a pause that began before the panel did (the desktop was restarted), instead of `main.pausedHelp`: it names where the button `main.resume` goes, so it starts with the words of that button. %1 is a target in its base form: "Poland", "Tokyo, Japan", "Fastest server", "Poland #318", "Sweden › Netherlands", "Double VPN · Any country › Netherlands". Room: 53 with the place, caption. A place that is too long gets a shorter form: a city without its country, a place in a group with the icon of the group for its name, then without the entry.
- `main.pauseHow`: "Pause for how long?". The caption after a press on `main.pause`, over the five lengths of `pause.5m` and the others. A question to the user. Room: 53, caption.

## What did not work: `error`

The title over an error, in the warning color, on the dark map. It says which press did not work; under it NordVPN's sentence says why, in English in every language but for the errors [listed above](#rooms), so the title is often all that the user can read. No full stop. Short statements of what happened, in the past or as a result, that blame nobody. Use the words of the buttons: `main.disconnect`, `main.pause`, `account.signOut`.

- `error.connect`: "Could not connect". After a press that connects or reconnects, and when the VPN did not come back at the end of a pause. The VPN may still be on, through the old server, so not "You are not connected". Room: 45, notice title.
- `error.disconnect`: "Could not disconnect". After `main.disconnect`: the VPN is probably still on. Room: 45, notice title.
- `error.pause`: "Could not pause". After a press on a length of the pause. Room: 45, notice title.
- `error.logout`: "Could not log out". After the yes of the question of `account.signOut`: the user is still logged in to NordVPN on this computer. Room: 45, notice title.
- `error.setting`: "Setting not changed". After a change of anything in **Settings**: a switch, the protocol, the place for auto-connect, an entry of a list. One setting, whichever it is; the old value stays. Room: 45, notice title.

Over a note the title is the name of the setting it is about: `setting.fwmark`, `setting.routing`, `setting.allowlist`. After **Restore** it is `defaults.title`, and when NordVPN gave no answer in time `state.noAnswer`.

## The link under an error: `errorPage`

One small underlined link right under an error over the map. The error itself is NordVPN's sentence, in English in every language, except `pause.failed`. A press opens a page of NordVPN in the browser and closes the panel. Each is a short order for the panel, like a button.

- `errorPage.guide`: "Open help guide". NordVPN's words. After "Too many connection attempts...": opens an article of NordVPN's help about that error. "Guide" is an article to read. Room: 56, link.
- `errorPage.support`: "Get help". NordVPN's words. After a connect that failed and after `pause.failed`: opens NordVPN's Support Center. Room: 56, link.
- `errorPage.renew`: "Renew subscription". NordVPN's words. After NordVPN said that the account has expired: opens the plans, to pay for the next period. The subscription is the paid plan, compare `plan.unknown`. Room: 56, link.
- `errorPage.dedicatedIp`: "Get dedicated IP". NordVPN's words. After a connect to Dedicated IP by a user who has not bought one: opens the page where it is sold. "Get" is "buy, order". Dedicated IP is the product's name. Room: 56, link.
- `errorPage.location`: "Select location". NordVPN's words. The user has bought a dedicated IP but has not chosen where it is: opens the page for that choice. The location of the IP address, not of the user. Room: 56, link.

## The numbers: `stat`

Four labels over four values, on a card of their own. The value is "—" when the VPN is not connected. The panel writes the labels in capitals by itself, without the rules of a language: a Turkish `i` becomes `I`, and Greek keeps its accents. So Turkish and Greek have these four in capitals in the file, and every other language writes them as usual.

- `stat.uptime`: "Uptime". How long this VPN connection has been up: "3:26:02". Not the time since the computer started. A noun; "Time" or "Duration" is fine. Room: 12, number label.
- `stat.down`: "Down". How much data has come in through this connection: "1.81 GiB". An amount, not a speed, and not a state ("the VPN is down"). Download, received. A pair with `stat.up`. Room: 12, number label.
- `stat.up`: "Up". How much data has gone out through this connection: "3.26 GiB". Upload, sent; not "the VPN is up". Room: 12, number label.
- `stat.load`: "Load". How busy the NordVPN server in use is, in percent, with a bar under it. The load of a server: not a download, not "loading". Room: 12, number label.
- `stat.loadValue`: "%1%". The value of `stat.load`: %1 is a number from 0 to 100, and the second % is the percent sign. Put the sign where the language has it, with a space if it needs one ("42 %", "%42"). Room: 10, a value, in a larger font.

## The bar tooltip: `tooltip`

- `tooltip.connected`: "NordVPN: %1". The first line of the bar tooltip while connected; in every other state a `state` text stands there. %1 is where the VPN is: "Warsaw, Poland", or with the way in before it, "Fastest server › Warsaw, Poland" and "Double VPN · Sweden › Amsterdam, Netherlands". Normally the same in every language. Room: tooltip.

## The pause: `pause`

- `pause.5m` "5m", `pause.15m` "15m", `pause.30m` "30m", `pause.1h` "1h", `pause.24h` "24h": five buttons side by side in one frame, in the place of the main buttons after a press on `main.pause`; the caption over them is `main.pauseHow`. A press pauses the VPN for 5, 15 or 30 minutes, or for 1 or 24 hours. "m" is minutes and "h" is hours: use the short sign that the language really uses, or the whole word when it fits ("5 perc"). The code does not change the digits here, so a language with digits of its own (Persian, Bengali) writes them in the file. Room: 8, pause length.
- `pause.failed`: "We couldn't connect you to the VPN. Please check your internet connection and try again". NordVPN's words. An error over the map, under `error.connect`: the time of a pause was up, NordVPN tried to connect once and failed, so the VPN is off. If the panel was closed, it shows at the next opening. "We" is NordVPN. The link under it is `errorPage.support`. A failed connect of another kind shows the same sentence in English, straight from NordVPN. Room: 56 a line, notice.

## The lists: headers, tabs, search, rows

- `header.countries`: "%1 country" / "%1 countries". A plural entry. A small bold header over the countries on the **Locations** tab and in the list of places for auto-connect. %1 is how many countries NordVPN has servers in, for example "150 countries". Room: 60, list header.
- `header.recent`: "Recent". The header on the **Favorites** tab over the places the user connected to lately and has not starred. "Recent places": plural, about countries, cities, server groups and single servers. Room: 60, list header.
- `favorites.empty`: "Star a place, or connect to one, and it shows here". On the **Favorites** tab under Fastest server, while there is no favorite and no recent place. Tells the user how to fill the tab. "Star" is a verb: mark with the star at the end of a row, as `favorite.add`. "It" is the place, "here" is this tab. Room: 58 a line, wraps.
- `header.specialty`: "Specialty servers". NordVPN's words. The header over the server groups (Double VPN, Onion Over VPN...) and the places in them ("Onion Over VPN › Netherlands", and in Double VPN "Any country › Netherlands") in search results, and over the groups in the list of places for auto-connect. Servers for a special purpose. The tab `tab.specialty` is the same thing in one word. Room: 60, list header.
- `header.places`: "Countries and cities". The header over the places in search results, only when server groups come first, so `header.specialty` stands above it: after a query that names a group ("vpn"), and in a search from the tab `tab.specialty`. Room: 60, list header.
- `header.servers`: "Servers". NordVPN's word. The header over the single servers in search results, after a search for a number ("Poland #318"). Computers of NordVPN's that the VPN goes through; a plural noun. Room: 60, list header.
- `tab.favorites`: "Favorites". The first tab, after a star icon: the starred places and the recent ones. A plural noun, about places. Same word as in `favorite.add` and `favorite.remove`. Room: shares 45, tab.
- `tab.locations`: "Locations". The second tab: every country and city with servers. A plural noun. It stands beside `tab.favorites`, so the two must differ. Room: shares 45, tab.
- `tab.specialty`: "Specialty". The third tab: the server groups. Short for `header.specialty`, "Specialty servers"; use the same words, or the one of them that says it ("Specjalistyczne"), in full when it fits. Room: shares 45, tab.
- `tab.settings`: "Settings". The last tab: NordVPN's settings. Room: shares 45, tab.
- `search.placeholder`: "Search places and servers". The grey text in the empty search field above the tabs. It finds countries, cities, server groups and single servers ("#318"), on every tab; it does not find settings. What the field is for, or an order to the panel. Room: 50, search field.
- `search.placeholderPlaces`: "Search places". The same field over the places for auto-connect, where it finds countries, cities and server groups and no single server, because NordVPN takes none there. `search.placeholder` without the servers. Room: 50, search field.
- `search.none`: "No place or server by that name". In the place of the results, in the middle of the line, when a search finds nothing. "That name" is what the user has typed. Same nouns as `search.placeholder`. Room: 58, message.
- `search.nonePlaces`: "No place by that name". The same message over the places for auto-connect, also for the name of a server that exists. `search.none` without the server. Room: 58, message.
- `search.noneWith`: "%1 is not available with %2". The same place, when the user's protocol does not have what the search looks for and another protocol does. %1 is a server group, always in English ("Double VPN", "Obfuscated"), or a server ("Australia #680"); %2 is the protocol ("NordWhisper", "NordLynx", "OpenVPN (UDP)", "OpenVPN (TCP)"). The words of `protocol.confirmWithout`, in a form that is right for a group and for a server. Room: 58 a line, wraps.
- `catalog.loading`: "Loading the server list…". Under the rows of the list, in the middle of the line, while the panel downloads the list of countries and cities, and has none yet, or cannot show the saved places of **Favorites** without it, and in the place of `search.none` while a search needs a list that is not there. Subject: the panel. Room: 58, message.
- `catalog.empty`: "No server list yet". The same place, when the download has ended and there is still no list (no internet). It can come later. Not "there are no servers". Room: 58, message.
- `quick.title`: "Fastest server". NordVPN's words. The place that NordVPN picks itself. A row title, the first row of **Favorites**, **Locations** and the places for auto-connect; the caption over `main.quick`; before the place on the head line and in the tooltip ("Fastest server › Warsaw"); and the %1 of `hero.connectingTo`, `main.resumeTo` and `setting.autoconnect-place.set`. So write a noun phrase in its base form that reads well alone and after a colon. Same words as in `setting.autoconnect.help`. Room: 42, list row; shorter is better, as it stands beside other texts.
- `quick.help`: "The one NordVPN recommends right now". The grey line under that row. "The one" is the server. Room: 50, list row.
- `cityInCountry`: "%1, %2". A city and its country as one name: %1 is the city, always in English ("New York"), %2 the country from `country.<CODE>`. In the tooltip, `hero.connectingTo`, `main.resumeTo`, `setting.autoconnect-place.set`, and over the places for auto-connect. Change only the comma and the order, if the language writes them in another way ("،", "，"). Room: as the text it stands in.
- `placeInGroup`: "%1 › %2". The way into a place: %1 is a server group, always in English ("Double VPN"), or `quick.title`; %2 a country from `country.<CODE>`, a city, or both as `cityInCountry`. A row title on **Favorites** and in a search ("Obfuscated › Netherlands"), in `hero.connectingTo`, `main.resumeTo` and `tooltip.connected`, in `setting.autoconnect-place.set`, and over the places for auto-connect. For Double VPN %1 is the country where the connection goes in, or `entries.any` or `entries.anyCountry`, never the group, and %2 the one where it comes out: "Sweden › Netherlands", with a number for one server ("Sweden › Netherlands #18"; the code adds it), and "Any of 3 countries › Netherlands". The head line has it between two flags, or after the name of the first country. In a language that is read from the right %1 stands at the right and the arrow turns around; that takes both direction marks of this text. Room: 38, list row; 35 under its open country on **Favorites**, and 32 there on **Specialty**; two countries that are longer get smaller letters, any other ends with an ellipsis.
- `servers`: "%1 server" / "%1 servers". A plural entry. The grey line under a country or a city: how many servers NordVPN has there, from 1 to some thousands. For a city in **Favorites** or a search the country stands before it: "United States · 457 servers". Room: shares 46 with the country name or with `cities`, list row; 42 under an open row, and 39 under a country in an open server group.
- `cities`: "%1 city" / "%1 cities". A plural entry. After `servers` under a country: "821 servers · 4 cities". Only when there are two or more, so `one` shows only in a language that uses it for more numbers, such as 21. Room: shares 46 with `servers`, list row.
- `entries.any`: "Any of %1 country" / "Any of %1 countries". A plural entry. The %1 of `placeInGroup` in the grey line under a country of Double VPN: "Any of 3 countries › Netherlands". The connection can go in through any of this many countries (`country.<CODE>`), and NordVPN picks one at a press. "One of" is as good. %1 is 2, 3 or 4 today. Room: 42 with the arrow and the longest of these countries (United Kingdom, Netherlands, Switzerland, France, Sweden), list row.
- `entries.anyCountry`: "Any country". The %1 of `placeInGroup` for a place in Double VPN that stands alone, on **Favorites** and in a search: "Any country › Netherlands" goes in through any country that NordVPN picks and comes out in the Netherlands. Also in `hero.connectingTo`, `main.resumeTo` and `setting.autoconnect-place.set`. The word of `entries.any`, in its base form, with no number. Not "every country", and not that the user has to choose one. Room: 38 with the arrow and the country, list row; longer ones get smaller letters.
- `entries.show`: "Show entry countries". The tooltip of the arrow at the end of a country's row in Double VPN: opens the list of the countries where the connection can go in. A pair with `entries.hide`; the verbs of `cities.show` and `cities.hide`, and the entry country of `group.Double_VPN.order`. Room: tooltip.
- `entries.hide`: "Hide entry countries". The tooltip of the same arrow while the list is open. Room: tooltip.
- `cities.show`: "Show cities". The tooltip of the arrow at the end of a country's row: opens the list of its cities. A pair with `cities.hide`. Room: tooltip.
- `cities.hide`: "Hide cities". The tooltip of the same arrow while the cities are open. Room: tooltip.
- `countries.show`: "Show countries". The tooltip of the arrow at the end of a server group's row: opens the list of the countries where the group has servers. A pair with `countries.hide`; the same verbs as `cities.show` and `cities.hide`, the noun of `header.places`. Room: tooltip.
- `countries.hide`: "Hide countries". The tooltip of the same arrow while the countries are open. Room: tooltip.
- `favorite.add`: "Add to favorites". The tooltip of the empty star at the end of a row. The word of `tab.favorites`. Room: tooltip.
- `favorite.remove`: "Remove from favorites". The tooltip of the filled star. Room: tooltip.

## The server groups: `group`

The grey line under the name of a group. The name is always in English. It shows on **Specialty**, in the places for auto-connect, in a search, and on **Favorites** for a group that is there. What you get with the group; not an order.

- `group.Dedicated_IP`: "An IP address only you use". Under "Dedicated IP": an address that no other customer has. Room: 46, list row.
- `group.Dedicated_Server`: "A server only you use, on NordLynx". Under "Dedicated Server": a whole server for one customer; it works only with the protocol NordLynx. Same "only you use" as `group.Dedicated_IP`. Room: 46, list row.
- `group.Double_VPN`: "Through two servers in two countries". Under "Double VPN": the traffic goes through two VPN servers, one after the other. Room: 46, list row.
- `group.Double_VPN.order`: "Entry country › exit country". In the place of the line above while Double VPN is open: how to read the rows under it, which say "Sweden › Denmark". The entry country is where the user's traffic goes into the VPN, the exit country where it comes out, the one that sites see. Not the words for logging in and out, and no word that can also mean the country where a way begins (German "Ausgangsland"). Danish, Norwegian, Swedish and Dutch have "udgang", "utgang", "utgång" and "uitgang" here: it means the way out, and Mullvad's app [says it for the exit](https://github.com/mullvad/mullvadvpn-app/tree/main/desktop/packages/mullvad-vpn/locales) of its two servers in all four. In other compounds it can mean a start (Norwegian "utgangspunkt"), but here the word for the entry country stands before it. The same arrow as in `placeInGroup`. Room: 46, list row.
- `group.Onion_Over_VPN`: "VPN, then Tor, for .onion sites". Under "Onion Over VPN": the traffic goes through the VPN first and then through the Tor network, so sites with an `.onion` address open. The order matters. Room: 46, list row.
- `group.Obfuscated`: "Hide the VPN on networks that block VPNs". Under "Obfuscated": the network does not see that a VPN is used. The servers hide it; the user only connects. "Block": do not let through. Compare `protocol.whisper`. The lists have it only with the protocol NordWhisper. Room: 46, list row.
- `group.Standard_VPN_Servers`: "Ordinary servers, the fastest for every day". Under "Standard VPN Servers": normal servers for daily use, faster than those of the other groups. Room: 46, list row.

## Settings

The rows of the **Settings** tab, from top to bottom: Kill Switch, Auto-connect, Auto-connect to, Protocol, Security and privacy, Real-time protection, General, Account, Subscription, Account details. A title is the name of the setting, a noun or a short order; the grey line under it says what the setting does when it is on, or why it cannot be used now. What cannot be used is dimmed: a switch, buttons or a field alone, a row with an arrow whole.

- `setting.killswitch`: "Kill Switch". The first row, with a switch. NordVPN's feature name, in English in every language. Room: 39, switch row.
- `setting.killswitch.help`: "Block the internet whenever the VPN is down". The line under it while `setting.firewall` is on. With the switch on, the computer has no internet at any time when the VPN is not connected, in a pause too. "Down" is "not connected", not the number `stat.down`. Room: 47, switch row.
- `setting.killswitch.needsFirewall`: "Only available with NordVPN's firewall on". Despite its key it does not stand under Kill Switch: it is the line under **Firewall mark** (`setting.fwmark`) while `setting.firewall` is off and the field is dimmed. Subject: the firewall mark. "NordVPN's firewall" is the switch `setting.firewall`. Same pattern as `setting.post-quantum.help` and `setting.ech.needsWhisper`. Room: 55, field row.
- `setting.killswitch.turnOnFirewall`: "Needs Firewall (Security and privacy)". The line under Kill Switch while `setting.firewall` is off; the switch is dimmed. Kill Switch works only with Firewall on, and the brackets say on which page that switch is. So it holds the words of two titles: `setting.firewall` and `setting.security`. Room: 47, switch row.
- `setting.autoconnect`: "Auto-connect". NordVPN's words. A switch: the VPN connects by itself when the computer starts. A noun. The next row, `setting.autoconnect-place`, is built from it. Room: 39, switch row.
- `setting.autoconnect.help`: "At startup: fastest server or chosen place". The line under it: where it connects when the computer starts. The fastest server after the switch goes on, another place when one is chosen in the next row. "Fastest server" as in `quick.title`. Not the start of the panel. Room: 47, switch row.
- `setting.autoconnect-place`: "Auto-connect to". NordVPN's words. The row under it, which opens the list of places; and the title over that list, with the chosen place at the other end of the line ("Auto-connect to ... Poland"). The English preposition has no word after it; a noun such as "place for auto-connect" is fine. Room: 41, arrow row; over the list the title and the place share about 46. A city whose country does not fit there stands without it; a place in a server group then has the icon of the group for its name; and a longer country ends in "…". So keep the title short; L10N-13 checks that `quick.title` and every country of Double VPN fit beside it.
- `setting.autoconnect-place.help`: "Choose a place. The saved one is not shown". Not in use. It stays only because the last release asks for it ([why](how-it-works.md#an-update)).
- `setting.autoconnect-place.unsaid`: "NordVPN does not say which place is saved". The line under it while auto-connect is on: why the panel does not name the place. NordVPN's command has saved it and does not tell it. A fact about NordVPN, no error, and nothing for the user to do. "Place" as in `setting.autoconnect.help`. Room: 50, arrow row.
- `setting.autoconnect-place.set`: "Set to %1". In the place of the line above, right after the user has chosen a place or turned auto-connect on, until the panel closes or another window is used. %1 is the target: "United Kingdom", "Tokyo, Japan", "Fastest server", "Double VPN", "Double VPN · Any country › Netherlands", in its base form and of any gender. A result ("the place is set"), not an order; "Set: %1" works in most languages. Room: 50 with the place, arrow row; a longer place gets shorter as over the list.

### LAN discovery and Real-time protection

- `setting.lan-discovery`: "LAN discovery". NordVPN's words. A switch on **Security and privacy**. LAN is the local network, at home or at work. `setting.lan-discovery.confirm` and `setting.allowlist-subnet.confirmPrivate` name it. Room: 39, switch row.
- `setting.lan-discovery.help`: "Reach home devices and be visible to them". The line under it. It works both ways: this computer reaches the devices on the local network (a printer, a TV) while the VPN is on, and they can reach this computer. "Home devices" are the devices in the user's home network. Room: 47, switch row.
- `setting.lan-discovery.confirm`: "Enabling LAN discovery will remove any private subnets from allowlist. Continue?". NordVPN's words. The question when the user turns the switch on and has private subnets (like 192.168.1.0/24) on the allowlist: NordVPN deletes them, and they do not come back when it goes off. The yes is `setting.lan-discovery.confirmYes`. Names the rows `setting.lan-discovery` and `setting.allowlist`. Room: 39 a line, question; three lines in English.
- `setting.lan-discovery.confirmYes`: "Continue". NordVPN's words. The yes of two questions: `setting.lan-discovery.confirm` ("Continue?") and `setting.dns-use.confirmOn` ("Set a custom DNS server anyway?"). It must answer both. "Go on", not "resume a pause". Room: 13, yes button.
- `setting.protection`: "Real-time protection". A switch on the Settings tab. NordVPN's feature name, in English in every language. Room: 39, switch row.
- `setting.protection.help`: "Stop scams and phishing while the VPN is on". The line under it: what the feature does, only while the VPN is connected. Scams are fraud on the web, phishing are false pages that ask for passwords. Room: 47, switch row.
- `setting.protection.confirm`: "Turn off custom DNS? Real-time protection works with our default DNS servers only". NordVPN's words. The question when the user turns Real-time protection **on** and has DNS servers of their own: these are deleted then. It asks about custom DNS (`setting.dns`), not about Real-time protection. "Our" is NordVPN's. The yes is `setting.protection.confirmYes`. Room: 39 a line, question; three lines in English.
- `setting.protection.confirmYes`: "Turn off". NordVPN's words. The yes of four questions, each about another thing: custom DNS (`setting.protection.confirm`, `setting.dns-use.confirmOff`), the allowlist (`setting.allowlist-use.confirmOff`) and LAN discovery (`setting.allowlist-subnet.confirmPrivate`). So no pronoun or ending that fits only one of them, and the same verb as in the four questions. Not the word of `main.disconnect`. Room: 13, yes button.

### Security and privacy

The page, from top to bottom: Post-quantum encryption, Allowlist, Custom DNS, LAN discovery, Firewall, Route traffic through the VPN, Firewall mark, Ignore ARP requests, Encrypted Client Hello.

- `setting.security`: "Security and privacy". NordVPN's words. The row of the Settings tab that opens this page, and the bold title over the page. `setting.killswitch.turnOnFirewall` names it. A heading: nouns. Room: 41, arrow row.
- `setting.security.help`: "Encryption and network settings". The line under the row: what is on the page. "Settings" belongs to both words. Room: 50, arrow row.
- `setting.post-quantum`: "Post-quantum encryption". NordVPN's words. A switch: encryption that also a quantum computer cannot break. `protocol.postQuantumOn` names it twice. Alone on a line of the tooltips it says that the connection has it. Room: 39, switch row.
- `setting.post-quantum.help`: "Only available with the NordLynx protocol". NordVPN's words. The line under it, always, also while it is on. Subject: this encryption. With another protocol the switch is dimmed. Same pattern as `setting.ech.needsWhisper`. Room: 47, switch row.

### The allowlist

- `setting.allowlist`: "Allowlist". NordVPN's words. The row that opens the page of the allowlist, and the title over the page. A list of ports and subnets whose traffic goes **past** the VPN: exceptions from the VPN, not a list of permitted sites or users. A name such as "list of exceptions" is fine. Texts that name the list use this word: `setting.lan-discovery.confirm`, `setting.allowlist-use`, `setting.allowlist-use.confirmOff`, `setting.allowlist-port.note`, `defaults.allowlist`. Room: 41, arrow row.
- `setting.allowlist-use`: "Use allowlist". NordVPN's words. The first row of the page, with a switch: on opens the fields to add entries. Room: 39, switch row.
- `setting.allowlist-use.help`: "Exclude ports and subnets from VPN protection". NordVPN's words. In two places: under `setting.allowlist-use`, and under `setting.allowlist` on the page before while the list is empty (else the entries stand there). Their traffic does not go through the VPN. A port is a number of the computer's network, not a harbour or a socket. Room: 47, switch row.
- `setting.allowlist-use.confirmOff`: "Turn off allowlist? This will delete all your previously added ports, port ranges, and subnets". NordVPN's words. The question when the switch goes off with entries on the list. The yes is `setting.protection.confirmYes`. Room: 39 a line, question; three lines in English.
- `setting.allowlist-port`: "Add a port or a range". The title of a row with a field, the buttons TCP+UDP, TCP and UDP, and **Add** (`setting.dns-add.add`). "A range" is a range of ports, like 3000-3010. Same verb as the button. Room: 46, field row.
- `setting.allowlist-port.invalid`: "Invalid format. Example: 3000-3010". Under that title in the warning color, while the typed text is no port and no range from 1 to 65535. Same pattern in `setting.allowlist-subnet.invalid`, `setting.dns-add.invalid` and `setting.fwmark.invalid`: keep the first sentence the same in all four, and the example as it is. Room: 55, field row.
- `setting.allowlist-port.order`: "Start port can't be greater than end port". NordVPN's words. The same place, when the first number of a range is the larger one (3010-3000). The first and the last port of the range. Room: 55, field row.
- `setting.allowlist.duplicate`: "This is already on the list". The same place, for a port, a range or a subnet that the allowlist has. "This" can be any of the three, so use a neutral form. Compare `setting.dns-add.duplicate`. Room: 55, field row.
- `pair.none`: "Double VPN has no server for these two countries with your protocol right now". An error over the map after a press on a pair of countries of Double VPN ("Sweden › Netherlands"): nothing was connected or changed. It can be so for now, or because the protocol in use has no Double VPN at all (NordWhisper). "Your protocol" is the VPN protocol that is set. The names of the countries stand on the row that was pressed. Room: 56 a line, notice.
- `list.changed`: "Not added: NordVPN's settings have just been changed elsewhere. Check them and try again". An error over the map after a press on **Add** on the pages of the allowlist and custom DNS: a moment ago something was changed in a terminal or in NordVPN's app, so the panel did not add the entry. The typed text stays in the field. "Them" is the settings. "Not added" is about a port, a subnet or a server: a neutral form. Room: 56 a line, notice.
- `setting.allowlist-port.note`: "Allowlisted ports may accept incoming connections from any external source outside your network". NordVPN's words. A grey note under the field for ports, always: a warning that somebody from the internet may reach these ports of this computer. "May" is a possibility, not a permission. Room: 60 a line, up to three lines, note.
- `setting.allowlist-subnet`: "Add a subnet". NordVPN's words. The title of the next row with a field and **Add**. A subnet is a range of IP addresses, like 192.168.1.0/24. Room: 46, field row.
- `setting.allowlist-subnet.invalid`: "Invalid format. Example: 192.168.1.0/24". Under it in the warning color, while the typed text is no IPv4 subnet. See `setting.allowlist-port.invalid`. Room: 55, field row.
- `setting.allowlist-subnet.confirmOverlap`: "Remove overlapping subnets? The range you are trying to add includes these subnets of the list, and they will be deleted:". The question after **Add** when the new subnet covers subnets that are on the allowlist. Under it, after an empty line, the panel lists them ("192.0.2.0/26, 192.0.2.128/26"), so the text ends with a colon. The yes is `setting.allowlist-subnet.confirmYes`: the old ones go, the new one is added. "The list" is the allowlist. Room: 39 a line, question; four lines in English.
- `setting.allowlist-subnet.confirmYes`: "Remove". NordVPN's words. The yes of that question, with the verb the question starts with. It removes the old subnets, not the one just typed. Room: 13, yes button.
- `setting.allowlist-subnet.confirmPrivate`: "Private subnet can't be added while LAN discovery is on. Turn off LAN discovery?". The question after **Add** for a private subnet (192.168..., 10...) while `setting.lan-discovery` is on. The yes is `setting.protection.confirmYes`; it only turns LAN discovery off, and the user presses **Add** again. A private subnet is one of a home or office network. Room: 39 a line, question; three lines in English.
- `setting.allowlist-subnet.confirmLarge`: "Traffic to this range will bypass the VPN and Kill Switch, and sites there will see your real IP address. Add it anyway?". The question after **Add** for a very large subnet (/8 or wider), before it goes on the list. Over it stands the range, "0.0.0.0 - 255.255.255.255"; "this range" is that one. "Real IP address": the one without the VPN. The yes is `setting.dns-add.add`. Under it `setting.allowlist-subnet.confirmOverlap` can follow. Room: 39 a line, question; four lines in English.
- `setting.allowlist-subnet.large`: "Adding this subnet range may be unsafe. The subnet range you entered is too large and may allow unprotected traffic to enter or leave your device". NordVPN's words. A warning over the map, with the title `setting.allowlist` in the warning color, after a very large subnet (/8 or wider). It is on the list already; the text only warns. "Unprotected": not in the VPN. "Your device" is this computer. Room: 56 a line, notice.

### Custom DNS

- `setting.dns`: "Custom DNS". NordVPN's words. The row that opens the page, and the title over the page: DNS servers that the user has chosen in place of NordVPN's. DNS finds the address of a site by its name. "Custom" is "of your own", not "of a customer". `setting.protection.confirm`, `setting.dns-use.confirmOff` and `setting.dns-use.confirmOn` name it. Room: 41, arrow row.
- `setting.dns-use`: "Use custom DNS". NordVPN's words. The first row of the page, with a switch. Room: 39, switch row.
- `setting.dns-use.help`: "Add up to three DNS servers". NordVPN's words. In two places: under `setting.dns-use`, and under `setting.dns` on the page before while there are no servers (else their addresses stand there). An order to the user, or "up to three can be added". Room: 47, switch row.
- `setting.dns-use.confirmOff`: "Turn off custom DNS? This will remove all your previously added DNS servers". NordVPN's words. The question when the switch goes off with servers on the list. The yes is `setting.protection.confirmYes`. The first sentence as in `setting.protection.confirm`. Room: 39 a line, question; two lines in English.
- `setting.dns-use.confirmOn`: "Real-time protection will be turned off. It works only with the default DNS. Set a custom DNS server anyway?". NordVPN's words. The question when the switch goes on while Real-time protection is on. "It" is Real-time protection; "the default DNS" is NordVPN's own. The yes is `setting.lan-discovery.confirmYes`, "Continue". Room: 39 a line, question; three lines in English.
- `setting.dns-add`: "Add a DNS server". The title of a row with a field and **Add**. Room: 46, field row.
- `setting.dns-add.help`: "Enter its IPv4 address". The line under it. An order to the user; "its" is the server's. "Enter" is "type", not the key. Room: 55, field row.
- `setting.dns-add.duplicate`: "This server is already on the list". NordVPN's words. In the place of that line, in the warning color, when the typed address is on the list. Room: 55, field row.
- `setting.dns-add.note`: "Using third-party DNS may limit website availability. NordVPN's own DNS may answer in place of some servers, and then their filters do not work". The first sentence is NordVPN's. A grey note under the field, always. Third-party DNS: a DNS server that is not NordVPN's; with it some sites may not open. "Some servers" are DNS servers that the user has added: NordVPN may answer for them without a word, and then a server that should block, for example, adult sites blocks nothing. "Their" is of those servers. Room: 60 a line, up to three lines, note; the English fills three.
- `setting.dns.blocked`: "NordVPN blocks home DNS with the VPN on". In the warning color under a server with a private address, like 192.168.1.1, while `setting.firewall` is on. "Home DNS" is a DNS server in the user's own network, such as a Pi-hole; NordVPN's firewall blocks it for as long as the VPN is on, and then no site opens by its name. The line stands there with the VPN off too. A fact, not an error of the user. Room: 50, beside the delete button.
- `setting.dns-add.add`: "Add". NordVPN's words. The button at the end of three fields: a DNS server, a port, a subnet. So a form that fits all three. Same verb as in their titles. Also the yes of the question `setting.allowlist-subnet.confirmLarge`. Room: 10, beside the field and the protocol buttons.
- `setting.dns-add.invalid`: "Invalid format. Example: 1.1.1.1". Under `setting.dns-add` in the warning color, while the typed text is no IPv4 address. See `setting.allowlist-port.invalid`. Room: 55, field row.

### Firewall, routing, ARP, ECH

- `setting.firewall`: "Firewall". NordVPN's words. A switch on **Security and privacy**: whether NordVPN may use the firewall. Texts that name it: `setting.killswitch.turnOnFirewall`, `setting.killswitch.needsFirewall`, `firewall.killSwitchOn`. Room: 39, switch row.
- `setting.firewall.help`: "Let NordVPN use the system firewall". The line under it. The firewall is a part of the operating system; the user allows NordVPN to set its rules. Room: 47, switch row.
- `firewall.killSwitchOn`: "Firewall is needed for Kill Switch to work. Turn off Kill Switch first". NordVPN's words. An error over the map after the user has tried to turn `setting.firewall` off while Kill Switch is on: nothing was changed. The second sentence tells the user what to do. Room: 56 a line, notice.
- `setting.fwmark`: "Firewall mark". NordVPN's words. The title of a row with a field and **Save**. A number, like 0xe1f1, that NordVPN puts on its network packets so that firewall rules can find them (a netfilter "fwmark"). A tag or label: not a grade, a brand or a bookmark. `setting.fwmark.restart` names it. Room: 46, field row.
- `setting.fwmark.help`: "Mark VPN packets for your firewall rules". The line under it while `setting.firewall` is on. "Mark" is a verb: NordVPN puts the number on the packets. The rules are the user's own, made outside the panel. Room: 55, field row.
- `setting.fwmark.invalid`: "Invalid format. Example: 0x1234". In the place of that line, in the warning color, while the typed text is no such number. See `setting.allowlist-port.invalid`. Room: 55, field row.
- `setting.fwmark.save`: "Save". NordVPN's words. The button at the end of this field. Room: 35, beside the field.
- `setting.fwmark.restart`: "Restart NordVPN's service or the computer to use the new firewall mark". A note over the map, with the title `setting.fwmark`, after a new mark was saved, or after `defaults.restore` has put back another one. The mark works only after the restart, and the panel does not restart anything, so it is an order to the user with two ways. "Service" as in `state.daemonDown`. Room: 56 a line, notice.
- `setting.routing`: "Route traffic through the VPN". A switch, on for almost everybody. Off, the VPN is connected but carries nothing. A verb: send the traffic into the VPN. The noun of it stands in `state.routingOff`, `state.routingOffNoFirewall` and `routing.meshnetOn`; where the two do not look alike, take the noun here too. Room: 39, switch row.
- `setting.routing.help`: "When off: no internet while the VPN is on". The line under it, on or off, while `setting.firewall` is on. It says what happens if this switch is off: with the VPN connected the computer has no internet. Room: 47, switch row.
- `setting.routing.helpNoFirewall`: "When off: traffic is not in the VPN". The same line while `setting.firewall` is off: then the traffic goes past the VPN. The first words as in `setting.routing.help`, the rest as in `state.routingOffNoFirewall`. Room: 47, switch row.
- `setting.routing.reconnect`: "If the internet does not come back, reconnect". A note over the map, with the title `setting.routing`, after the switch has gone on again while the VPN is connected. An order to the user with a condition: usually the internet works again by itself. "Reconnect" is the button `main.reconnect`. Room: 56 a line, notice.
- `routing.meshnetOn`: "Meshnet uses traffic routing. Turn it off first: nordvpn set meshnet off". An error over the map after the user has tried to turn `setting.routing` off while Meshnet, another feature of NordVPN's, is on. "It" is Meshnet, not the routing. After the colon stands a command for a terminal, letter by letter. Room: 56 a line, notice.
- `setting.arp-ignore`: "Ignore ARP requests". A switch, on by default: the computer does not answer other devices of the local network that ask for the address of the VPN. ARP is the way devices of one network find each other. A verb: the computer ignores them. Room: 39, switch row.
- `setting.arp-ignore.help`: "Do not reveal the VPN to the local network". The line under it while it is on: what it is good for. The devices of the local network cannot find out about the VPN. Not an order to the user. Room: 47, switch row.
- `setting.arp-ignore.off`: "Turn it on unless your network needs ARP". The line under it while it is **off**: advice to the user. "It" is this switch; it should be on, and off only for a network that needs the answers. It shows only while the switch is off, so never "leave it on". Room: 47, switch row.
- `setting.ech`: "Encrypted Client Hello". A switch. The name of a web standard, in English in every language. Also a line of the tooltips, as `setting.post-quantum`. Room: 39, switch row.
- `setting.ech.help`: "Encrypt the server name as the VPN connects". The line under it with the protocol NordWhisper: the network does not see the name of the server at the moment of the connect. Room: 47, switch row.
- `setting.ech.needsWhisper`: "Only available with the NordWhisper protocol". The same line with any other protocol; a dash stands in the place of the switch. Same pattern as `setting.post-quantum.help`. Room: 52, beside the dash.
- `setting.reconnect`: "Reconnect to apply changes". NordVPN's words. The caption, in a brighter color, after `setting.post-quantum` was changed while the VPN is connected or paused, or `setting.ech` while it is connected: the new value works only after a reconnect. An order to the user, with the verb of the button `main.reconnect`; not a promise that the panel does it. It stands right over that button, or in a pause over `main.resume`. Room: 53, caption.

### General

The page, from top to bottom: Notifications, Tray icon, App performance data, Default settings.

- `setting.notify`: "Notifications". NordVPN's words. A switch: NordVPN's own messages on the desktop. Room: 39, switch row.
- `setting.notify.help`: "NordVPN alerts on connect and disconnect". The line under it while `setting.tray` is on. Read it as "alerts of NordVPN's when the VPN connects and disconnects". A noun or a verb, both are true. Room: 47, switch row.
- `setting.notify.needsTray`: "Only available with Tray icon on". In the place of that line while `setting.tray` is off: then NordVPN sends no notifications, also with this switch on. Subject: the notifications. It holds the words of `setting.tray`, the next row. Same pattern as `setting.killswitch.needsFirewall`. Room: 47, switch row.
- `setting.tray`: "Tray icon". A switch: NordVPN's own icon in the tray, the row of small program icons in the bar. Room: 39, switch row.
- `setting.tray.help`: "NordVPN's own icon, beside this plugin's". The line under it. "This plugin's" is the shield icon of this panel: with the switch on the bar has two icons for NordVPN. "Beside" is "in addition to". Room: 47, switch row.
- `setting.analytics`: "App performance data". In two places: a switch on **General**, and the third bold heading on the consent screen, over `consent.performance`. Data about how NordVPN's program works and is used; not the speed of the VPN and not the user's sites. Same words as in `consent.title`. Room: 39, switch row.
- `setting.analytics.help`: "Share it with NordVPN to improve the app". The line under the switch. "It" is the data; "the app" is NordVPN's, not this panel. What happens when it is on. Room: 47, switch row.
- `setting.general`: "General". NordVPN's words. The row of the Settings tab that opens this page, and the title over the page. "General settings": the form that the language uses for such a group. Room: 41, arrow row.
- `setting.general.help`: "Notifications, tray icon, defaults". The line under the row: what is on the page. The first two are the titles `setting.notify` and `setting.tray`; "defaults" is the row `defaults.title`, the way back to the default settings. Room: 50, arrow row.

### The protocol

- `setting.protocol`: "Protocol". NordVPN's words. The title of the row with the four buttons NordLynx, UDP, TCP and Whisper, with no line under it: the way the VPN sends its data. Room: 46, field row; 11 beside the buttons, and a longer one sends them to a line of their own, which costs the place of a row and which no test reports.
- `protocol.nordlynx`: "NordLynx: WireGuard, the fastest". The tooltip of the button NordLynx: it is built on WireGuard, and is the fastest protocol. Room: tooltip.
- `protocol.udp`: "OpenVPN over UDP". The tooltip of the button UDP. "Over" is "by way of": the protocol OpenVPN sent by UDP. Room: tooltip.
- `protocol.tcp`: "OpenVPN over TCP, for networks that block UDP". The tooltip of the button TCP. Room: tooltip.
- `protocol.whisper`: "NordWhisper, for networks that block VPNs". The tooltip of the button Whisper. "Networks that block VPNs" as in `group.Obfuscated`. Room: tooltip.
- `protocol.confirm`: "Reconnect to change protocol? To apply this change, we'll reconnect you to the VPN". NordVPN's words. The question after a press on another protocol while the VPN is connected or paused. "We" is NordVPN. The yes is `protocol.reconnect`: it changes the protocol and connects to the same place again. Room: 39 a line, question; three lines in English.
- `protocol.confirmWithout`: "Reconnect to change protocol? %1 is not available with %2, so we'll reconnect you without it". The same question when the connection uses a server group that the new protocol does not have. %1 is the group, in English ("Double VPN", "Onion Over VPN", "Dedicated IP", "Obfuscated", "Dedicated Server"); %2 is the protocol ("NordWhisper", "NordLynx", "OpenVPN (UDP)", "OpenVPN (TCP)"). "It" is the group, %1. The first sentence as in `protocol.confirm`. The yes is `protocol.reconnect`. Room: 39 a line, question; four lines in English.
- `protocol.confirmServer`: "Reconnect to change protocol? %1 is not available with %2, so we'll reconnect you to another server in the same city". The same question when the user chose one server and the new protocol cannot use it. %1 is that server: a country from `country.<CODE>` and a number ("Poland #318"); a language in which "available" has a gender or that needs an article says "the server" before it. %2 is the protocol, as in `protocol.confirmWithout`. The first sentence as in `protocol.confirm`. The yes is `protocol.reconnect`. Room: 39 a line, question; four lines in English.
- `protocol.reconnect`: "Reconnect now". NordVPN's words. The yes of these three questions. The verb of `main.reconnect`; when "now" does not fit, leave it out, and when "again" does not fit either, "connect" is enough, as the question says the rest. Room: 13, yes button.
- `protocol.postQuantumOn`: "This setting is not compatible with post-quantum encryption. To use it, turn off post-quantum encryption first". NordVPN's words. An error over the map after a press on UDP, TCP or Whisper while `setting.post-quantum` is on: nothing was changed. "This setting" and "it" are the protocol just pressed, not the encryption. The user turns off the switch `setting.post-quantum`; use its title. Room: 56 a line, notice.

## Default settings: `defaults`

- `defaults.title`: "Default settings". The title of the last row of **General**, with the button `defaults.restore`. The settings NordVPN has after the installation. Also the title over an error after **Restore**. A noun phrase. Room: 46, button row; 35 beside the English button.
- `defaults.help`: "Kill Switch and your login do not change". The line under it: what the button does **not** reset (`setting.analytics` stays too, and the line does not say so). Kill Switch keeps its value, and the user stays logged in. Room: 55, button row; 42 beside the English button.
- `defaults.restore`: "Restore". The button of that row, and the yes of the question it opens. Puts the default settings back: not "repair", "recover data" or "undo". Same verb as the question starts with. Room: 13, yes button.
- `defaults.confirm`: "Restore NordVPN's default settings? The VPN disconnects. Kill Switch stays as it is, and you stay logged in". The question while the VPN is connected and Kill Switch is off. "The VPN disconnects" is what will happen. The yes is `defaults.restore`. Under it may stand `defaults.dns` and `defaults.allowlist`. Room: 39 a line, question; four lines in English.
- `defaults.confirmOff`: "Restore NordVPN's default settings? Kill Switch stays as it is, and you stay logged in". The same question while the VPN is not connected (off or paused). The same words as in `defaults.confirm`, without the second sentence. Room: 39 a line, question; three lines in English.
- `defaults.confirmKillSwitch`: "Restore NordVPN's default settings? The VPN disconnects. Kill Switch stays on, so there is no internet until you connect again. You stay logged in". The same question while the VPN is connected and Kill Switch is on. "Connect again" is the VPN. The third sentence as in `account.signOutConfirmKillSwitch`. Room: 39 a line, question; five lines in English.
- `defaults.allowlist`: "Everything on your allowlist will be removed". The last paragraph of these questions when the allowlist has entries. A consequence, so future or passive. The word of `setting.allowlist`. Room: 39 a line, question.
- `defaults.dns`: "Your own DNS servers will be removed". A paragraph before `defaults.allowlist` when the user has added DNS servers. Those the user has added, not servers the user owns. Room: 39 a line, question.

## The account and the subscription: `account`, `plan`

- `account.title`: "Account". NordVPN's words. The title of a row at the end of the Settings tab, with the email under it and the button `account.signOut`. The user's NordVPN account. Room: 46, button row; 32 beside the English button.
- `plan.title`: "Subscription". NordVPN's word. The title of the row under it, with NordVPN's text in English under it ("Active until Aug 14, 2027") and the button `plan.manage`. What the user pays for, not a list of plans to buy. The word of `plan.unknown`. Room: 46, button row; 33 beside the English button.
- `plan.manage`: "Manage". The button of the row Subscription: opens the user's subscriptions in Nord Account in the browser. Look at or change the subscription. Room: as short as the English, as it takes its width from the subscription's text; button row.
- `plan.unknown`: "Subscription unknown". The line under Subscription when NordVPN has not told the subscription. The panel does not know it; it does not say that there is none. Room: 55, button row; 40 beside the English button.
- `account.unknown`: "Email unknown". The line under Account when NordVPN has not told the email address. Room: 55, button row; 39 beside the English button.
- `account.signOut`: "Log out". NordVPN's words. The button of the row Account, and the yes of the question it opens. Of the NordVPN account on this computer. The opposite of `signin.submit`; not `main.disconnect`. The next four keys start with this verb. Room: 13, yes button.
- `account.signOutConfirm`: "Log out of NordVPN on this computer? The VPN disconnects". The question while the VPN is connected and Kill Switch is off. The second sentence is what will happen. The yes is `account.signOut`. Room: 39 a line, question; two lines in English.
- `account.signOutConfirmKillSwitch`: "Log out of NordVPN on this computer? The VPN disconnects. Kill Switch stays on, so there is no internet until you connect again". The same while the VPN is connected and Kill Switch is on. "Connect again" is the VPN, after a new login. Room: 39 a line, question.
- `account.signOutConfirmOff`: "Log out of NordVPN on this computer?". The same while the VPN is not connected and Kill Switch is off. "Off" in the key is the VPN. Room: 39 a line, question.
- `account.signOutConfirmOffKillSwitch`: "Log out of NordVPN on this computer? Kill Switch stays on, so there is no internet until you connect again". The same while the VPN is not connected and Kill Switch is on: there is no internet now, and it stays so. The four questions use the same sentences. Room: 39 a line, question.
- `account.tokenValid`: "You are logged out. Your access token is still valid and can be used to log in again until you revoke it in Nord Account". The last line of the login screen, after a logout by a user who had logged in with an access token. A warning in a calm tone: whoever has the token can still log in. "Revoke" is "make invalid", on Nord Account's web page. Here "logged out" is the event that has just happened. Room: 64 a line, login line, wraps.

### Account details

The page that the last row of the Settings tab opens. Four rows that only say something, then three documents of NordVPN's with the button **Open**, which is Omarchy's own word. The third document is `consent.policy`; Dedicated IP and Dedicated Server are names, and no text of this file.

- `setting.account-details`: "Account details". The row that opens this page, and the bold title over the page. What NordVPN knows about the user's account: "details of the account" or "about the account". It stands right under Account and Subscription, so not the same word as `account.title` alone. Room: 41, arrow row.
- `setting.account-details.help`: "Date created, MFA, terms". The line under the row: what is on the page. The date the account was created, multi-factor authentication, and NordVPN's terms. MFA stays in Latin letters. Room: 50, arrow row.
- `setting.account-created`: "Account created". NordVPN's words. A title with a date under it, "Jan 3, 2020" in English: the day the user made the NordVPN account. "Date of creation" is as good. Room: 46.
- `setting.mfa`: "Multi-factor authentication (MFA)". NordVPN's words. A title with NordVPN's "Turned on" or "Turned off" under it: whether a login to the account asks for more than the password. The usual name in the language, with "(MFA)" after it. Room: 46.
- `terms.title`: "Terms of Service". NordVPN's words. The title of a document of NordVPN's, with its site under it. The name that `consent.essential` has for it. Room: 35, button row, beside the English button, and as much less as **Open** is longer than that. It must fit beside the button: on two lines it cuts the last row of the first view.
- `renewal.title`: "Auto-renewal terms". NordVPN's words. The same for the rules by which a subscription goes on and is paid for by itself. When it does not fit, "renewal terms" is enough; where that could be read as "update the terms", name the subscription. Room: 35, as `terms.title`.

## The login: `signin`

The screen when nobody is logged in, from top to bottom: the line and the button about Kill Switch (only when it matters), the browser card, the field for an access token with its button, the button `signin.tokens`, a line about the text in the field, an error, and `account.tokenValid`.

- `signin.title`: "Log in to NordVPN". NordVPN's words. The bold title of the browser card, which is one large button. The same verb as `signin.submit`. Room: 46, card title.
- `signin.help`: "Opens the login page in your browser. Allow it to open NordVPN when it asks". The grey text of the card. First what a press does (subject: the card). Then an order to the user: "it" is the browser, which will ask after the login if it may open the program NordVPN. Room: 55 a line, card, wraps.
- `signin.waiting`: "Finish in the browser. Nothing opened? Press to try again, or paste an access token below". In the place of `signin.help` for 10 minutes after the press. Orders to the user: finish the login there; if no page has opened, press this card again; or use the field under it. Room: 55 a line, card, wraps.
- `signin.killSwitch`: "Kill Switch is blocking the login. Turn it off for now to continue, or paste an access token". The first two sentences are NordVPN's. At the top while Kill Switch is on: with no VPN the browser has no internet, so the browser card is dimmed. "It" is Kill Switch, turned off with the button `signin.killSwitchOff`. A token works with Kill Switch on. Room: 64 a line, login line, wraps.
- `signin.killSwitchOff`: "Turn off Kill Switch". NordVPN's words. The button under that line. Room: 52.
- `signin.killSwitchOn`: "Turn on Kill Switch". The same button after it has turned Kill Switch off here, until the login. A pair with `signin.killSwitchOff`. Room: 52.
- `signin.killSwitchStaysOff`: "Kill Switch is off, and stays off after you log in". The line over that button then. A warning: nothing turns it on again but the user. Room: 64 a line, login line, wraps.
- `signin.timeout`: "NordVPN did not answer. Try again". An error in two places: under the login, when a login got no answer or the settings were not read yet; and over the map, when a command of the panel had no answer in 40 seconds, or when a change of the allowlist or the DNS servers could not read the settings first. So it says nothing about the login. The past: one try failed; compare `state.noAnswer`. Room: 56 a line, notice; 64, login line.
- `signin.offline`: "You're offline. Please check your internet connection and try again". NordVPN's words. An error under the login: the computer has no internet. The second sentence as in `pause.failed`. Room: 64 a line, up to three lines, login line.
- `signin.pasteToken`: "Or paste an access token". The grey text in the empty field under the browser card: "or" is the second way, after the card. Paste from the clipboard. Room: 50, as the search field.
- `signin.notSecret`: "This is not an access token. Copy it again, or make a new one in Nord Account". Under the login while the text in the field cannot be a token (a token is 32 to 256 letters and digits), and as an error after Enter. The first sentence is about the pasted text, the second is that of `signin.badToken`. Room: 64 a line, up to three lines, login line.
- `signin.badToken`: "We couldn't log you in - the access token is not valid. Copy it again, or make a new one in Nord Account". The first sentence is NordVPN's. An error under the login: the text looks like a token, but NordVPN has refused it (wrong, expired or revoked). "We" is NordVPN; "it" and "one" are the token. Room: 64 a line, up to three lines, login line.
- `signin.submit`: "Log in". NordVPN's words. The button beside the field, only while there is text in it: logs in with this token. The opposite of `account.signOut`. Room: 40; the button takes its width from the field.
- `signin.tokens`: "Get an access token". The last button, small, with a key icon: opens the page of Nord Account where the user makes access tokens. "Get" is "make one there", not "buy". Room: 52.
- `signin.working`: "Logging in…". Under the login while a login with a token runs. A process; subject: the panel or NordVPN. Room: 64, login line.

## The consent: `consent`

The screen before the first login: NordVPN asks if it may collect data about its program. A bold question, three headings with a text each, a link and two buttons. The third heading is `setting.analytics`. Saying no must be as easy as saying yes ([why](panel.md#login)), so keep a neutral tone. It is a question about the user's data: add nothing to its meaning and leave nothing out.

- `consent.title`: "Allow NordVPN to collect limited app performance data?". The question at the top, bold. The user answers with `consent.deny` or `consent.allow`. "Limited" is "only a part, few". The data of `setting.analytics`. Room: 51 a line, consent, wraps.
- `consent.privateTitle`: "Browsing activity". The first heading: which sites the user opens. A noun phrase. Room: 52 a line, consent, wraps.
- `consent.private`: "Your browsing activities remain private, regardless of your choice". NordVPN's words. The text under it. With a yes and with a no alike. Room: 57 a line, consent, wraps.
- `consent.essentialTitle`: "Essential data". The second heading: data that NordVPN gets in every case. "Essential" is "needed for the app to work". Room: 52 a line, consent, wraps.
- `consent.essential`: "NordVPN always gets the essential data it needs for the app to work. It also helps enforce NordVPN's Terms of Service, prevent fraud and keep its services secure". After NordVPN's words. The text under it. The first "it" is NordVPN, "It" in the second sentence is this data, "its services" are NordVPN's. Terms of Service is a document of NordVPN's: use its usual name in the language. Room: 57 a line, consent, wraps; three lines in English.
- `consent.performance`: "Helps NordVPN improve the app with aggregated usage data, to keep its features relevant to your needs and to fix issues faster". After NordVPN's words. The text under the third heading, `setting.analytics`. Subject: that data. "Aggregated" is "put together from many users". This is the data that the question is about. Room: 57 a line, consent, wraps; three lines in English.
- `consent.policy`: "Privacy Policy". NordVPN's words. In two places: a link that opens NordVPN's Privacy Policy in the browser, and the title of the last row on the page Account details. The usual name of such a document in the language. Room: 46, button row; 35 beside the English **Open**, and 52 on the consent screen.
- `consent.deny`: "Don't allow". The first button, selected at the start: a no to `consent.title`. A pair with `consent.allow`: the same verb with "not", equally friendly. Not "cancel" and not "later". Room: 25, consent button.
- `consent.allow`: "Allow". The second button: a yes. The verb of `consent.title`. Room: 25, consent button.

## The setup card: `setup`

One card when NordVPN cannot work on this computer: under the map, or under the head while the client is not installed. The whole card is a button that opens a terminal with Omarchy's installer.

- `setup.title`: "Set up NordVPN". The bold title of the card, in all three cases below. An order to the panel: make NordVPN ready to use. "Install" is wrong for two of the three. Room: 46, card title.
- `setup.notInstalled`: "The client is not installed. Opens a terminal that installs it and asks for your password". The grey text of the card with `state.notInstalled`. First what is wrong, then what a press does (subject: the card). "It" is the client, the program `nordvpn`. The password is the user's password on this computer, not that of NordVPN; same in the next one. Room: 55 a line, card, wraps.
- `setup.daemonDown`: "The nordvpnd service is not running. Opens a terminal that starts it and asks for your password". The same with `state.daemonDown`. "It" is the service. Room: 55 a line, card, wraps.
- `setup.noAccess`: "You are not allowed to use nordvpnd. Opens a terminal that adds you to the nordvpn group; then reboot". The same with `state.noAccess`. `nordvpnd` is the service. The group `nordvpn` is a user group of Linux. "Then reboot" is an order to the user: restart the computer after that. Room: 55 a line, card, wraps.

## A new version of the plugin: `update`

About this plugin, not about NordVPN's own program. %1 is a version like "1.2.0". The button stands at the right end of the head, beside the title, and under it a line beside the place or the state. That line takes its room from them, so each character of it costs one there.

- `update.action`: "Update". The button in the head when a newer version is out, and the button of the notification. A verb: opens a terminal that shows the changes and installs them after a yes. Room: as short as possible.
- `update.notes`: "What's new in %1". A small link under that button: opens the release notes in the browser. %1 is the new version. Room: as short as possible.
- `update.toastTitle`: "NordVPN plugin %1 is out". The title of the desktop notification, and a line of the bar tooltip. "Is out" is "has been published", not "is over" and not "is off". %1 is the new version of the plugin. Room: tooltip.
- `update.toastBody`: "You have %1. The update shows its changes before it installs them". The text of the notification. Here %1 is the version that is installed now. The second sentence says that nothing is installed without a look: "its" and "it" are the update, "them" the changes. Room: a notification, which is not a part of the panel.
- `update.restart`: "Restart shell". In the place of `update.action` when the new version is installed but the old one still runs: a press restarts Omarchy's desktop shell, which draws the bar and the panels. Not a terminal and not the computer. Room: as short as possible.
- `update.installed`: "%1 is installed". Under that button, small, with no link. %1 is the new version. Subject: the version. Room: as short as possible.
- `update.installedTip`: "NordVPN plugin %1 is installed. Restart the shell to run it". A line of the bar tooltip in the same case. An order to the user; "it" is the new version. The words of `update.restart`. Room: tooltip.

## The key hints: `keys`

One line in small grey letters at the bottom of the normal screen: which keys work here. Each part is a key and one word for what it does; the parts stand apart by " · " (space, U+00B7, space). The panel cuts the line at these, so keep them exactly, and do not use them inside a part. It leaves out a part whose key does nothing where the cursor is. The keys and arrows stay as they are, and right-to-left languages have [their marks](#rules-for-every-language). The words are short labels for what a key does, all in one form, and a word that comes back in another line is the same there.

- `keys.favorites` "↑↓ move · Enter connect · Ctrl+S star · Delete remove": on **Favorites**.<br>`keys.locations` "↑↓ move · Enter connect · Ctrl+S star": on **Locations** and **Specialty**, and while a search is on, on every tab. A search that finds nothing has no hints.<br>`keys.specialty` "↑↓ move · Enter connect · Ctrl+S star": not in use. It stays only because the last release asks for it ([why](how-it-works.md#an-update)).<br>`keys.settings` "↑↓ move · Enter toggle · ←→ protocol": on **Settings**.<br>`keys.page` "↑↓ move · Enter toggle · Esc back": on **Security and privacy**, **General**, **Account details** (with `keys.open` in it, or with no Enter), and **Custom DNS**, while the cursor is not on a server.<br>`keys.allowlist` "↑↓ move · Enter toggle · ←→ protocol · Esc back": on **Allowlist**, while the cursor is not on an entry.<br>`keys.entries` "↑↓ move · Enter/Delete remove · Esc back": on an entry of **Allowlist** or a server of **Custom DNS**. Both keys delete it.<br>`keys.autoconnect` "↑↓ move · Enter set · Esc back": over the places for auto-connect.<br>`keys.main` "↑↓ move · Enter press · %1 tabs": while the cursor is on the buttons under the map, as when the panel opens, on what can be pressed in the head, or on the tabs. %1 is "Alt+1–4", and on the tabs "←→".<br>`keys.open` "%1 open": one part alone, in the place of another part where the cursor is on something that opens. %1 is the key: "→ open" in a list in the place of "↑↓ move", "Enter open" in **Settings** in the place of "Enter toggle", on every row that is no switch, protocol or entry, but not on one that only says something. In a language that is read from the right the panel turns the arrow around.<br>`keys.close` "%1 close": the same on a row that is open and under it, with "←".<br>The words:
  - **move**: moves the cursor up and down.
  - **connect**: connects the VPN to the place at the cursor. The verb of `state.connecting`.
  - **star**: a verb, marks the place as a favorite or takes the mark away. "Favorite" is as good. Not a noun for a rating.
  - **remove**: in `keys.favorites` takes a place out of the tab, in `keys.entries` deletes an entry of the list.
  - **toggle**: turns the switch at the cursor on or off; it also presses the button of a row.
  - **press**: presses the button at the cursor, such as Reconnect.
  - **tabs**: the four tabs Favorites, Locations, Specialty, Settings; the keys change them. A plural noun, or a verb with it where the other parts have verbs.
  - **open**, **close**: show and hide what is under a row (the cities of a country), or, in **Settings**, go to a page, a question or a field. A pair of opposites; for "close" not the word of **back**, which another key has in the same line. The longest line that they stand in is `keys.favorites`, in the place of its first part.
  - **protocol**: chooses the protocol; in `keys.settings` that of the VPN, in `keys.allowlist` TCP or UDP for a port.
  - **back**: goes back one level.
  - **set**: saves the place at the cursor for auto-connect; it does not connect. As in `setting.autoconnect-place.set`.
  - Room: 64, key hints, for the whole line. The direction marks take none.

## The countries: `country`

- `country.<CODE>`: 150 names, one for each country in NordVPN's list of servers; the code is the two letters of ISO 3166 ("DE": "Germany"). The usual short form in the language ("Laos", not the full name of the state), as Omarchy or a map would write it, in its base form and with the capital letter of a name in a list.
  - **Where**: the title of a country's row on **Locations**, **Favorites**, in a search and in the places for auto-connect; before a server's number ("Japan #600") and beside another country ("Sweden › Netherlands #18"); after a city in the line under it ("Japan · 170 servers") and in `cityInCountry`; in the bar tooltip; and as the %1 of `hero.connectingTo`, `main.resumeTo` and `setting.autoconnect-place.set`. It stands alone, after a colon or after a comma. Only the text around it can bring a preposition ("Connecting to %1…"), and the name does not change then, so that text must do without a case.
  - **Order**: the panel sorts the countries by these names, not by the English ones.
  - **Search** finds a country by this name, by the English name and by the code, with or without accents: from the start of the name, from the start of a word, then anywhere. So the word that people look for should be in the name.
  - **City names** are always in English.
  - A country with no text here shows its English name from NordVPN.
  - Room: 38, list row; before the servers of a city it shares 46 with `servers`.

## Changing a text

- **The same change goes into all 50 files and into this page**: a new key gets its entry here, a changed English text gets a new look at its entry, and a removed key loses it, in the same PR. `tests/unit/texts.test.mjs` holds the keys and the English of this page against `en.json`; it does not see an explanation that is old.
- **A key that the last release asks for stays**, with its placeholders, until a release no longer needs it, and a text with other placeholders gets a new key ([why](how-it-works.md#an-update)).
- `node tools/check.mjs` checks that every file has the keys, each on the line it has in `en.json`, the plural forms and the placeholders. It does not see a translation that is old or too long; `node --test tests/unit/texts.test.mjs` sees most of the texts of one line that are [too long](#rooms).
- `tests/integration/run.sh --language <code> L10N- SIGN-` measures the texts of one language in the places that have a case in the [table](#rooms).
- `tools/look-panel.sh --language <code> --out file.png` with the options [above](#the-screen) draws a screen: look at each place that has changed.
- When the layout changes, measure the [rooms](#rooms) again: the width of the text item, or of what holds it, divided by the width of one character in its font.
