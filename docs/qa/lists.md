# Favorites, Locations and the search

The three lists of places. A row is the fastest server, a country, a city or a server group; a **current** row is the connection (accent glyph and bold accent title). The keys on these lists are in [keys.md](keys.md); this file checks what the lists hold and what their rows say and do. The rows come from `Rows.js` and `Catalog.js`, so most cases also run in `node`.

## Favorites tab

| ID | P | Run | Case | Expected |
|---|---|---|---|---|
| FAV-09 | 1 | sandbox, bar | Click Poland | Connects to Poland |
| FAV-11 | 1 | sandbox, bar | Connected to Poland; click Poland | Disconnects |
| FAV-19 | 1 | bar | Star a place; restart the shell (`omarchy-restart-shell`) | The star is kept (`favorites` in `~/.config/omarchy/shell.json`) |

## Locations tab

| ID | P | Run | Case | Expected |
|---|---|---|---|---|
| LOC-07 | 1 | sandbox, bar | Click `Fastest server` | Connects to the fastest server (`nordvpn connect`) |
