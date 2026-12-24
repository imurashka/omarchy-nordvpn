.pragma library
.import "Rows.js" as Rows

// The panel's keyboard cursor. It sits in one area of the page at a time
// (setup, waiting, consent, sign-in, main, tabs, back, content) and, inside it,
// on one item. Every function takes the cursor and the page and returns a new
// cursor or what to do; the panel applies it, scrolls and focuses.
//
// cursor: { active, area, view, mainIndex, locIndex, groupIndex,
//           settingIndex, protocolIndex, consentIndex, signinIndex, expandedCode }
//   `mainIndex` is the button under the map, or PAGE the link under the
//   error in the head, above them.
//   `consentIndex` is on the consent step: 0 Don't allow, 1 Allow (in
//   reading order), POLICY the Privacy Policy link above them.
//   `signinIndex` is the item of `page.signin` on the sign-in screen.
//   `active` is false until a key moves the cursor or the mouse points.
// page:   { areas, tabs, main, list, rows, groups, settingIds,
//           protocolCount, currentProtocol, signin, pasteText, errorPage }
//   `tabs` lists the tabs' values and `main` the ids of the buttons under
//   the map (Labels.mainActions); `list` is true while the content is a
//   list of `rows` (Rows.js): the Favorites or Locations tab, a search, or
//   the places for auto-connect.
//   `currentProtocol` is the index of the protocol in use. `signin` lists
//   the sign-in screen's items top to bottom, by what Enter does on each:
//   "killSwitchOff", "killSwitchOn", "login", "paste" (the paste field),
//   "tokens" (signinItems).
//   `pasteText` is true while the paste field has text: empty, its row has
//   nothing to press, and the cursor steps over it. `errorPage` is true
//   while the head has a link to NordVPN's page for its error.

var POLICY = -1
var PAGE = -1

// The areas of the page, top to bottom. While NordVPN does not answer there is
// "waiting" alone, with nothing to press. A search hides the tabs. One level
// deeper (`deeper`: a page of Settings, or the places for auto-connect, also
// during a search there) the way back stands where the tabs are. Signed out, NordVPN's analytics consent is asked before the sign-in, so no
// `login` asks it in a hidden process (it would print the question again
// and again).
function areas(vpn, searching, deeper) {
  if (!vpn.installed || vpn.problem === "daemon" || vpn.problem === "access") return ["setup"]
  if (vpn.problem) return ["waiting"]
  if (vpn.loggedIn === false && vpn.vpnSettings && vpn.vpnSettings.known && vpn.vpnSettings.consent === "undefined") return ["consent"]
  if (vpn.loggedIn === false) return ["signin"]
  if (deeper) return ["main", "back", "content"]
  return searching ? ["main", "content"] : ["main", "tabs", "content"]
}

// The sign-in screen's items. Kill Switch leaves the browser no internet, so
// while it is on, what opens a page is off: the card and Get an access token
// (NordVPN's app turns off its Log in and Create account). Turned off there,
// it can be turned on again until the sign-in.
function signinItems(vpn) {
  if (vpn.killSwitch) return ["killSwitchOff", "paste"]
  return (vpn.killSwitchOffHere ? ["killSwitchOn"] : []).concat(["login", "paste", "tokens"])
}

// Where the cursor starts among them: the browser card, or Turn off Kill
// Switch while the card is off. Never on Turn on Kill Switch, which a second
// Enter after Turn off Kill Switch would press.
function signinStart(items) {
  return Math.max(0, (items || []).indexOf("login"))
}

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
  if (c.area === "main") c.mainIndex = clampIndex(c.mainIndex, page.main.length)
  if (c.area !== "content") return c
  if (page.list) c.locIndex = Math.max(0, delta < 0 ? Rows.lastSelectable(page.rows) : Rows.firstSelectable(page.rows))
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
  if (c.area === "consent") return moveInConsent(c, dx, dy)
  if (c.area === "signin") {
    if (dy === 0) return c
    var items = page.signin || []
    var next = clampIndex(c.signinIndex + dy, items.length)
    if (items[next] === "paste" && !page.pasteText) next = clampIndex(next + dy, items.length)
    if (items[next] !== "paste" || page.pasteText) c.signinIndex = next
    return c
  }
  if (c.area === "main" && page.errorPage && (dy < 0 || c.mainIndex === PAGE)) {
    // Up goes to the link over the buttons, Down back to them.
    if (dy !== 0) c.mainIndex = dy < 0 ? PAGE : 0
    return c
  }
  if (dy !== 0) return stepArea(c, page, dy)
  if (c.area === "main") c.mainIndex = clampIndex(c.mainIndex + dx, page.main.length)
  else if (c.area === "tabs") c.view = page.tabs[clampIndex(page.tabs.indexOf(c.view) + dx, page.tabs.length)]
  return c
}

// Up goes to the Privacy Policy link, Down back to Don't allow; Left and
// Right move between the two buttons.
function moveInConsent(c, dx, dy) {
  if (dy < 0) c.consentIndex = POLICY
  else if (dy > 0 && c.consentIndex === POLICY) c.consentIndex = 0
  else if (dx !== 0 && c.consentIndex !== POLICY) c.consentIndex = clampIndex(c.consentIndex + dx, 2)
  return c
}

