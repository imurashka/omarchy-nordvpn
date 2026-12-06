# States of the client

What the panel shows in each state of the client, block by block, top to bottom: the head, the map, the caption and buttons under it, the numbers, the message line, the setup or sign-in card, the search, the tabs and the key hints. Every text is checked for truth: it must say what is really going on. What the buttons do is in [actions.md](actions.md).

The layout rule: the blocks never come and go with the connection, so the panel keeps one height while NordVPN works (connected, off, connecting, paused, blocked). Only setup and sign-in replace the lower blocks.

## The head

| ID | P | Run | Case | Expected |
|---|---|---|---|---|
| ST-01 | 1 | sandbox | State `connected` | Glyph: the connected shield in the accent color, full opacity. Title `NordVPN`, beside it `NORDLYNX` small and grey. Line: 🇵🇱 flag, then `Warsaw, Poland · #282` in the foreground color |
| ST-22 | 1 | sandbox | Connected through `Fastest server` (ST-01 otherwise) | Line: the fastest-server glyph and `Fastest server ›`, then 🇵🇱 and `Warsaw, Poland · #282`: the way in first, then where NordVPN put you |
| ST-23 | 2 | sandbox | Connected through Onion Over VPN (`Group: Onion Over VPN`) | Line: the group's glyph and `Onion Over VPN ›`, then the flag and the place. Double VPN keeps its two flags (ST-02) |
| ST-24 | 2 | sandbox | ST-22, then the client reconnects by itself to the same server (after a pause, or a network change) | The line still starts with `Fastest server ›` |
| ST-02 | 1 | sandbox | State `double` | Line: `🇬🇧 › 🇳🇱` then `Amsterdam, Netherlands · #10`: entry flag, then exit flag, then the exit place |
| ST-03 | 1 | sandbox | State `off` | Glyph: open shield, foreground color at 60% opacity. Line: `Not protected` in the dim color, no flag, no gap where the flag would be |
| ST-04 | 1 | sandbox | State `connecting` after Quick connect in the panel | Glyph and line pulse. Line: the fastest-server glyph and `Connecting to Fastest server…` |
| ST-05 | 2 | sandbox | State `connecting` after a click on Germany | Line: 🇩🇪 and `Connecting to Germany…`, pulsing |
| ST-06 | 2 | sandbox | State `connecting` after a click on Double VPN | Line: the Double VPN glyph and `Connecting to Double VPN…` |
| ST-07 | 2 | sandbox | State `connecting`, started from a terminal (the panel did not start it; the status prints only `Status: Connecting`) | Line: `Connecting…`, no flag |
| ST-08 | 1 | sandbox | State `paused` with `Pause time left: 04:32` | Glyph: the paused shield, 60% opacity. Line: `Paused · 4:32 left`; it counts down each second while the panel is open |
| ST-09 | 3 | sandbox | State `paused` with `Pause time left: 01:02:03` | Line: `Paused · 1:02:03 left` |
| ST-10 | 3 | sandbox | State `paused` without a `Pause time left` line | Line: `Paused` |
| ST-11 | 1 | sandbox | State `blocked` | Glyph: the blocking shield in the urgent color. Line: `Kill Switch is blocking the internet` |
| ST-12 | 1 | sandbox | State `daemon-down` | Glyph: the service-down glyph, urgent. Line: `Service not running`. No protocol beside the title |
| ST-13 | 1 | sandbox | State `no-access` | Glyph: the no-access glyph, urgent. Line: `No access to the service`. No protocol |
| ST-14 | 1 | sandbox | State `not-installed` | Line: `Not installed`. No protocol |
| ST-15 | 1 | sandbox | State `signed-out` | Line: `Signed out`. No protocol |
| ST-16 | 2 | sandbox | Protocol OpenVPN UDP, then OpenVPN TCP, then NordWhisper | Beside the title: `UDP`, `TCP`, `WHISPER` |
| ST-17 | 3 | sandbox | State `off` | The protocol still shows: it is the protocol the next connect uses, from `nordvpn settings` |
| ST-18 | 2 | sandbox | Connected, and `nordvpn status` prints no `Country` line | Line: `Protected`, no flag |
| ST-19 | 3 | sandbox | Connected to a country the catalog does not know (catalog empty or names only) | Line: the place as `nordvpn status` names it, no flag |
| ST-20 | 2 | sandbox | State `connected`, language `ar` | The server number reads `#282`, not `282#` |
| ST-21 | 3 | sandbox | Connected to a server with a long city and country name, at the narrowest panel | The line ends with `…`; it never wraps or pushes the title |

## The map

| ID | P | Run | Case | Expected |
|---|---|---|---|---|
| MAP-01 | 2 | sandbox | Time zone `Europe/Warsaw`, state `off` | Land as dots; home as a white dot on Warsaw; favorites (Poland, United Kingdom, New York) as rings; no server dot, no arc |
| MAP-02 | 1 | sandbox | State `connected` to Amsterdam, home Warsaw | The server as an accent dot on Amsterdam that pulses; an arc from home to it with a packet running along |
| MAP-03 | 3 | sandbox | State `connected` to Warsaw, home Warsaw | The server dot on Warsaw; no arc, since the two points are less than two dots apart |
| MAP-04 | 2 | sandbox | State `connecting` to Germany | The arc grows from home toward Germany |
| MAP-05 | 2 | sandbox, bar | State `paused` (the status prints only `Status` and `Pause time left`) | The map shows where the paused connection was, the arc dashed and still. Today the status names no place while paused, so the map can only know it from the panel |
| MAP-06 | 2 | sandbox | State `blocked` | The accent parts of the map drawn in the urgent color |
| MAP-07 | 3 | sandbox | Time zone `Poland` (an old one-word zone) | Home on Poland's city with the most servers |
| MAP-08 | 3 | sandbox | Time zone `UTC` or a city Nord has no server in | No home dot; the server alone, no arc |
| MAP-09 | 2 | sandbox | Language `ar` | The map is not mirrored: America on the left |
| MAP-10 | 3 | bar | Panel open while connected | The packet moves smoothly; closing the panel stops the animation (no CPU use while closed) |
| MAP-11 | 3 | sandbox | State `not-installed` | The map and its card are hidden |

