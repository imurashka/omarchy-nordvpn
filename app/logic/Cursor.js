.pragma library
.import "Rows.js" as Rows

// The panel's keyboard cursor. It sits in one area of the page at a time
// (setup, waiting, consent, sign-in, head, main, tabs, back, content) and, inside it,
// on one item. Every function takes the cursor and the page and returns a new
// cursor or what to do; the panel applies it, scrolls and focuses.
//
// cursor: { active, area, view, headItem, mainIndex, locIndex,
//           settingIndex, protocolIndex, consentIndex, signinIndex, openPath }
//   `headItem` is the one of `page.head` in the panel's head.
//   `mainIndex` is the button under the map, or PAGE the link under the
//   error over the map, above them.
//   `consentIndex` is on the consent step: 0 Don't allow, 1 Allow (in
//   reading order), POLICY the Privacy Policy link above them.
//   `signinIndex` is the item of `page.signin` on the sign-in screen.
//   `openPath` is the path of the row that is open (Rows.js), "" for none.
//   `active` is false until a key moves the cursor or the mouse points.
// page:   { areas, tabs, head, main, list, rows, settingIds,
//           protocolCount, currentProtocol, signin, pasteText, errorPage }
//   `tabs` lists the tabs' values and `main` the ids of the buttons under
//   the map (Labels.mainActions); `head` is headItems; `list` is true while the content is a
//   list of `rows` (Rows.js): every tab but Settings, a search, or the places
//   for auto-connect.
//   `currentProtocol` is the index of the protocol in use. `signin` lists
//   the sign-in screen's items top to bottom, by what Enter does on each:
//   "killSwitchOff", "killSwitchOn", "login", "paste" (the paste field),
//   "tokens" (signinItems).
//   `pasteText` is true while the paste field has text: empty, its row has
//   nothing to press, and the cursor steps over it. `errorPage` is true
//   while the error over the map has a link to NordVPN's page for it.

var POLICY = -1
var PAGE = -1

// The screen on show; "main" is the normal panel. While NordVPN does not answer it is
// "waiting", with nothing to press. Signed out, NordVPN's analytics consent is asked
// before the sign-in, so no `login` asks it in a hidden process (it would print the
// question again and again).
function screen(vpn) {
  if (!vpn.installed || vpn.problem === "daemon" || vpn.problem === "access") return "setup"
  if (vpn.problem) return "waiting"
  if (vpn.loggedIn !== false) return "main"
  return vpn.vpnSettings && vpn.vpnSettings.known && vpn.vpnSettings.consent === "undefined" ? "consent" : "signin"
}

// The areas of the page, top to bottom: every screen but the normal panel is one. A
// search hides the tabs. One level deeper (`deeper`: a page of Settings, or the places
// for auto-connect, also during a search there) the way back stands where the tabs are.
function areas(vpn, searching, deeper) {
  var on = screen(vpn)
  if (on !== "main") return [on]
  return ["head", "main"].concat(deeper ? ["back"] : searching ? [] : ["tabs"], ["content"])
}