function moveInContent(c, page, dx, dy) {
  if (page.list) {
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
//   { action: "setup" }
//   { action: "killSwitchOff" | "killSwitchOn" | "login" | "paste" | "tokens" }   the sign-in screen
//   { action: "consentDeny" | "consentAllow" | "policy" }   the consent step
//   { action: "main", id }          a button under the map
//   { action: "errorPage" }         the link under the error in the head
//   { action: "back" }              one level back, from a page of Settings or the places for auto-connect
//   { action: "choose", row }       the row: connect to it, or give it to auto-connect
//   { action: "setting", id }       a Settings card
function activate(c, page) {
  if (!c.active) return null
  if (c.area === "setup") return { action: "setup" }
  if (c.area === "signin") return page.signin && page.signin.length > 0 ? { action: page.signin[clampIndex(c.signinIndex, page.signin.length)] } : null
  if (c.area === "consent") return { action: c.consentIndex === POLICY ? "policy" : (c.consentIndex === 1 ? "consentAllow" : "consentDeny") }
  if (c.area === "main" && page.errorPage && c.mainIndex === PAGE) return { action: "errorPage" }
  if (c.area === "main") return page.main.length > 0 ? { action: "main", id: page.main[clampIndex(c.mainIndex, page.main.length)] } : null
  if (c.area === "back") return { action: "back" }
  if (c.area !== "content") return null
  if (page.list) return page.rows[c.locIndex] ? { action: "choose", row: page.rows[c.locIndex] } : null
  if (c.view === "specialty") return page.groups[c.groupIndex] ? { action: "choose", row: page.groups[c.groupIndex] } : null
  return { action: "setting", id: page.settingIds[c.settingIndex] }
}

// The row under the cursor in the content, or null.
function rowAt(c, page) {
  if (!c.active || c.area !== "content") return null
  if (page.list) return page.rows[c.locIndex] || null
  if (c.view === "specialty") return page.groups[c.groupIndex] || null
  return null
}

// F or Ctrl+S: the key to star or unstar, or "". On a recent place it stars
// the place, which moves it up to the favorites.
function favoriteKey(c, page) {
  var row = rowAt(c, page)
  return row && row.key ? row.key : ""
}

// x or Delete on the Favorites tab: the place to take out of its list, or
// null: { list: "favorites" | "recent", key }. A favorite is unstarred, a
// recent place dropped.
function removal(c, page) {
  var row = c.view === "favorites" ? rowAt(c, page) : null
  return row && row.list ? { list: row.list, key: row.key } : null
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

// The sign-in's paste field got text (hasText) or was emptied. The cursor
// follows the text, so Enter does what the cursor shows: on the field's row
// while it has text (Enter signs in), back on the card when it is emptied.
function followPaste(cursor, page, hasText) {
  var c = copy(cursor)
  var at = (page.signin || []).indexOf("paste")
  if (c.area !== "signin" || at < 0) return c
  if (hasText) {
    c.active = true
    c.signinIndex = at
  } else if (c.signinIndex === at) c.signinIndex = signinStart(page.signin)
  return c
}

// Fit the cursor to the new page. A new set of VPN buttons starts at the
// first button. `before` is { rows, groups }, what the lists held until now, or
// null for another list (a new query, another tab). The cursor stays on its
// place when the lists change under it (other server groups after a new
// protocol, a new catalog, a new recent place), and goes away with the place:
// Enter must act on no other one. A place that the user has just taken out
// (`before.taken`, its key) leaves the cursor where it was, on the next one.
function fit(cursor, page, resetMain, before) {
  var c = copy(cursor)
  if (before) {
    var row = Rows.follow(page.rows, before.rows, c.locIndex)
    var group = Rows.follow(page.groups, before.groups, c.groupIndex)
    if (c.area === "content" && (page.list ? row < 0 && before.rows[c.locIndex].key !== before.taken : c.view === "specialty" && group < 0)) c.active = false
    if (row >= 0) c.locIndex = row
    c.groupIndex = clampIndex(group >= 0 ? group : c.groupIndex, page.groups.length)
  }
  if (page.areas.indexOf(c.area) < 0) c.area = page.areas.length > 0 ? page.areas[page.areas.length - 1] : "content"
  if (!Rows.isSelectable(page.rows[c.locIndex])) {
    if (c.view === "favorites" && page.areas.indexOf("tabs") !== -1) {
      // The removed place can leave the Recent header or the end of the list.
      var next = Rows.stepIndex(page.rows, c.locIndex, 1)
      c.locIndex = Math.max(0, next === c.locIndex ? Rows.lastSelectable(page.rows) : next)
    } else c.locIndex = Math.max(0, Rows.firstSelectable(page.rows))
  }
  if (resetMain) c.mainIndex = 0
  else if (!page.errorPage || c.mainIndex !== PAGE) c.mainIndex = clampIndex(c.mainIndex, page.main.length)
  return c
}