## The caption and the buttons under the map

| ID | P | Run | Case | Expected |
|---|---|---|---|---|
| ST-30 | 1 | sandbox | State `off` | Caption `Your IP is visible`. One button, `Quick connect`, across the row, in the selected fill |
| ST-31 | 1 | sandbox | State `connecting` | Caption `Finding the server`. One button, `Cancel` |
| ST-32 | 1 | sandbox | State `connected` | Caption `Your IP 187.15.162.116` (the IP `nordvpn status` prints, which is the VPN server's). Buttons `Reconnect`, `Pause`, `Disconnect`, none filled |
| ST-33 | 1 | sandbox | State `paused` | Caption `Back on by itself when the time is up`. Buttons `Resume now` (selected fill) and `Disconnect` |
| ST-34 | 1 | sandbox | State `connected`; press `Pause` | Caption `Pause for how long?`. The row turns into one frame of `5m`, `15m`, `30m`, `1h`; `5m` lit the first time |
| ST-35 | 2 | sandbox | State `blocked` | Caption must not say `Your IP is visible`: Kill Switch blocks all traffic, so no IP is visible. One button, `Quick connect` |
| ST-36 | 2 | sandbox | Connected, `nordvpn status` prints no `IP` line | Caption empty; the row keeps its height |
| ST-37 | 2 | sandbox | Each state; compare the height of the panel | One height in `off`, `connecting`, `connected`, `paused`, `blocked` and with the pause lengths open |
| ST-38 | 3 | sandbox | Language `ru` and `lt`, state `connected` | `Reconnect`, `Pause`, `Disconnect` fit uncut; the row stays full |
| ST-39 | 1 | sandbox | States `daemon-down`, `no-access`, `signed-out` | No caption and no buttons under the map |

## The numbers

| ID | P | Run | Case | Expected |
|---|---|---|---|---|
| ST-50 | 1 | sandbox | State `connected` | Four columns: `UPTIME 3:25:58`, `DOWN 1.81 GiB`, `UP 3.26 GiB`, `LOAD` with the server's load as `NN%` and a meter under it; a rule between the columns |
| ST-51 | 1 | sandbox | State `off` | All four values `—`; no meter fill |
| ST-52 | 2 | bar | Panel open while connected | Uptime and traffic move every second |
| ST-53 | 2 | sandbox | Load above 80% | The meter in the urgent color |
| ST-54 | 2 | sandbox | The load API fails or answers about another server | `LOAD —` |
| ST-55 | 2 | sandbox | State `paused` (the status prints only `Status` and `Pause time left`) | All four values `—` |
| ST-56 | 3 | sandbox | Uptime under an hour (`Uptime: 4 minutes 5 seconds`) | `4:05` |
| ST-57 | 2 | sandbox | States `daemon-down`, `no-access`, `signed-out`, `not-installed` | The numbers card is hidden |

## The message line

| ID | P | Run | Case | Expected |
|---|---|---|---|---|
| ST-60 | 2 | sandbox | A connect fails with `nordvpn` printing an error | The first line of the error under the numbers, in the urgent color, at most three lines |
| ST-61 | 2 | sandbox | A setting changes and the CLI prints a line | The line under the numbers in the dim color; gone after about 3.5 s |
| ST-62 | 3 | sandbox | An error shows; close and open the panel | The error is gone or is still true. An error about an action long past must not stay |
| ST-63 | 2 | sandbox | An error shows; start another action | The error clears when the action starts |

## Setup and sign-in

| ID | P | Run | Case | Expected |
|---|---|---|---|---|
| ST-70 | 1 | sandbox | State `not-installed` | One card `Set up NordVPN`: `The client is not installed. Opens a terminal that installs it and asks for your password`. No search, tabs, list or key hints |
| ST-71 | 1 | sandbox | State `daemon-down` | The card says `The nordvpnd service is not running. Opens a terminal that starts it and asks for your password` |
| ST-72 | 1 | sandbox | State `no-access` | The card says `You may not use the nordvpnd service. Opens a terminal that adds you to the nordvpn group; then reboot` |
| ST-73 | 1 | sandbox | State `signed-out` | One card `Sign in to NordVPN`, `Opens a terminal that takes you to the browser and back`. No search, tabs or list |
| ST-74 | 1 | sandbox | Open the panel in each of ST-70 to ST-73 | The card has the cursor at once; `Enter` presses it |
| ST-75 | 1 | bar | Click the setup card | A floating terminal runs `omarchy-install-service-nordvpn`; when it ends and NordVPN works, the panel shows the normal blocks without a restart |
| ST-76 | 2 | bar | State `no-access`; run the setup card, do not reboot | The panel still shows `No access to the service`: the group applies after a new login. The card's text says to reboot |
| ST-77 | 1 | bar | Click the sign-in card; finish the login in the browser | The panel shows the normal blocks within 3 s of the login, without reopening |
| ST-78 | 2 | bar | Click the sign-in card; close the terminal without logging in | The panel stays on the sign-in card; after 2 minutes it stops checking the account |
| ST-79 | 2 | bar | Stop `nordvpnd` while the panel is open; start it again | The panel turns to `Service not running` within a second, then back to normal; settings, groups and account are read again |
