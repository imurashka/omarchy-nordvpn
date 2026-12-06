# Data, polling and safety

Where the panel's data comes from and how often, what is saved, and what keeps untrusted text harmless. The sources and their timing are in [how-it-works.md](../how-it-works.md#where-the-data-comes-from).

## Polling and commands

| ID | P | Run | Case | Expected |
|---|---|---|---|---|
| DATA-08 | 3 | bar | Panel closed for an hour | No `curl` runs (the load is read only while the panel is open; the catalog once a day when the panel opens) |

## The catalog

| ID | P | Run | Case | Expected |
|---|---|---|---|---|
| DATA-27 | 2 | bar | Kill Switch on, disconnected (the firewall drops the panel's `curl`), no cache | The list falls back to `nordvpn countries`, which the daemon answers; `curl` gives up within its time limit; the panel never hangs |

## Server load

| ID | P | Run | Case | Expected |
|---|---|---|---|---|
| DATA-30 | 1 | sandbox, bar | Connected, open the panel | One request to `api.nordvpn.com/v1/servers?filters[servers.name]=Poland%20%23282&limit=1`; `LOAD` shows the load |
| DATA-32 | 2 | bar | Panel open for 3 minutes | The load is read again every minute |

## Saved settings

| ID | P | Run | Case | Expected |
|---|---|---|---|---|
| DATA-50 | 1 | bar | Star, connect, pick a pause length; look at `~/.config/omarchy/shell.json` | The widget's entry holds `favorites`, `recent`, `lastTarget`, `pauseLast`, and its other keys (`refreshIntervalSec`) unchanged |
