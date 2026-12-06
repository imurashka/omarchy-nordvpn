.pragma library
.import "Rows.js" as Rows

// The panel's keyboard cursor. It sits in one area of the page at a time
// (setup, sign-in, hero, pause, favorites, recents, tabs, content) and,
// inside it, on one item. Every function takes the cursor and the page and
// returns a new cursor or what to do; the panel applies it, scrolls and
// focuses.
//
// cursor: { active, area, view, pauseIndex, favIndex, recentIndex, locIndex,
//           groupIndex, settingIndex, protocolIndex, expandedCode }
//   `active` is false until a key moves the cursor or the mouse points.
// page:   { areas, tabs, pause, favTiles, recentTiles, rows, groups,
//           settingIds, protocolCount, currentProtocol }
//   `tabs` and `pause` are lists of values; `rows`, `groups` and the tiles
//   on show in each one-line row of tiles are lists of rows (Rows.js);
//   `currentProtocol` is the index of the protocol in use.

// The areas of the page, top to bottom, for what the panel shows.
function areas(vpn, showPause, favCount, recentCount) {
  if (!vpn.installed || vpn.problem) return ["setup"]
  if (vpn.loggedIn === false) return ["signin"]
  var list = ["hero"]
  if (showPause) list.push("pause")
  if (favCount > 0) list.push("favorites")
  if (recentCount > 0) list.push("recents")
  list.push("tabs", "content")
  return list
}

// The row of tiles an area holds and the cursor's index in it.
var TILES = { favorites: ["favTiles", "favIndex"], recents: ["recentTiles", "recentIndex"] }

function clampIndex(index, count) {
  return Math.max(0, Math.min(count - 1, index))
}

function copy(cursor) {
  var out = {}
  for (var k in cursor) out[k] = cursor[k]
  return out
}

// Moves into the next or previous area. Entering the content from above
// lands on its first item, from below on its last.
function stepArea(c, page, delta) {
  var i = page.areas.indexOf(c.area)
  if (i < 0) {
    c.area = page.areas.length > 0 ? page.areas[page.areas.length - 1] : "content"
    return c
  }
  c.area = page.areas[clampIndex(i + delta, page.areas.length)]
  var tiles = TILES[c.area]
  if (tiles) c[tiles[1]] = clampIndex(c[tiles[1]], page[tiles[0]].length)
  if (c.area !== "content") return c
  if (c.view === "locations") c.locIndex = Math.max(0, delta < 0 ? Rows.lastSelectable(page.rows) : Rows.firstSelectable(page.rows))
  else if (c.view === "specialty") c.groupIndex = 0
  else c.settingIndex = 0
  return c
}

// An arrow key: dx and dy are -1, 0 or 1. The first key only shows the
// cursor where it is.
function move(cursor, page, dx, dy) {
  var c = copy(cursor)
  if (!c.active) {
    c.active = true
    if (page.areas.indexOf(c.area) < 0) c.area = "content"
    return c
  }
  if (page.areas.indexOf(c.area) < 0) c.area = page.areas.length > 0 ? page.areas[0] : "content"
  if (c.area === "content") return moveInContent(c, page, dx, dy)
  if (dy !== 0) return stepArea(c, page, dy)
  var tiles = TILES[c.area]
  if (tiles) c[tiles[1]] = clampIndex(c[tiles[1]] + dx, page[tiles[0]].length)
  if (c.area === "pause") c.pauseIndex = clampIndex(c.pauseIndex + dx, page.pause.length)
  else if (c.area === "tabs") c.view = page.tabs[clampIndex(page.tabs.indexOf(c.view) + dx, page.tabs.length)]
  return c
}

