# The buttons under the map

What each button does to the connection, what the client is asked (`nordvpn ...`), and what the panel shows while and after, with the real client: these cases change the real connection. The sandbox runs the rest in `tools/cases/actions.js`.

## Quick connect, Cancel, Disconnect

| ID | P | Run | Case | Expected |
|---|---|---|---|---|
| ACT-01 | 1 | sandbox, bar | State `off`; click `Quick connect` | Runs `nordvpn connect` with no argument. The head shows `Connecting to Fastest server…`, the button turns to `Cancel`; then the head shows the place NordVPN picked |
| ACT-02 | 1 | sandbox, bar | After ACT-01 | The last place used is the fastest server (`lastTarget` `r`); the recent places do not list it |
| ACT-03 | 1 | sandbox, bar | State `connecting` (started in the panel); click `Cancel` | The connect stops at once and the panel turns to `off`. In 6.1.1 `nordvpn disconnect` does not cancel a connect: it waits until the tunnel is up, then takes it down. Only SIGINT to the running `nordvpn connect` cancels it |
| ACT-05 | 1 | sandbox, bar | State `connected`; click `Disconnect` | Runs `nordvpn disconnect`; the panel turns to `off`; the numbers turn to `—` |

## Reconnect

| ID | P | Run | Case | Expected |
|---|---|---|---|---|
| ACT-10 | 1 | sandbox, bar | Connected to Germany from the panel; click `Reconnect` | Runs `nordvpn connect de`; the head shows `Connecting to Germany…`, then Germany again (another server number is fine) |
| ACT-11 | 2 | sandbox, bar | Connected to New York from the panel; click `Reconnect` | Runs `nordvpn connect United_States New_York`; back in New York |
| ACT-12 | 2 | sandbox, bar | Connected through Quick connect; click `Reconnect` | Runs `nordvpn connect`: the fastest server stays the fastest server, which may be in another country |
| ACT-13 | 1 | sandbox, bar | Connected through Double VPN from the panel; click `Reconnect` | Connects through Double VPN again, not to the exit country as a plain server |
| ACT-14 | 2 | sandbox, bar | Connected through Onion Over VPN from the Specialty tab; click `Reconnect` | Connects through Onion Over VPN again |
| ACT-15 | 2 | bar | Last place used Germany; connect to Sweden from a terminal; open the panel; click `Reconnect` | Connects to Sweden, the place `nordvpn status` names, not Germany |
| ACT-16 | 3 | bar | Connect from a terminal to a server by name (`nordvpn connect pl318`); click `Reconnect` | Connects to the city of that server (Warsaw, Poland); the same server is not kept. Known limit |

## Pause and Resume

| ID | P | Run | Case | Expected |
|---|---|---|---|---|
| ACT-21 | 1 | sandbox, bar | ACT-20, then click `15m` | Runs `nordvpn pause 15m`. The row closes; the head shows `Paused · 14:59 left`, counting down; the buttons are `Resume now` and `Disconnect` |
| ACT-24 | 1 | bar | ACT-20, then click the numbers card, the head or the list | The lengths close; the click does nothing else |
| ACT-25 | 2 | bar | ACT-20, then click the map | The lengths stay open (the map is inside the card that holds them) |
| ACT-28 | 1 | bar | Paused; wait until the time is up | The client connects by itself to the same server it used before; the panel shows the connection, without a click |
| ACT-29 | 1 | sandbox, bar | Paused after a connect to Germany in the panel; click `Resume now` | Connects to Germany again and the pause ends (a plain `nordvpn connect` would pick the recommended server, so Resume must pass the place) |
| ACT-30 | 2 | bar | Connect to Sweden from a terminal, pause from a terminal, open the panel, click `Resume now` | Resumes to Sweden, the place paused, not the last place used in the panel |
| ACT-31 | 1 | sandbox, bar | Paused; click `Disconnect` | The client prints `Pause canceled. You are disconnected from the VPN.` (exit 0); the panel shows `off`; once the pause time has passed the client is still off |
| ACT-32 | 3 | bar | Pause for 5m, close the panel, wait 5 minutes | The bar icon turns from paused to connected by itself within the widget's interval |

## Connecting to another place

| ID | P | Run | Case | Expected |
|---|---|---|---|---|
| ACT-40 | 1 | sandbox, bar | State `connected` to Poland; click Germany in Locations | Runs `nordvpn connect de` (the client switches servers itself); the head ends on Germany; Germany becomes the first recent place |
| ACT-41 | 2 | sandbox, bar | A connect to Germany runs; click Sweden | The Germany connect is cancelled, then Sweden connects at once; the head ends on Sweden; the recent places get Sweden, not Germany. (A second `nordvpn connect` while one runs exits 0 with `Connecting to NordVPN is already in progress.` and changes nothing) |
