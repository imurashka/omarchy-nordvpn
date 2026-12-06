# Data, polling and safety

Where the panel's data comes from and how often, what is saved, and what keeps untrusted text harmless. The sources and their timing are in [how-it-works.md](../how-it-works.md#where-the-data-comes-from).

## Polling and commands

| ID | P | Run | Case | Expected |
|---|---|---|---|---|
| DATA-01 | 1 | node, sandbox | Panel closed, idle | `nordvpn status` runs every `refreshIntervalSec` seconds (10 by default; 3 to 600; 10 for a value that is not a number) |
| DATA-02 | 1 | node, sandbox | Panel open | `nordvpn status` every second |
| DATA-03 | 2 | node, sandbox | Panel closed, a connect running | Every 1.5 s until it ends |
| DATA-04 | 1 | sandbox | Open the panel | `nordvpn settings`, `groups` and `account` run once each |
| DATA-05 | 2 | sandbox | A `nordvpn` command hangs | After 10 s it is stopped and polling goes on |
| DATA-06 | 1 | sandbox | Every command the panel runs | An argument list, never a shell line with a value in it (`ps` shows `nordvpn connect de`, not `sh -c`) |
| DATA-07 | 2 | sandbox | `nordvpn` missing from the PATH; then put it back | The panel shows `Not installed`; within one poll after it is back, the normal panel |
| DATA-08 | 3 | bar | Panel closed for an hour | No `curl` runs (the load is read only while the panel is open; the catalog once a day when the panel opens) |

## The catalog

| ID | P | Run | Case | Expected |
|---|---|---|---|---|
| DATA-20 | 1 | sandbox | No cache; open the panel with the network up | The catalog downloads into `~/.cache/imurashka.nordvpn/countries.json`; the list fills with flags, counts and cities |
| DATA-21 | 1 | sandbox | Cache under a day old; restart the shell, open the panel | The list shows at once from the cache; nothing is downloaded |
| DATA-22 | 2 | sandbox | Cache older than a day; open the panel | The cached list shows at once; a fresh one replaces it when it lands |
| DATA-23 | 2 | sandbox | No cache, no network | The list falls back to `nordvpn countries`: names only (LOC-18) |
| DATA-24 | 2 | node | A catalog with a name over 80 characters, with `<` or a control character, a code that is not two capital letters, a latitude over 90 | Those entries are dropped; the rest load |
| DATA-25 | 2 | node | A catalog that is not JSON or not an array | No catalog from it; the old one stays |
| DATA-26 | 3 | sandbox | A download larger than 2 MB or slower than 20 s | Stopped; the cache is not replaced by a half file |
| DATA-27 | 2 | bar | Kill Switch on, disconnected (the firewall drops the panel's `curl`), no cache | The list falls back to `nordvpn countries`, which the daemon answers; `curl` gives up within its time limit; the panel never hangs |

## Server load

| ID | P | Run | Case | Expected |
|---|---|---|---|---|
| DATA-30 | 1 | sandbox, bar | Connected, open the panel | One request to `api.nordvpn.com/v1/servers?filters[servers.name]=Poland%20%23282&limit=1`; `LOAD` shows the load |
| DATA-31 | 2 | sandbox | The API answers about another server | `LOAD —` |
| DATA-32 | 2 | bar | Panel open for 3 minutes | The load is read again every minute |
| DATA-33 | 2 | sandbox | The server changes while the panel is open | The load shows `—`, then the new server's load |
| DATA-34 | 3 | node | A server name that is not `<Name> #<number>` | No request |

## Home and keyboard layouts

| ID | P | Run | Case | Expected |
|---|---|---|---|---|
| DATA-40 | 2 | node | `/usr/share/zoneinfo/Europe/Warsaw`, `.../posix/Europe/Warsaw`, `.../Poland`, `.../America/Argentina/Buenos_Aires` | Warsaw, Warsaw, Poland's biggest city, Buenos Aires |
| DATA-41 | 2 | sandbox | The first search that finds nothing | `layout_keys.py` runs once; not again while the panel stays open; again after it closes and opens |
| DATA-42 | 3 | sandbox | `python3` missing or `layout_keys.py` fails | The search works without retyping; no error shows |

## Saved settings

| ID | P | Run | Case | Expected |
|---|---|---|---|---|
| DATA-50 | 1 | bar | Star, connect, pick a pause length; look at `~/.config/omarchy/shell.json` | The widget's entry holds `favorites`, `recent`, `lastTarget`, `pauseLast`, and its other keys (`refreshIntervalSec`) unchanged |
| DATA-51 | 2 | sandbox | `favorites` in `shell.json` is not a list, or holds numbers | The panel shows no favorites and does not break; the next star writes a clean list |
| DATA-52 | 2 | sandbox | `pauseLast` is `2h` | `5m` is lit |
| DATA-53 | 2 | sandbox | `lastTarget` is a key the catalog does not know | `c`, right click and Resume connect to the fastest server |

## Safety of shown text

| ID | P | Run | Case | Expected |
|---|---|---|---|---|
| DATA-60 | 1 | node, sandbox | `nordvpn status` prints `Country: <b>X</b>` or a city with control characters | Shown as plain text, control characters as spaces, at most 80 characters |
| DATA-61 | 1 | node | `nordvpn account` prints the email | The email is never kept or shown |
| DATA-62 | 2 | node | An error line of 500 characters with ANSI colors | Colors stripped, cut to 200 characters, at most three lines in the panel |
| DATA-63 | 1 | node | A catalog city named `-rf` or `--help` | Dropped (a leading `-` would reach `nordvpn connect` as an option) |