// What can be pressed in the head, the main one first.
function headItems(vpn) {
  if (vpn.restartVersion !== "") return ["restart"]
  if (vpn.updateVersion === "") return ["support"]
  return vpn.updateUrl !== "" ? ["update", "notes"] : ["update"]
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

// Moves into the next or previous area. The content is the last one, and
// entering it or the head lands on its first item.
function stepArea(c, page, delta) {
  c.area = page.areas[clampIndex(page.areas.indexOf(c.area) + delta, page.areas.length)]
  if (c.area === "head") c.headItem = page.head[0]
  if (c.area === "main") c.mainIndex = delta > 0 && page.errorPage ? PAGE : clampIndex(c.mainIndex, page.main.length)
  if (c.area !== "content") return c
  if (page.list) c.locIndex = Math.max(0, Rows.firstSelectable(page.rows))
  else c.settingIndex = 0
  return c
}

// An arrow key: dx and dy are -1, 0 or 1. The first key only shows the
// cursor where it is.
function move(cursor, page, dx, dy) {
  var c = Object.assign({}, cursor)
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
  if (c.area === "main" && page.errorPage && (c.mainIndex === PAGE ? dy >= 0 : dy < 0)) {
    // The link stands between the head and the buttons.
    if (dy !== 0) c.mainIndex = dy < 0 ? PAGE : 0
    return c
  }
  if (dy !== 0) return stepArea(c, page, dy)
  if (c.area === "head") c.headItem = page.head[clampIndex(page.head.indexOf(c.headItem) + dx, page.head.length)]
  else if (c.area === "main") c.mainIndex = clampIndex(c.mainIndex + dx, page.main.length)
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
    // Right opens a country or a server group, left closes it, and left on a
    // row under it goes back to it, and closes it too.
    if (dx > 0 && row && row.expandable && !row.expanded) c.openPath = row.path
    if (dx < 0 && row && row.expanded) c.openPath = Rows.parentPath(row.path)
    else if (dx < 0 && row && row.depth > 0) {
      c.locIndex = Rows.parentIndex(rows, c.locIndex)
      c.openPath = Rows.parentPath(rows[c.locIndex].path)
    }
    if (dy === 0) return c
    var next = Rows.stepIndex(rows, c.locIndex, dy)
    if (next === c.locIndex && dy < 0) return stepArea(c, page, -1)
    c.locIndex = next
  } else {
    var ids = page.settingIds
    // Left and right on the protocol card pick a protocol.
    if (ids[c.settingIndex] === "protocol" && dx !== 0) {
      c.protocolIndex = clampIndex(c.protocolIndex + dx, page.protocolCount)
      return c
    }
    if (dy < 0 && c.settingIndex <= 0) return stepArea(c, page, -1)
    toSetting(c, page, c.settingIndex + dy)
  }
  return c
}

function toSetting(c, page, index) {
  c.settingIndex = clampIndex(index, page.settingIds.length)
  if (page.settingIds[c.settingIndex] === "protocol") c.protocolIndex = page.currentProtocol
}

// Enter: what the item under the cursor does, for Panel.activateCursor, or null:
// { action }, with the `id` of an item of the head, a button or a row of Settings, or
// the `row` of a list.
function activate(c, page) {
  if (!c.active) return null
  if (c.area === "setup") return { action: "setup" }
  if (c.area === "signin") return page.signin && page.signin.length > 0 ? { action: page.signin[clampIndex(c.signinIndex, page.signin.length)] } : null
  if (c.area === "consent") return { action: c.consentIndex === POLICY ? "policy" : (c.consentIndex === 1 ? "consentAllow" : "consentDeny") }
  if (c.area === "head") return { action: "head", id: c.headItem }
  if (c.area === "main" && page.errorPage && c.mainIndex === PAGE) return { action: "errorPage" }
  if (c.area === "main") return page.main.length > 0 ? { action: "main", id: page.main[clampIndex(c.mainIndex, page.main.length)] } : null
  if (c.area === "back") return { action: "back" }
  if (c.area !== "content") return null
  if (page.list) return page.rows[c.locIndex] ? { action: "choose", row: page.rows[c.locIndex] } : null
  return { action: "setting", id: page.settingIds[c.settingIndex] }
}

// The row of a list under the cursor, or null.
function rowAt(c, page) {
  return c.active && c.area === "content" && page.list ? page.rows[c.locIndex] || null : null
}

// Ctrl+S: the key to star or unstar, or "". On a recent place it stars
// the place, which moves it up to the favorites.
function favoriteKey(c, page) {
  var row = rowAt(c, page)
  return row && row.key ? row.key : ""
}

// Delete on the Favorites tab: the place to take out of its list, or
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
  var c = Object.assign({}, cursor)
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

// PageUp (dy -1) and PageDown (1): to the row `to`, or the next one that can have the
// cursor. They end at the first and the last row. With no cursor they show it on the first
// one, and from the areas above PageDown goes there.
function pageStep(cursor, page, dy, to) {
  var c = Object.assign({}, cursor)
  if (!c.active || c.area !== "content") {
    if (c.active && dy < 0) return c
    c.active = true
    c.area = "content"
    to = 0
  }
  if (!page.list) toSetting(c, page, to)
  else {
    to = clampIndex(to, page.rows.length)
    if (!Rows.isSelectable(page.rows[to])) to = Rows.stepIndex(page.rows, to, dy)
    c.locIndex = Rows.isSelectable(page.rows[to]) ? to : Math.max(0, Rows.firstSelectable(page.rows))
  }
  return c
}