function moveInContent(c, page, dx, dy) {
  if (c.view === "locations") {
    var rows = page.rows
    var row = rows[c.locIndex]
    // Right opens a country's cities, left closes them, and left on a city
    // goes back to its country.
    if (dx > 0 && row && row.type === "country" && row.expandable && !row.expanded) { c.expandedCode = row.target.code; return c }
    if (dx < 0 && row && row.type === "country" && row.expanded) { c.expandedCode = ""; return c }
    if (dx < 0 && row && row.type === "city" && row.nested) {
      for (var i = c.locIndex; i >= 0; i--) if (rows[i].type === "country") { c.locIndex = i; break }
      c.expandedCode = ""
      return c
    }
    if (dy === 0) return c
    var next = Rows.stepIndex(rows, c.locIndex, dy)
    if (next === c.locIndex && dy < 0) return stepArea(c, page, -1)
    c.locIndex = next
  } else if (c.view === "specialty") {
    if (dy < 0 && c.groupIndex <= 0) return stepArea(c, page, -1)
    c.groupIndex = clampIndex(c.groupIndex + dy, page.groups.length)
  } else {
    var ids = page.settingIds
    // Left and right on the protocol card pick a protocol.
    if (ids[c.settingIndex] === "protocol" && dx !== 0) {
      c.protocolIndex = clampIndex(c.protocolIndex + dx, page.protocolCount)
      return c
    }
    if (dy < 0 && c.settingIndex <= 0) return stepArea(c, page, -1)
    c.settingIndex = clampIndex(c.settingIndex + dy, ids.length)
    if (ids[c.settingIndex] === "protocol") c.protocolIndex = page.currentProtocol
  }
  return c
}

// Enter: what the item under the cursor does, or null.
//   { action: "setup" | "login" | "power" }
//   { action: "pause", value }      a pause chip
//   { action: "choose", row }       connect to the row, or disconnect from it
//   { action: "setting", id }       a Settings card
function activate(c, page) {
  if (!c.active) return null
  if (c.area === "setup") return { action: "setup" }
  if (c.area === "signin") return { action: "login" }
  if (c.area === "hero") return { action: "power" }
  if (c.area === "pause") return page.pause.length > 0 ? { action: "pause", value: page.pause[Math.min(c.pauseIndex, page.pause.length - 1)] } : null
  var tile = tileAt(c, page)
  if (TILES[c.area]) return tile ? { action: "choose", row: tile } : null
  if (c.area !== "content") return null
  if (c.view === "locations") return page.rows[c.locIndex] ? { action: "choose", row: page.rows[c.locIndex] } : null
  if (c.view === "specialty") return page.groups[c.groupIndex] ? { action: "choose", row: page.groups[c.groupIndex] } : null
  return { action: "setting", id: page.settingIds[c.settingIndex] }
}

// The tile under the cursor, or null.
function tileAt(c, page) {
  var tiles = TILES[c.area]
  return tiles ? page[tiles[0]][c[tiles[1]]] || null : null
}

// F: the key to star or unstar, or "". On a recent tile it stars the place,
// which moves it up to the favorites.
function favoriteKey(c, page) {
  if (!c.active) return ""
  var row = tileAt(c, page)
  if (c.area === "content" && c.view === "locations") row = page.rows[c.locIndex]
  else if (c.area === "content" && c.view === "specialty") row = page.groups[c.groupIndex]
  return row && row.key ? row.key : ""
}

// x or Delete: the tile to take out of its row, or null:
// { list: "favorites" | "recent", key }. A favorite is unstarred, a recent
// place dropped.
function removal(c, page) {
  var row = c.active ? tileAt(c, page) : null
  return row ? { list: c.area === "favorites" ? "favorites" : "recent", key: row.key } : null
}

// Up and Down in the search field: the first key puts the cursor on the
// list's first row, the next ones step through it, and up from the first
// row leaves the list as it does outside the field.
function searchStep(cursor, page, dy) {
  var c = copy(cursor)
  if (!c.active || c.area !== "content") {
    c.active = true
    c.area = "content"
    c.locIndex = Math.max(0, Rows.firstSelectable(page.rows))
  } else if (dy < 0 && c.locIndex <= Rows.firstSelectable(page.rows)) {
    return move(c, page, 0, -1)
  } else {
    c.locIndex = Rows.stepIndex(page.rows, c.locIndex, dy)
  }
  return c
}

// After the page changes under the cursor: an area that went away, a row
// that is now a header or gone, a tile that was removed or no longer fits.
function fit(cursor, page) {
  var c = copy(cursor)
  if (page.areas.indexOf(c.area) < 0) c.area = page.areas.length > 0 ? page.areas[page.areas.length - 1] : "content"
  if (c.locIndex >= page.rows.length || !Rows.isSelectable(page.rows[c.locIndex])) c.locIndex = Math.max(0, Rows.firstSelectable(page.rows))
  if (c.favIndex >= page.favTiles.length) c.favIndex = Math.max(0, page.favTiles.length - 1)
  if (c.recentIndex >= page.recentTiles.length) c.recentIndex = Math.max(0, page.recentTiles.length - 1)
  return c
}
