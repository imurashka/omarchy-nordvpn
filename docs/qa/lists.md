# Favorites, Locations and the search

The three lists of places. A row is the fastest server, a country, a city or a server group; a **current** row is the connection (accent glyph and bold accent title). The keys on these lists are in [keys.md](keys.md); this file checks what the lists hold and what their rows say and do. The rows come from `Rows.js` and `Catalog.js`, so most cases also run in `node`.

## Favorites tab

| ID | P | Run | Case | Expected |
|---|---|---|---|---|
| FAV-01 | 1 | node, sandbox | Default settings | Rows: `Fastest server` first; then Poland, United Kingdom, New York (the favorites, in the order starred, each with a filled star); a `Recent` header; then Netherlands, Double VPN, Germany, Sweden, Tokyo. Poland is a favorite, so it is not repeated under Recent |
| FAV-02 | 1 | sandbox | Default settings | The favorites have no header of their own; the tab's name heads them |
| FAV-03 | 2 | node, sandbox | Favorites only, no recent places | No `Recent` header |
| FAV-04 | 2 | node, sandbox | Recent places only | No favorites rows; `Recent` header, then the places |
| FAV-05 | 2 | sandbox | No favorites, no recent places, open the Favorites tab with `1` or a click | `Fastest server`, then a line that says how to add a place (star a row, or connect to one) |
| FAV-06 | 1 | sandbox | A favorite country row | Flag, the country's name, under it `N servers · N cities`; a chevron when it has more than one city |
| FAV-07 | 1 | sandbox | A favorite city row (New York) | Flag, `New York`, under it `United States · N servers` |
| FAV-08 | 2 | sandbox | A recent group row (Double VPN) | The group's glyph and `Double VPN`; no line under it |
| FAV-09 | 1 | sandbox, bar | Click Poland | Connects to Poland |
| FAV-10 | 1 | sandbox | Connected to Poland | The Poland row is current |
| FAV-11 | 1 | sandbox, bar | Connected to Poland; click Poland | Disconnects |
| FAV-12 | 2 | sandbox | Click Poland's chevron | Poland's cities open under it, indented; the list stays where it was |
| FAV-13 | 2 | sandbox | Poland open; click Warsaw | Connects to Warsaw, Poland |
| FAV-14 | 1 | sandbox | Click the star of New York | New York leaves the favorites; it shows under Recent only if it is a recent place |
| FAV-15 | 1 | sandbox | Hover Sweden (recent), click its star | Sweden moves up to the favorites, last; it leaves Recent |
| FAV-16 | 2 | sandbox | Star 51 places | The favorites keep 50; the oldest beyond 50 is dropped |
| FAV-17 | 2 | sandbox | A favorite whose place left the catalog (`c:XX`, `t:DE:Atlantis`) | It is not listed and does not break the list; it stays saved, so it comes back if the place does |
| FAV-18 | 2 | sandbox | Catalog from `nordvpn countries` only (no API, no cache) | Favorites saved by ISO code (`c:PL`) cannot be matched to a names-only catalog. Expected: they still show, by their saved key, or the tab says the server list is loading. Not: an empty tab that looks like the favorites were lost |
| FAV-19 | 1 | bar | Star a place; restart the shell (`omarchy-restart-shell`) | The star is kept (`favorites` in `~/.config/omarchy/shell.json`) |
| FAV-20 | 2 | sandbox | Connect to Quick connect | The fastest server never shows under Recent |
| FAV-21 | 2 | sandbox | Connect to a group through Specialty | The group shows under Recent with its glyph |
| FAV-22 | 1 | sandbox | Connected to Germany; Favorites tab; `↓` to `Fastest server`, `Enter` | Connects to the fastest server: one key from the tab the panel opens on |

## Locations tab

