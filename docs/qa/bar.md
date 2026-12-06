# The bar icon and IPC

What the icon in the bar shows and does with the panel closed, and the calls `omarchy-shell imurashka.nordvpn <call>` takes. The glyphs are in `Labels.barGlyph`.

## The icon

| ID | P | Run | Case | Expected |
|---|---|---|---|---|
| BAR-01 | 1 | sandbox, bar | State `connected` | Closed shield with a check (`F099D`), in the bar's foreground, not urgent |
| BAR-02 | 1 | sandbox, bar | State `off`, Kill Switch off | Open shield (`F099C`), not urgent |
| BAR-03 | 1 | sandbox, bar | State `connecting` | The connecting shield (`F11A2`) |
| BAR-04 | 1 | sandbox, bar | State `paused` | The paused shield (`F199B`) |
| BAR-05 | 1 | sandbox, bar | State `blocked` (Kill Switch on, no tunnel) | The blocking shield (`F0ECC`) in the urgent color |
| BAR-06 | 1 | sandbox, bar | State `daemon-down` | The service-down glyph (`F0ADD`) in the urgent color |
| BAR-07 | 1 | sandbox, bar | State `no-access` | The no-access glyph (`F0BC5`) in the urgent color |
| BAR-08 | 2 | sandbox | State `not-installed` | The open shield (`F099C`); the icon is not urgent (nothing on the machine is broken, the client is missing) |
| BAR-09 | 2 | sandbox | State `signed-out` | The open shield, not urgent |
| BAR-10 | 2 | sandbox | State `connected` with Kill Switch on | The connected shield, not the blocking one: the tunnel is up, so nothing is blocked |
| BAR-11 | 2 | bar | Hover the icon in each state | Tooltip: `NordVPN: Warsaw, Poland` while connected; otherwise the state's text (`Not protected`, `Connecting…`, `Paused · 4:32 left`, `Kill Switch is blocking the internet`, `Service not running`, `No access to the service`, `Not installed`, `Signed out`) |
| BAR-15 | 2 | bar | Hover the icon while connected through `Fastest server` | Tooltip `NordVPN: Fastest server › Warsaw, Poland` |
| BAR-12 | 3 | bar | Hover the icon while connected through Double VPN | Tooltip names the exit, `NordVPN: Amsterdam, Netherlands` |
| BAR-13 | 2 | bar | Connect or disconnect from a terminal with the panel closed | The icon follows within the widget's interval (10 s by default) |
| BAR-14 | 2 | bar | Set the widget's interval to 3 s in the bar settings, change the state from a terminal | The icon follows within 3 s |

## Clicks

| ID | P | Run | Case | Expected |
|---|---|---|---|---|
| BAR-20 | 1 | bar | Left click with the panel closed | The panel opens under the icon |
| BAR-21 | 1 | bar | Left click with the panel open | The panel closes |
| BAR-22 | 1 | bar | State `off`; right click | Connects to the last place used (Poland with the default settings); the icon turns to connecting, then connected; the panel stays closed |
| BAR-23 | 1 | bar | State `connected`; right click | Disconnects; the icon turns to the open shield |
| BAR-24 | 2 | bar | State `connecting`; right click | The connect is cancelled; the icon turns to the open shield |
| BAR-25 | 2 | bar | State `paused`; right click | Connects to the last place used, which ends the pause |
| BAR-26 | 2 | bar | State `blocked`; right click | Connects to the last place used; Kill Switch stops blocking once the tunnel is up |
| BAR-27 | 3 | bar | No place used yet (`lastTarget` unset); state `off`; right click | Connects to the fastest server (`nordvpn connect` with no argument) |
| BAR-28 | 3 | bar | Middle click | The state, settings, groups and account are read again; nothing else changes |
| BAR-29 | 2 | bar | Move the widget to a left or right bar (`omarchy bar move imurashka.nordvpn --section ...` on a vertical bar); left click | The icon fits the bar; the panel opens beside it and fits on the screen |

## IPC

`omarchy-shell imurashka.nordvpn <call> [argument]`. A call that answers prints its answer.

| ID | P | Run | Case | Expected |
|---|---|---|---|---|
| IPC-01 | 2 | bar | `toggle`, then `toggle` | Opens the panel, then closes it |
| IPC-02 | 3 | bar | `open`, `show`, `close`, `hide` | `open` and `show` open the panel; `close` and `hide` close it; each twice in a row changes nothing the second time |
| IPC-03 | 1 | bar | State `off`; `connect c:DE` | Prints `ok`; connects to Germany; Germany becomes the first recent place and the last place used |
| IPC-04 | 2 | bar | State `off`; `connect "t:US:New York"` | Prints `ok`; connects to New York, United States (`nordvpn connect United_States New_York`) |
| IPC-05 | 2 | bar | State `off`; `connect g:Double_VPN` | Prints `ok`; connects through Double VPN |
| IPC-06 | 2 | bar | State `off`; `connect r` | Prints `ok`; connects to the fastest server |
| IPC-07 | 2 | bar | `connect ""` | Prints `ok`; connects to the last place used |
| IPC-08 | 2 | sandbox | `connect c:XX`, `connect t:DE:Atlantis`, `connect x`, `connect "c:de"` | Prints `unknown target` each time; nothing runs |
| IPC-09 | 3 | sandbox | The catalog is not loaded yet (no cache, no network); `connect c:DE` | Prints `unknown target`: a country key needs the catalog. Known limit |
| IPC-10 | 1 | bar | State `connected`; `disconnect` | Prints `ok`; disconnects |
| IPC-11 | 2 | bar | `toggleVpn` in states `off`, `connected`, `connecting`, `paused` | Prints `ok`; does what the right click does (BAR-22 to BAR-25) |
| IPC-12 | 2 | bar | Panel closed; `openView settings` | Prints `ok`; the panel opens on the Settings tab |
| IPC-13 | 2 | bar | Panel closed; `openView specialty`, then `openView locations`, then `openView favorites` | Each opens the panel on that tab |
| IPC-14 | 3 | bar | `openView foo` | Prints `unknown view`; the panel does not open |
| IPC-15 | 1 | bar | `status` in states `off`, `connecting`, `connected`, `paused` | Prints `disconnected`, `connecting`, `connected`, `paused` |
| IPC-16 | 3 | sandbox | `status` in `daemon-down` and `not-installed` | Prints `disconnected` (the call knows the connection only). Known limit; the README lists the four values |

## Texts outside the panel

| ID | P | Run | Case | Expected |
|---|---|---|---|---|
| BAR-40 | 2 | bar | The widget in the bar's settings | Name `NordVPN`; the description and the setting `Status check while the panel is closed (seconds)` are true of what the panel does |
| BAR-41 | 2 | node | `manifest.json` description | Describes the panel as it is now (no favorites as tiles, no power switch) |
| BAR-42 | 2 | node | `README.md` and `GLOSSARY.md` | Every feature, key and IPC call they name works as written; no word for a part the panel no longer has (tiles, power switch, hero switch) |