// The sign-in's paste field got text (hasText) or was emptied. The cursor
// follows the text, so Enter does what the cursor shows: on the field's row
// while it has text (Enter signs in), back on the card when it is emptied.
function followPaste(cursor, page, hasText) {
  var c = Object.assign({}, cursor)
  var at = (page.signin || []).indexOf("paste")
  if (c.area !== "signin" || at < 0) return c
  if (hasText) {
    c.active = true
    c.signinIndex = at
  } else if (c.signinIndex === at) c.signinIndex = signinStart(page.signin)
  return c
}

// Fit the cursor to the new page. A new set of VPN buttons starts at the
// first button. `before` is { rows }, what the list held until now. The cursor
// stays on its place when the list changes under it (other server groups after a
// new protocol, a new catalog, a new recent place), and goes away with the place:
// Enter must act on no other one. A place that the user has just taken out
// (`before.taken`, its key) leaves the cursor where it was, on the next one.
//
// `before` is null for another list: another tab, or a new query (`newQuery`).
// The row number of the old list says nothing there, so the cursor is on the
// first row. The first results of a query, also when they come late, have it
// only when Enter may take the first one (Rows.firstIsMeant).
//
// `anchor` in the answer is the row that stays where it is on the screen (below).
function fit(cursor, page, resetMain, before, newQuery) {
  var c = Object.assign({}, cursor)
  if (newQuery) {
    c.area = "content"
    c.active = Rows.firstIsMeant(page.rows)
  }
  var inList = c.area === "content" && page.list
  if (!before || before.rows.length === 0) {
    c.locIndex = Math.max(0, Rows.firstSelectable(page.rows))
    if (inList && before && !Rows.firstIsMeant(page.rows)) c.active = false
  } else {
    var row = Rows.follow(page.rows, before.rows, c.locIndex)
    if (inList && row < 0 && before.rows[c.locIndex].key !== before.taken) c.active = false
    if (row >= 0) c.locIndex = row
  }
  if (page.areas.indexOf(c.area) < 0) c.area = page.areas.length > 0 ? page.areas[page.areas.length - 1] : "content"
  // Update takes the place of Support, and Enter must not press it unseen.
  if (c.area === "head" && page.head.indexOf(c.headItem) < 0) {
    c.area = "main"
    c.active = false
  }
  if (!Rows.isSelectable(page.rows[c.locIndex])) {
    if (c.view === "favorites" && page.areas.indexOf("tabs") !== -1) {
      // The removed place can leave the Recent header or the end of the list.
      var next = Rows.stepIndex(page.rows, c.locIndex, 1)
      c.locIndex = Math.max(0, next === c.locIndex ? Rows.lastSelectable(page.rows) : next)
    } else c.locIndex = Math.max(0, Rows.firstSelectable(page.rows))
  }
  if (resetMain) c.mainIndex = 0
  else if (!page.errorPage || c.mainIndex !== PAGE) c.mainIndex = clampIndex(c.mainIndex, page.main.length)
  c.anchor = before ? anchor(cursor, c, before.rows, page.rows) : null
  return c
}

// Which row stays where it is on the screen when rows over it come or go, as its
// number until now and its new one: the one that has just opened or closed, else
// the one with the cursor, since a click must go to the lit row. A new recent place
// moves by itself. -1 when no row does.
function anchor(cursor, fitted, before, rows) {
  function at(list, path) { return list.findIndex(function(row) { return row.path === path }) }
  // The row that is open in one list, and closed in the other.
  function openOnly(list, other) {
    return list.filter(function(row) { return row.expanded && at(other, row.path) >= 0 && !other[at(other, row.path)].expanded })[0]
  }
  // The one that was open closes when another one opens.
  var pressed = openOnly(rows, before) || openOnly(before, rows)
  if (pressed) return { from: at(before, pressed.path), to: at(rows, pressed.path) }
  var lit = fitted.active && fitted.area === "content" && fitted.locIndex !== cursor.locIndex ? before[cursor.locIndex] : undefined
  return lit && lit.list !== "recent" ? { from: cursor.locIndex, to: fitted.locIndex } : { from: -1, to: -1 }
}