| ID | P | Run | Case | Expected |
|---|---|---|---|---|
| LOC-01 | 1 | sandbox | Open the Locations tab | First row `Fastest server`, `The one NordVPN recommends right now`; then the header `N countries` with the catalog's count; then every country |
| LOC-02 | 1 | sandbox | English | Countries sorted by their English name, A to Z |
| LOC-03 | 2 | sandbox | Russian | Countries sorted by their Russian name (`Австралия` first), named in Russian; cities stay in English |
| LOC-04 | 2 | sandbox | Language with no `country.<CODE>` name for a country | That country shows its English name from the catalog |
| LOC-05 | 1 | sandbox | Each country row | Flag, name, `N servers · N cities` (the city part only with more than one city); a chevron only with more than one city |
| LOC-06 | 2 | sandbox | `header.countries` and `servers` with 1 | `1 country`, `1 server`, `1 city`: the singular form |
| LOC-07 | 1 | sandbox, bar | Click `Fastest server` | Connects to the fastest server (`nordvpn connect`) |
| LOC-08 | 1 | sandbox | Connected through Quick connect, the `Fastest server` row, or Reconnect after them; NordVPN picked Warsaw, Poland | `Fastest server` is current; Poland and Warsaw are not (the connection was not made to them). A click on `Fastest server` disconnects; a click on Poland connects to Poland itself, so the connection is pinned there |
| LOC-21 | 2 | sandbox | LOC-08, then `nordvpn connect de` from a terminal | Once the server changes without the panel, `Fastest server` is no longer current; Germany is |
| LOC-09 | 1 | sandbox | Connected to Warsaw, Poland; open Poland | Both Poland and Warsaw are current |
| LOC-10 | 1 | sandbox | Connected to Warsaw; click Kraków under Poland | Connects to Kraków (`nordvpn connect Poland Krakow` or the name the CLI takes); does not disconnect |
| LOC-11 | 1 | sandbox | Connected to Warsaw; click Poland | Disconnects (the country row is current) |
| LOC-12 | 2 | sandbox | Connected through Double VPN, exit the Netherlands | The Netherlands row is not current (the connection is Double VPN, not the Netherlands); the Double VPN card on Specialty is |
| LOC-13 | 2 | sandbox | `fastest server` star | The fastest-server row has no star (it is the same as Quick connect) |
| LOC-14 | 1 | sandbox | Star Sweden on Locations, open Favorites | Sweden is the last favorite |
| LOC-15 | 2 | sandbox | Scroll to the bottom, open a country there | The list stays at the bottom; it does not jump to the top |
| LOC-16 | 2 | sandbox | Catalog empty and loading | `Loading the server list…` in place of the list |
| LOC-17 | 2 | sandbox | Catalog empty, not loading (no network, no client list) | `No server list yet` |
| LOC-18 | 2 | sandbox | Catalog from `nordvpn countries` only | Countries by name, a globe for the flag, no counts, no chevrons; a click connects by name (`nordvpn connect United_Kingdom`) |
| LOC-19 | 3 | sandbox | A country whose name has an apostrophe (Lao People's Democratic Republic) | A click runs `nordvpn connect la` (by code); with a names-only catalog, `Lao_Peoples_Democratic_Republic` |
| LOC-20 | 3 | node | A city with spaces (`New York`) | `nordvpn connect United_States New_York` |

## Search

| ID | P | Run | Case | Expected |
|---|---|---|---|---|
| SRC-01 | 1 | node, sandbox | `germany` | Germany first |
| SRC-02 | 1 | node, sandbox | `ger` | Germany first (start of a name), then cities and countries that hold `ger` later |
| SRC-03 | 1 | node, sandbox | `de` | Germany first (its ISO code), then names starting with `de` (Denmark…) |
| SRC-04 | 1 | node, sandbox | `uk` | United Kingdom first |
| SRC-05 | 1 | node, sandbox | Language `ru`, `герм` | Germany (by its Russian name) |
| SRC-06 | 1 | node, sandbox | Language `ru`, `germ` | Germany (by its English name) |
| SRC-07 | 1 | node, sandbox | `sao paulo` | São Paulo: accents do not matter |
| SRC-08 | 2 | node, sandbox | `york` | New York (start of a word) |
| SRC-09 | 2 | node | `an` | Exact matches first, then starts of names, then starts of words, then anywhere; at most 120 rows |
| SRC-10 | 1 | sandbox | Layouts `us,ru`; type `пук` (the keys of `ger` on the Russian layout) | Germany: the query is retyped on the other layout because it finds nothing as typed |
| SRC-11 | 2 | sandbox | Layouts `us,ru`; type `ger` | Germany; the query is not retyped (it finds something as typed) |
| SRC-12 | 2 | sandbox | One layout only; `пук` | `No place or server by that name` |
| SRC-13 | 1 | sandbox | `double` | A `Specialty servers` header, Double VPN; no places header when no place matches |
| SRC-14 | 2 | sandbox | `vpn` | `Specialty servers` with every group whose name holds `VPN`, then `Countries and cities` with any place that holds it |
| SRC-15 | 2 | sandbox | `onion` | Onion over VPN |
| SRC-16 | 2 | sandbox | `obfus` on NordLynx | Nothing from Specialty (Obfuscated is a NordWhisper group); on NordWhisper, Obfuscated |
| SRC-17 | 1 | sandbox | Search, click a result | Connects to it; the query stays until the panel closes |
| SRC-18 | 2 | sandbox | Search `germany`, open its cities | The cities show under it in the results |
| SRC-19 | 2 | sandbox | Search `kill switch` or `protocol` | Nothing: settings are not searched (nine of them, all on one tab) |
| SRC-20 | 2 | sandbox | Search while on the Settings tab | The results replace the tab; clearing the query brings back the Settings tab |
| SRC-21 | 2 | sandbox | The search field's placeholder | `Search places and servers` |
| SRC-22 | 3 | sandbox | Type a query of 200 characters, or `<b>x</b>` | No error; nothing found; the text shows as typed (plain text) |
