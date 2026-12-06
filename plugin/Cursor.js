.pragma library
.import "Rows.js" as Rows

// The panel's keyboard cursor. It sits in one area of the page at a time
// (sign-in, hero, pause, favorites, tabs, content) and, inside it, on one
// item. Every function takes the cursor and the page and returns a new
// cursor or what to do; the panel applies it, scrolls and focuses.
//
// cursor: { active, area, view, pauseIndex, favIndex, locIndex, groupIndex,
//           settingIndex, protocolIndex, expandedCode }
//   `active` is false until a key moves the cursor or the mouse points.
// page:   { areas, tabs, pause, favTiles, favColumns, rows, groups,
//           settingIds, protocolCount, currentProtocol }
//   `tabs` and `pause` are lists of values; `rows`, `favTiles` and
//   `groups` are lists of rows (Rows.js); `currentProtocol` is the index of
//   the protocol in use.

// The areas of the page, top to bottom, for what the panel shows.
function areas(vpn, showPause, favCount) {
  if (!vpn.installed) return []
  if (vpn.loggedIn === false) return ["signin"]
  var list = ["hero"]
  if (showPause) list.push("pause")
  if (favCount > 0) list.push("favorites")
  list.push("tabs", "content")
  return list
}

function clampIndex(index, count) {
  return Math.max(0, Math.min(count - 1, index))
}

function copy(cursor) {
  var out = {}
  for (var k in cursor) out[k] = cursor[k]
  return out
}

function lastSelectable(rows) {
  for (var i = rows.length - 1; i >= 0; i--) if (Rows.isSelectable(rows[i])) return i
  return 0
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
  if (c.area === "favorites") c.favIndex = clampIndex(c.favIndex, page.favTiles.length)
  if (c.area !== "content") return c
  if (c.view === "locations") c.locIndex = delta < 0 ? lastSelectable(page.rows) : Math.max(0, Rows.firstSelectable(page.rows))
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
  if (c.area === "favorites") {
    var count = page.favTiles.length
    if (dx !== 0) { c.favIndex = clampIndex(c.favIndex + dx, count); return c }
    var next = c.favIndex + dy * page.favColumns
    if (next >= 0 && next < count) { c.favIndex = next; return c }
    // Down from a short last row lands on its last tile.
    if (dy > 0 && Math.floor(c.favIndex / page.favColumns) < Math.floor((count - 1) / page.favColumns)) { c.favIndex = count - 1; return c }
    return stepArea(c, page, dy)
  }
  if (dy !== 0) return stepArea(c, page, dy)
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
//   { action: "login" | "power" }
//   { action: "pause", value }      a pause chip, or "resume"
//   { action: "choose", row }       connect to the row, or disconnect from it
//   { action: "setting", id }       a Settings card
function activate(c, page) {
  if (!c.active) return null
  if (c.area === "signin") return { action: "login" }
  if (c.area === "hero") return { action: "power" }
  if (c.area === "pause") return page.pause.length > 0 ? { action: "pause", value: page.pause[Math.min(c.pauseIndex, page.pause.length - 1)] } : null
  if (c.area === "favorites") return page.favTiles[c.favIndex] ? { action: "choose", row: page.favTiles[c.favIndex] } : null
  if (c.area !== "content") return null
  if (c.view === "locations") return page.rows[c.locIndex] ? { action: "choose", row: page.rows[c.locIndex] } : null
  if (c.view === "specialty") return page.groups[c.groupIndex] ? { action: "choose", row: page.groups[c.groupIndex] } : null
  return { action: "setting", id: page.settingIds[c.settingIndex] }
}

// F: the key to star or unstar, or "".
function favoriteKey(c, page) {
  if (!c.active) return ""
  var row = null
  if (c.area === "favorites") row = page.favTiles[c.favIndex]
  else if (c.area === "content" && c.view === "locations") row = page.rows[c.locIndex]
  else if (c.area === "content" && c.view === "specialty") row = page.groups[c.groupIndex]
  return row && row.key ? row.key : ""
}

// x or Delete: the Recent row to drop, or "".
function recentKey(c, page) {
  var row = page.rows[c.locIndex]
  return c.active && c.area === "content" && c.view === "locations" && row && row.recent ? row.key : ""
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
// that is now a header or gone, a favorite tile that was unstarred.
function fit(cursor, page) {
  var c = copy(cursor)
  if (page.areas.indexOf(c.area) < 0) c.area = page.areas.length > 0 ? page.areas[page.areas.length - 1] : "content"
  if (c.locIndex >= page.rows.length || !Rows.isSelectable(page.rows[c.locIndex])) c.locIndex = Math.max(0, Rows.firstSelectable(page.rows))
  if (c.favIndex >= page.favTiles.length) c.favIndex = Math.max(0, page.favTiles.length - 1)
  return c
}
