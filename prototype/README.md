# Prototype: a compact, tidier panel (#34)

This branch is never merged. It holds three variants of the panel, one commit each, and their screenshots in `shots/`. They were drawn offscreen with `tools/look-panel.sh` in the states connected, off, connecting, paused, signed-out and daemon-down; `cursor` has the keyboard cursor on a recent tile, `settings` shows the Settings tab. `main-*.png` is the panel before this work.

| Variant | Commit | Layout |
|---|---|---|
| A | `cd79172` | Same order as before: hero, map, place row, numbers, then the tiles, tabs and list; less space between the blocks |
| B | `d442c1a` | The connection on one card: the map, the place row and the numbers in one block |
| C | `92175af` | B, with the place moved into the hero (its flag and name), and one line under the map: country, server, address and pause |

Shared by all three:

- Favorites and recent places are two rows of one-line tiles that share the row equally (a country shows its flag and ISO code, a city its flag and name, a group its glyph and short name). As many fit as the width allows. The Recent section left the Locations list. A right click or `x`/`Delete` takes a tile out of its row.
- Kit parts: `Toggle` for the settings switches, `Card` for the setup and sign-in tiles, `CursorSurface` tiles with the theme's fills, `PanelSectionHeader`, one `Pulse.qml`, sizes on the type scale.
- The maintainer rejected two looks while the variants were built: tiles packed against the left edge (tiles now fill the row), and the kit's `ButtonGroup` as tabs (the old `Tabs.qml` stays).
- Duplicates removed: the Recent rows in the list (now tiles), and the Resume chip while paused, which did the same as the power switch.
