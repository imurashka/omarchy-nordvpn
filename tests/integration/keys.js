.pragma library
.import "common.js" as C

// The keyboard. The cursor is the highlight on one item of one area: the
// head, the buttons under the map (`main`), the tabs, or the content of the tab; setup
// and login are areas of their own. The focus is where typed text goes:
// the search field on Favorites, Locations and while searching, the panel
// itself on Specialty and Settings. The mouse moves the cursor too. The logic
// is in Cursor.js; keys reach it from Panel.qml and SearchBox.qml. The bar
// cases check what only the real layer-shell window shows.

var K = { down: Qt.Key_Down, up: Qt.Key_Up, left: Qt.Key_Left, right: Qt.Key_Right, enter: Qt.Key_Return, esc: Qt.Key_Escape, del: Qt.Key_Delete, space: Qt.Key_Space }

function cur(t) { var p = t.panel; return p.cursorActive ? p.area + ":" + (p.area === "head" ? p.headItem : p.area === "main" ? p.mainIndex : p.area === "tabs" ? p.view : p.listView ? C.rowTitles(t)[p.locIndex] : p.settingIds[p.settingIndex]) : "none" }
// What is lit in the head.
function lit(t) {
  var link = C.named(t, "releaseNotes")
  return t.findAll(function(i) { return i.objectName === "headCursor" && i.visible && i.hasCursor }).map(function(i) { return i.item }).concat(link && link.hasCursor ? ["notes"] : [])
}
function searchFocused(t) { return t.panel.searchField && t.panel.searchField.activeFocus }
// To the tabs from the buttons.
function toTabs(t) { for (var i = 0; i < 4 && t.panel.area !== "tabs"; i++) t.key(t.panel.area === "main" ? K.down : K.up) }
function toView(t, view) { C.setView(t, view) }
// A tab of the row of tabs, by its view.
function tab(t, view) { return t.find(function(i) { return i.modelData && i.modelData.value === view && i.open !== undefined && i.visible }) }
// The button with the glyph `icon` on the list's row `title` (the star, the chevron).
function rowButton(t, title, icon) {
  var r = t.row(title)
  return r ? t.find(function(i) { return i.iconText === icon && i.parent && i.parent.parent === r }) : null
}

function checkCurrentCursor(t, row, where) {
  t.check(row && row.current && row.hasCursor && row.visible, where + ": no current row under the cursor")
  if (!row) return
  var fill = t.find(function(i) { return i.parent === row && i.objectName === "currentFillUnderCursor" })
  t.check(fill && fill.visible && fill.opacity > 0 && C.sameColor(fill.color, row.currentFill), where + ": current fill is missing")
  t.check(row.borderTop > 0 && Qt.color(row.borderSpec.color).a > 0, where + ": cursor outline is missing")
}

// Auto-connect is on, with a place.
var PLACE_ON = ["AUTOCONNECT=enabled", "AUTOCONNECT_PLACE=de"]

// Every question of the panel, in Double VPN after NordWhisper was set in a
// terminal: the setting that asks it (none: Reconnect), what is pressed, its
// yes, and the commands of that yes that switch the VPN.
var ASKS = ["PQ=disabled", "DNS=1.1.1.1", "LAN=disabled", "SUBNETS=10.0.0.0/8", "CONNECT_SECONDS=0"]
var QUESTIONS = {
  reconnect: { button: "Reconnect", yes: "Reconnect now", runs: ["nordvpn connect Netherlands Amsterdam"] },
  protocol: { setting: "protocol", button: "TCP", yes: "Reconnect now", runs: ["nordvpn connect --group Double_VPN Netherlands Amsterdam"] },
  protection: { setting: "protection", toggle: "Real-time protection", yes: "Turn off", runs: [] },
  "lan-discovery": { setting: "lan-discovery", toggle: "LAN discovery", yes: "Continue", runs: [] },
  defaults: { setting: "defaults", button: "Restore", yes: "Restore", runs: [] },
  account: { setting: "account", button: "Log out", yes: "Log out", runs: [] }
}
// Opens a question while the search field has the keyboard.
function askFromSearch(t, id) {
  var q = QUESTIONS[id]
  C.setView(t, q.setting ? "settings" : "locations")
  if (q.setting) C.settingAt(t, q.setting)
  if (!searchFocused(t)) t.panel.focusSearch()
  t.check(t.until(function() { return searchFocused(t) }, 1000), id + ": the search has no keyboard")
  if (q.setting) { t.panel.settingsFlick.show(t.panel.settingIds.indexOf(q.setting)); t.wait(100) }
  t.click(q.button ? t.button(q.button) : t.find(function(i) { return i.title === q.toggle && i.checked !== undefined && i.visible }))
  t.check(C.asks(t) && C.dialog(t).confirmText === q.yes, id + ": no question")
}

var cases = [
  // Opening and closing
  { id: "KEY-01", state: "connected", title: "Open: Favorites, cursor on Reconnect, focus in the search field", run: function(t) {
    t.eq(t.panel.view, "favorites", "tab")
    t.eq(cur(t), "main:0", "cursor")
    t.check(searchFocused(t), "the search field has no focus")
  } },
  { id: "KEY-02", state: "connected", settings: { favorites: [], recent: [] }, title: "With no favorite and no recent place the panel opens on Locations", run: function(t) {
    t.eq(t.panel.view, "locations", "tab")
    t.eq(cur(t), "main:0", "cursor")
  } },
  { id: "KEY-03", state: "connected", title: "Enter presses Reconnect", run: function(t) {
    t.clearCalls(); t.key(K.enter)
    t.check(C.called(t, "nordvpn connect"), "nothing ran: " + t.calls())
  } },
  { id: "KEY-04", state: "off", title: "Enter presses Quick connect", run: function(t) {
    t.clearCalls(); t.key(K.enter)
    t.check(C.called(t, "nordvpn connect") && t.calls().indexOf("nordvpn connect") !== -1, "calls " + t.calls())
  } },
  { id: "KEY-05", state: "paused", title: "Enter presses Resume now", run: function(t) {
    t.clearCalls(); t.key(K.enter)
    t.check(C.called(t, "nordvpn connect"), "calls " + t.calls())
  } },
  { id: "KEY-06", state: "off", vars: ["CONNECT_SECONDS=4"], title: "Enter presses Cancel", run: function(t) {
    t.key(K.enter)
    C.connectStarted(t)
    C.reopen(t)
    t.eq(C.mainTexts(t), ["Cancel"], "button")
    t.key(K.enter)
    t.check(t.until(function() { return !t.vpn.connecting && t.vpn.connectionState === "disconnected" }, 2500), "not cancelled")
  } },
  { id: "KEY-07", state: "connected", title: "Typing searches at once", run: function(t) {
    t.type("ger")
    t.eq(t.panel.searchField.text, "ger", "field")
    t.check(t.panel.searching && !C.block(t, "Tabs"), "tabs show")
    t.eq(C.rowTitles(t)[0], "Germany", "first row")
    t.eq(cur(t), "content:Germany", "cursor")
  } },
  { id: "KEY-08", state: "connected", title: "Esc closes", run: function(t) {
    t.key(K.esc)
    t.check(!t.panel.opened, "still open")
  } },
  { id: "KEY-09", state: "connected", title: "Nothing of a search, an open country or a page of Settings survives the panel, and every tab starts at its top", run: function(t) {
    function list() { return [t.panel.query, t.panel.openPath, Math.round(t.panel.locationList.contentY), cur(t)] }
    t.type("ger"); t.key(K.right)
    C.reopen(t)
    t.eq(list(), ["", "", 0, "main:0"], "a search: query, open country, scroll, cursor")
    C.openPage(t, "account-details"); C.reopen(t); t.click(tab(t, "settings"))
    t.eq([t.panel.settingsPage, Math.round(t.panel.settingsFlick.contentY)], ["", 0], "a page of Settings: page, scroll")
    // The row under the cursor moves when the country over it closes.
    t.start("connected", { settings: { favorites: [], recent: [] } })
    C.cursorTo(t, "Germany"); t.key(K.right)
    for (var i = 0; i < 4; i++) t.key(K.down)
    C.reopen(t)
    t.eq(list(), ["", "", 0, "main:0"], "an open country: query, open country, scroll, cursor")
  } },
  { id: "KEY-10", state: "connected", title: "Tab and Shift+Tab ask the bar for the next and the previous panel", run: function(t) {
    // The bar's own move to the other panel is the shell's (switchPanelFrom).
    var out = []
    t.key(Qt.Key_Tab); out.push(t.switched)
    t.key(Qt.Key_Backtab, Qt.ShiftModifier); out.push(t.switched)
    toView(t, "settings")
    t.check(!searchFocused(t), "the search field has the focus on Settings")
    t.key(Qt.Key_Tab); out.push(t.switched)
    t.key(Qt.Key_Backtab, Qt.ShiftModifier); out.push(t.switched)
    t.eq(out, [1, -1, 1, -1], "directions from the search field, then from Settings")
  } },
  { id: "KEY-11", state: "connected", closed: true, title: "openView specialty: the search field has the focus, and a letter searches", run: function(t) {
    C.ipc(t, "openView").openView("specialty")
    t.wait(400)
    t.eq(t.panel.view, "specialty", "tab")
    t.check(searchFocused(t), "the search field has no focus")
    t.clearCalls(); t.type("den")
    t.eq([t.panel.query, C.switches(t)], ["den", []], "query, commands")
  } },

  // The buttons
  { id: "KEY-20", state: "connected", title: "→ walks the buttons and stops", run: function(t) {
    var seen = []
    for (var i = 0; i < 3; i++) { t.key(K.right); seen.push(cur(t)) }
    t.eq(seen, ["main:1", "main:2", "main:2"], "cursor")
  } },
  { id: "KEY-21", state: "connected", title: "← walks back and stops", run: function(t) {
    t.key(K.right); t.key(K.right)
    var seen = []
    for (var i = 0; i < 3; i++) { t.key(K.left); seen.push(cur(t)) }
    t.eq(seen, ["main:1", "main:0", "main:0"], "cursor")
  } },
  { id: "KEY-22", state: "connected", title: "→ and ← walk the buttons on Settings", run: function(t) {
    toView(t, "settings")
    t.panel.gate.hover("main", { mainIndex: 0 })
    t.key(K.right); var a = cur(t)
    t.key(K.left); var b = cur(t)
    t.eq([a, b], ["main:1", "main:0"], "cursor")
  } },
  { id: "KEY-24", state: "connected", title: "→ and Enter on the open lengths pause for the next length", run: function(t) {
    t.clearCalls()
    t.key(K.right); t.key(K.enter); t.key(K.right); t.key(K.enter)
    t.check(C.called(t, "nordvpn pause 15m"), "calls " + t.calls())
  } },
  { id: "KEY-25", state: "connected", title: "Esc closes the lengths; the panel stays", run: function(t) {
    t.clearCalls(); t.key(K.right); t.key(K.enter)
    t.check(t.panel.pauseOpen, "lengths did not open")
    t.key(K.esc)
    t.eq(t.panel.mainActions, ["reconnect", "pause", "disconnect"], "buttons")
    t.check(t.panel.opened && t.panel.area === "main", "panel or cursor")
    t.check(C.notCalled(t, "nordvpn pause"), "pause ran")
  } },
  { id: "KEY-26", state: "connected", title: "↓ from the lengths goes to the tabs; they stay open", run: function(t) {
    t.key(K.right); t.key(K.enter); t.key(K.down)
    t.eq(t.panel.area, "tabs", "area")
    t.check(t.panel.pauseOpen, "lengths closed")
  } },
  { id: "KEY-28", state: "connected", title: "↑ on the buttons goes to Support and stays there, the page at its top; Enter opens it, ↓ goes back", run: function(t) {
    var seen = []
    t.key(K.right)
    ;[K.up, K.up, K.right, K.down, K.up].forEach(function(key) { t.key(key); seen.push(cur(t)) })
    t.eq(seen, ["head:support", "head:support", "head:support", "main:1", "head:support"], "cursor")
    t.eq([lit(t), C.hint(t)], [["support"], "↑↓ move · Enter press · Alt+1–4 tabs"], "lit, keys")
    t.eq(Math.round(t.panel.panelFlick.contentY), -t.panel.panelFlick.topMargin, "page scroll")
    t.clearCalls(); t.key(K.enter)
    t.check(C.called(t, "open https://buymeacoffee.com/imurashka"), "Support " + t.calls())
    C.closedFor(t, "the browser")
  } },
  { id: "KEY-212", state: "connected", release: "99.0.0", title: "By keys to the head: Update, What's new and Restart shell, each does what its click does", run: function(t) {
    t.check(t.until(function() { return t.vpn.updateVersion !== "" }, 3000), "no update found")
    var seen = []
    ;[K.up, K.right, K.right, K.left].forEach(function(key) { t.key(key); seen.push(cur(t)); t.eq(lit(t), [cur(t).slice(5)], "lit") })
    t.eq(seen, ["head:update", "head:notes", "head:notes", "head:update"], "cursor")
    t.clearCalls(); t.key(K.enter)
    t.check(C.called(t, "terminal " + t.vpn.updateCommand), "update " + t.calls())
    C.closedFor(t, "the terminal")
    t.key(K.up); t.key(K.right); t.clearCalls(); t.key(K.enter)
    t.check(C.called(t, "open https://github.com/imurashka/omarchy-nordvpn/releases/tag/v99.0.0"), "page " + t.calls())
    C.closedFor(t, "the browser")
    t.key(K.up); t.clearCalls()
    C.installFiles(t, "99.0.0")
    t.check(t.until(function() { return t.panel.headItems[0] === "restart" }, 2000), "no Restart shell")
    t.key(K.enter)
    t.eq([cur(t), lit(t), t.calls().filter(function(c) { return !/^nordvpn (status|settings)/.test(c) })], ["none", [], []], "Restart shell came under the cursor: cursor, lit, calls after Enter")
    t.key(K.up); t.key(K.up)
    t.eq([cur(t), lit(t)], ["head:restart", ["restart"]], "cursor, lit")
    t.key(K.enter)
    t.check(C.called(t, "restart-shell"), "restart " + t.calls())
  } },
  { id: "KEY-29", state: "connected", title: "The cursor on Disconnect goes to Quick connect when the VPN turns off", run: function(t) {
    t.key(K.right); t.key(K.right)
    t.fake("disconnect")
    t.until(function() { return !t.vpn.connected }, 3000)
    t.wait(200)
    t.eq(cur(t), "main:0", "cursor")
    t.eq(C.mainTexts(t), ["Quick connect"], "buttons")
  } },
  { id: "KEY-30", state: "off", title: "Space presses a button on Settings", run: function(t) {
    toView(t, "settings")
    t.panel.gate.hover("main", { mainIndex: 0 })
    t.clearCalls(); t.key(K.space)
    t.check(C.called(t, "nordvpn connect"), "calls " + t.calls())
  } },
  { id: "KEY-171", state: "connected", settings: { pauseLast: "15m" }, title: "After pausing from the keyboard, Enter presses Resume now", run: function(t) {
    t.clearCalls()
    t.key(K.right); t.key(K.enter); t.key(K.left); t.key(K.enter)
    t.check(C.called(t, "nordvpn pause 5m"), "calls " + t.calls())
    C.state(t, "paused")
    t.eq([cur(t), C.mainTexts(t)], ["main:0", ["Resume now", "Disconnect"]], "paused cursor and buttons")
    t.clearCalls()
    // Not the second Enter of a double one (Panel.pressMain).
    t.wait(450); t.key(K.enter)
    t.check(C.called(t, "nordvpn connect"), "calls " + t.calls())
    C.state(t, "connected")
    t.check(t.calls().indexOf("nordvpn disconnect") === -1, "disconnected")
    t.eq([cur(t), t.panel.mainActions[0]], ["main:0", "reconnect"], "resumed cursor and button")
  } },
  { id: "KEY-172", state: "connected", settings: { pauseLast: "1h" }, title: "Pause opens on the last length and Esc returns to Pause", run: function(t) {
    t.key(K.right); t.key(K.enter)
    t.eq([cur(t), t.panel.mainActions[3]], ["main:3", "1h"], "saved length")
    t.key(K.left); t.key(K.left); t.key(K.left); t.key(K.esc)
    t.eq([cur(t), t.panel.mainActions[1]], ["main:1", "pause"], "closed lengths")
  } },
  { id: "KEY-173", state: "paused", title: "When a pause ends, the cursor moves from Disconnect to Reconnect", run: function(t) {
    t.key(K.right)
    t.eq(cur(t), "main:1", "paused cursor")
    t.setVar("PAUSE_END=" + Math.floor(Date.now() / 1000))
    C.state(t, "connected")
    t.eq([cur(t), t.panel.mainActions[0]], ["main:0", "reconnect"], "connected cursor and button")
  } },

  // The tabs
  { id: "KEY-40", state: "connected", title: "→ walks the tabs and shows each", run: function(t) {
    toTabs(t)
    var seen = []
    for (var i = 0; i < 4; i++) { t.key(K.right); seen.push(t.panel.view) }
    t.eq(seen, ["locations", "specialty", "settings", "settings"], "tabs")
  } },
  { id: "KEY-165", state: "connected", title: "→ twice on the tabs with the pointer left over the list: the third tab shows, the cursor stays on the tabs", run: function(t) {
    // A new tab puts other rows under the still pointer; they must not take the cursor.
    t.hover(t.row("Netherlands"))
    t.eq(cur(t), "content:Netherlands", "the pointer puts the cursor on its row")
    for (var n = 0; n < 20 && t.panel.area !== "tabs"; n++) t.key(K.up)
    t.eq(cur(t), "tabs:favorites", "↑ from the row to the tabs")
    var seen = []
    for (var i = 0; i < 2; i++) { t.key(K.right); t.wait(100); seen.push(cur(t)) }
    t.eq(seen, ["tabs:locations", "tabs:specialty"], "cursor")
    // Out of the list in one move, to the map, where there is nothing to press.
    t.key(K.left); t.wait(100); t.move(t.panel.keyCatcher, 200, 150); t.wait(50)
    t.eq(cur(t), "tabs:locations", "the pointer left the list"); t.key(K.right); t.wait(100)
    // A real move of the pointer still takes the cursor.
    t.hover(C.groupItem(t, "Double VPN"))
    t.eq(cur(t), "content:Double VPN", "the pointer moved onto Double VPN, the second group")
  } },
  { id: "KEY-41", state: "connected", title: "← walks back to Favorites", run: function(t) {
    toView(t, "settings"); toTabs(t)
    var seen = []
    for (var i = 0; i < 4; i++) { t.key(K.left); seen.push(t.panel.view) }
    t.eq(seen, ["specialty", "locations", "favorites", "favorites"], "tabs")
  } },
  { id: "KEY-42", state: "connected", title: "↓ from a tab to the first item", run: function(t) {
    var out = []
    ;["favorites", "locations", "specialty", "settings"].forEach(function(v) {
      toView(t, v); t.panel.gate.hover("tabs", {}); t.key(K.down); out.push(cur(t))
    })
    t.eq(out, ["content:Fastest server", "content:Fastest server", "content:Dedicated IP", "content:killswitch"], "first items")
  } },
  { id: "KEY-43", state: "connected", title: "↑ from a tab to the button it was on", run: function(t) {
    t.key(K.right); t.key(K.down); t.key(K.up)
    t.eq(cur(t), "main:1", "cursor")
  } },
  { id: "KEY-44", state: "connected", title: "Enter on a tab does nothing", run: function(t) {
    toTabs(t); t.clearCalls(); t.key(K.enter)
    t.check(C.notCalled(t, "nordvpn connect") && C.notCalled(t, "nordvpn disconnect", 10), "calls " + t.calls())
    t.eq(cur(t), "tabs:favorites", "cursor")
    t.eq(C.mainTexts(t), ["Reconnect", "Pause", "Disconnect"], "buttons")
  } },
  { id: "KEY-45", state: "connected", title: "From Settings to Specialty: the focus goes to the search field", run: function(t) {
    toView(t, "settings"); t.panel.gate.hover("tabs", {}); t.wait(100)
    t.key(K.left); t.wait(150)
    t.check(searchFocused(t), "no focus in the field")
  } },
  { id: "KEY-46", state: "connected", title: "From Specialty to Settings: the focus leaves the field", run: function(t) {
    toView(t, "specialty"); t.panel.gate.hover("tabs", {}); t.wait(100)
    t.key(K.right); t.wait(150)
    t.check(!searchFocused(t), "the field keeps the focus")
    t.key(K.down)
    t.eq(cur(t), "content:killswitch", "↓")
  } },

  // Lists
  { id: "KEY-61", state: "connected", title: "↓ and ↑ step rows and keep them in sight", run: function(t) {
    toView(t, "locations")
    C.cursorTo(t, "Germany")
    var item = t.find(function(i) { return i.rowIndex === t.panel.locIndex && i.row !== undefined && i.visible })
    var list = t.panel.locationList
    t.check(item && item.y >= list.contentY - 1 && item.y + item.height <= list.contentY + list.height + 1, "Germany out of sight")
    var at = t.panel.locIndex
    t.key(K.down); t.key(K.up)
    t.eq(t.panel.locIndex, at, "back")
  } },
  { id: "KEY-63", state: "connected", title: "↓ on the last row stays", run: function(t) {
    C.cursorTo(t, "Tokyo"); t.key(K.down)
    t.eq(cur(t), "content:Tokyo", "cursor")
  } },
  { id: "KEY-64", state: "connected", title: "→ opens Germany's cities; the cursor stays", run: function(t) {
    toView(t, "locations"); C.cursorTo(t, "Germany")
    var y = t.panel.locationList.contentY
    t.key(K.right); t.wait(200)
    t.eq(t.panel.openPath, "c:DE", "open")
    t.eq(cur(t), "content:Germany", "cursor")
    t.check(Math.abs(t.panel.locationList.contentY - y) < 2, "list jumped")
  } },
  { id: "KEY-65", state: "connected", title: "↓ from an open country goes to its first city, with the keyboard in the search or in the panel", run: function(t) {
    function firstCity(label) {
      t.key(K.down)
      t.eq(cur(t), "content:Berlin", label)
      var berlin = t.row("Berlin")
      t.check(berlin && berlin.row.depth === 1 && berlin.hasCursor, label + ": Berlin is not highlighted")
    }
    toView(t, "locations"); C.cursorTo(t, "Germany"); t.key(K.right)
    t.check(searchFocused(t), "no focus in the search field")
    firstCity("with search focus")
    t.key(K.up)
    t.eq(cur(t), "content:Germany", "back on Germany")
    t.panel.keyCatcher.forceActiveFocus()
    t.check(t.panel.keyCatcher.activeFocus, "no focus in the panel")
    firstCity("with panel focus")
  } },
  { id: "KEY-66", state: "connected", title: "← on a city closes and goes to the country", run: function(t) {
    toView(t, "locations"); C.cursorTo(t, "Germany"); t.key(K.right); t.key(K.down); t.key(K.left)
    t.eq([t.panel.openPath, cur(t)], ["", "content:Germany"], "closed, cursor")
  } },
  { id: "KEY-67", state: "connected", title: "← on an open country closes it", run: function(t) {
    toView(t, "locations"); C.cursorTo(t, "Germany"); t.key(K.right); t.key(K.left)
    t.eq([t.panel.openPath, cur(t)], ["", "content:Germany"], "closed, cursor")
  } },
  { id: "KEY-68", state: "connected", title: "→ on a country with one city does nothing", run: function(t) {
    toView(t, "locations")
    var one = t.panel.rows.filter(function(r) { return r.type === "country" && r.cities === 1 })[0]
    if (!one) { t.check(false, "no one-city country in the catalog"); return }
    C.cursorTo(t, one.title); t.key(K.right)
    t.eq(t.panel.openPath, "", "opened")
  } },
  { id: "KEY-71", state: "connected", title: "Enter on the connection connects to it again", run: function(t) {
    C.cursorTo(t, "Poland")
    C.connectsAgain(t, "nordvpn connect pl", function() { t.key(K.enter) })
  } },
  { id: "KEY-72", state: "connected", title: "Ctrl+S on a favorite unstars it", run: function(t) {
    C.cursorTo(t, "United Kingdom"); t.key(Qt.Key_S, Qt.ControlModifier)
    t.eq(t.settings.favorites, ["c:PL", "t:US:New York"], "favorites")
  } },
  { id: "KEY-73", state: "connected", title: "Ctrl+S on Sweden in Locations; cursor and scroll stay", run: function(t) {
    toView(t, "locations"); C.cursorTo(t, "Sweden")
    var y = t.panel.locationList.contentY
    t.key(Qt.Key_S, Qt.ControlModifier); t.wait(200)
    t.check(t.settings.favorites.indexOf("c:SE") !== -1, "no star")
    t.eq(cur(t), "content:Sweden", "cursor")
    t.check(Math.abs(t.panel.locationList.contentY - y) < 2, "scroll moved")
  } },
  { id: "KEY-76", state: "connected", title: "Delete on a city under a country does nothing", run: function(t) {
    C.cursorTo(t, "Germany"); t.key(K.right); t.key(K.down)
    var before = JSON.stringify([t.settings.favorites, t.settings.recent])
    t.key(K.del)
    t.eq(JSON.stringify([t.settings.favorites, t.settings.recent]), before, "settings")
  } },
  { id: "KEY-77", state: "connected", title: "Delete in Locations does nothing", run: function(t) {
    toView(t, "locations"); C.cursorTo(t, "Poland")
    t.key(K.del)
    t.eq(t.settings.favorites, ["c:PL", "c:GB", "t:US:New York"], "favorites")
  } },
  { id: "KEY-79", state: "connected", settings: { favorites: ["c:PL"], recent: ["c:DE"] }, title: "Removing every place: an empty tab that says how to fill it", run: function(t) {
    C.cursorTo(t, "Poland"); t.key(K.del); t.wait(200)
    C.cursorTo(t, "Germany"); t.key(K.del); t.wait(300)
    t.check(t.panel.cursorActive && (t.panel.area !== "content" || t.panel.rows[t.panel.locIndex]), "cursor nowhere: " + cur(t))
    t.check(t.texts().some(function(s) { return /star|connect/i.test(s) && s.length > 20 }), "no line on how to fill the tab")
  } },
  { id: "KEY-167", state: "connected", title: "The current place keeps its fill and shows the cursor on Favorites, Locations and in search", run: function(t) {
    t.check(t.row("Poland").current, "no fill without the cursor")
    C.cursorTo(t, "Poland")
    checkCurrentCursor(t, t.row("Poland"), "Favorites")
    toView(t, "locations")
    C.cursorTo(t, "Poland")
    checkCurrentCursor(t, t.row("Poland"), "Locations")
    t.type("poland")
    checkCurrentCursor(t, t.row("Poland"), "Search")
  } },
  { id: "KEY-168", state: "double", title: "The current group keeps its fill and shows the cursor on Specialty", run: function(t) {
    toView(t, "specialty"); toTabs(t); t.key(K.down); t.key(K.down)
    checkCurrentCursor(t, C.groupItem(t, "Double VPN"), "Specialty")
  } },
  { id: "KEY-169", state: "connected", settings: { favorites: ["c:PL", "c:GB", "t:US:New York"], recent: [] }, title: "Delete keeps the cursor on the next favorite, or the previous one at the end", run: function(t) {
    C.cursorTo(t, "United Kingdom")
    var index = t.panel.locIndex
    t.key(K.del)
    t.eq([cur(t), t.panel.locIndex], ["content:New York", index], "middle favorite")
    t.key(K.del)
    t.eq([cur(t), t.panel.locIndex], ["content:Poland", index - 1], "last favorite")
    t.eq(t.settings.favorites, ["c:PL"], "favorites")
  } },
  { id: "KEY-170", state: "connected", settings: { favorites: ["c:PL", "c:GB", "t:US:New York"], recent: ["c:AU", "c:DE", "c:SE"] }, title: "Delete skips the Recent header and keeps the cursor near removed recent places", run: function(t) {
    C.cursorTo(t, "New York")
    var index = t.panel.locIndex
    t.key(K.del)
    t.eq([cur(t), t.panel.locIndex], ["content:Australia", index + 1], "favorite before the Recent header")
    t.key(K.del)
    t.eq([cur(t), t.panel.locIndex], ["content:Germany", index + 1], "first recent")
    C.cursorTo(t, "Sweden")
    t.key(K.del)
    t.eq([cur(t), t.panel.locIndex], ["content:Germany", index + 1], "last recent")
    t.key(K.del)
    t.eq([cur(t), t.panel.locIndex], ["content:United Kingdom", index - 1], "only recent")
    t.eq(t.settings.recent, [], "recents")
  } },
  { id: "KEY-81", state: "connected", title: "Letters and digits in the search field are only typed: no tab, no star, no command", run: function(t) {
    t.clearCalls()
    t.type("j1fxdc")
    t.eq(t.panel.searchField.text, "j1fxdc", "field")
    t.eq(t.panel.view, "favorites", "tab")
    t.eq(t.settings.favorites, ["c:PL", "c:GB", "t:US:New York"], "favorites")
    t.check(C.notCalled(t, "nordvpn connect") && C.notCalled(t, "nordvpn disconnect", 10), "calls " + t.calls())
  } },

  // The search field
  { id: "KEY-94", state: "off", title: "In a search ↑ goes to the buttons and Enter presses one; the search stays", run: function(t) {
    t.type("pol"); t.key(K.up); t.clearCalls(); t.key(K.enter)
    t.check(C.called(t, "nordvpn connect") && t.calls().indexOf("nordvpn connect") !== -1, "calls " + t.calls())
    t.eq(t.panel.query, "pol", "query")
  } },
  { id: "KEY-95", state: "off", title: "ger, → opens Germany; caret at the end", run: function(t) {
    t.type("ger"); t.key(K.right)
    t.eq(t.panel.openPath, "c:DE", "open")
    t.eq(t.panel.searchField.cursorPosition, 3, "caret")
  } },
  { id: "KEY-96", state: "off", title: "← → move the caret unless at the end or on an open country", run: function(t) {
    t.type("germ"); t.key(K.left); t.key(K.left); t.type("x")
    t.eq(t.panel.searchField.text, "gexrm", "text")
    t.key(K.right)
    t.eq([t.panel.searchField.cursorPosition, t.panel.openPath], [4, ""], "caret, open")
  } },
  { id: "KEY-97", state: "off", title: "Esc clears the query; the tabs come back", run: function(t) {
    t.type("ger"); t.key(K.esc)
    t.eq([t.panel.query, t.panel.opened, t.panel.searching], ["", true, false], "query, open, searching")
  } },
  { id: "KEY-98", state: "off", title: "A second Esc, after the one that cleared a search, closes the panel", run: function(t) {
    t.type("ger"); t.key(K.esc); t.key(K.esc)
    t.check(!t.panel.opened, "open")
  } },
  { id: "KEY-99", state: "connected", title: "With a query, Esc closes the lengths first", run: function(t) {
    t.type("ger"); t.key(K.up); t.key(K.right); t.key(K.enter)
    t.check(t.panel.pauseOpen, "lengths did not open")
    t.key(K.esc)
    t.eq([t.panel.pauseOpen, t.panel.query], [false, "ger"], "lengths, query")
  } },
  { id: "KEY-100", state: "off", title: "Ctrl+S on a result stars it", run: function(t) {
    t.type("ger"); t.key(Qt.Key_S, Qt.ControlModifier)
    t.check(t.settings.favorites.indexOf("c:DE") !== -1, "no star")
  } },
  { id: "KEY-101", state: "off", title: "Delete in a query deletes a character", run: function(t) {
    t.type("ger"); t.key(K.left); t.key(K.del)
    t.eq(t.panel.searchField.text, "ge", "text")
    t.eq(t.settings.favorites, ["c:PL", "c:GB", "t:US:New York"], "favorites")
  } },
  { id: "KEY-103", state: "off", title: "Enter after Esc cleared a query does nothing", run: function(t) {
    t.type("ger"); t.key(K.esc); t.clearCalls(); t.key(K.enter)
    t.check(C.notCalled(t, "nordvpn connect"), "connected: " + t.calls())
  } },
  { id: "KEY-104", state: "off", title: "A search that finds nothing says so, and Enter and ↓ do nothing", run: function(t) {
    t.type("zzz")
    t.check(t.shows("No place or server by that name"), "no message")
    t.clearCalls(); t.key(K.enter); t.key(K.down)
    t.check(C.notCalled(t, "nordvpn connect"), "connected")
  } },
  { id: "KEY-105", state: "off", title: "Spaces only search nothing", run: function(t) {
    t.type("   ")
    t.check(!t.panel.searching, "searching")
  } },

  // Specialty and Settings
  { id: "KEY-111", state: "connected", title: "↓, ↑ walk cards; ↑ on the first goes to the tabs", run: function(t) {
    toView(t, "settings"); t.panel.gate.hover("tabs", {}); t.key(K.down); t.key(K.down)
    var a = cur(t); t.key(K.up); var b = cur(t); t.key(K.up)
    t.eq([a, b, t.panel.area], ["content:autoconnect", "content:killswitch", "tabs"], "cursor")
  } },
  { id: "KEY-112", state: "off", title: "Enter on Double VPN connects through it", run: function(t) {
    toView(t, "specialty"); t.panel.gate.hover("tabs", {}); t.key(K.down); t.key(K.down)
    t.clearCalls(); t.key(K.enter)
    t.check(C.called(t, "nordvpn connect Double_VPN"), "calls " + t.calls())
  } },
  { id: "KEY-113", state: "connected", settings: { favorites: [], recent: [] }, title: "Ctrl+S stars a group; again unstars it", run: function(t) {
    toView(t, "specialty"); t.panel.gate.hover("tabs", {}); t.key(K.down); t.key(K.down)
    t.key(Qt.Key_S, Qt.ControlModifier); var a = t.settings.favorites.slice()
    t.key(Qt.Key_S, Qt.ControlModifier)
    t.eq([a, t.settings.favorites], [["g:Double_VPN"], []], "favorites")
  } },
  { id: "KEY-114", state: "connected", title: "Enter on Kill Switch sets it", run: function(t) {
    toView(t, "settings"); t.panel.gate.hover("tabs", {}); t.key(K.down); t.clearCalls(); t.key(K.enter)
    t.check(C.called(t, "nordvpn set killswitch on"), "calls " + t.calls())
    t.check(t.until(function() { return t.vpn.vpnSettings.killSwitch }, 3000), "switch did not follow")
  } },
  { id: "KEY-115", state: "connected", title: "←, → walk the protocols from the one in use", run: function(t) {
    C.settingCursor(t, "autoconnect-place"); t.key(K.down)
    var buttons = C.protocols(t), lit = [buttons.cursorIndex]
    t.clearCalls()
    ;[K.right, K.left, K.down].forEach(function(key) { t.key(key); lit.push(buttons.cursorIndex) })
    t.eq(lit, [0, 1, 0, -1], "the button that is lit, and none on the next row")
    t.check(C.notCalled(t, "nordvpn set "), "ran")
  } },
  { id: "KEY-116", state: "connected", vars: ["PQ=disabled"], title: "Enter on TCP asks, Enter at once cancels; → and Enter set it", run: function(t) {
    C.settingCursor(t, "autoconnect-place"); t.key(K.down); t.key(K.right); t.key(K.right)
    t.clearCalls(); t.key(K.enter); t.key(K.enter)
    t.check(!C.asks(t) && C.notCalled(t, "nordvpn set "), "Enter at once ran it, or the dialog stayed")
    t.key(K.enter); t.key(K.right); t.key(K.enter)
    t.check(C.called(t, "nordvpn set protocol openvpn_tcp"), "calls " + t.calls())
  } },
  { id: "KEY-117", state: "connected", title: "The protocol cursor starts on the one in use again", run: function(t) {
    C.settingCursor(t, "autoconnect-place"); t.key(K.down); t.key(K.right); t.key(K.up); t.key(K.down)
    t.eq(t.panel.protocolIndex, 0, "protocol cursor")
  } },
  { id: "KEY-119", state: "connected", title: "↓ on Account details, the last setting, stays", run: function(t) {
    C.settingCursor(t, "account-details"); t.key(K.down)
    t.eq(cur(t), "content:account-details", "cursor")
  } },
  { id: "KEY-174", state: "connected", title: "Enter on Subscription opens Nord Account's subscriptions and closes the panel", run: function(t) {
    C.settingCursor(t, "plan"); t.clearCalls(); t.key(K.enter)
    t.check(C.called(t, "open https://my.nordaccount.com/billing/my-subscriptions/"), "no subscriptions page: " + t.calls())
    t.check(t.until(function() { return !t.panel.opened }, 2000), "the panel stayed open over the browser")
    t.check(C.notCalled(t, "nordvpn"), "ran nordvpn: " + t.calls())
  } },
  { id: "KEY-120", state: "connected", title: "Delete on Settings does nothing", run: function(t) {
    C.settingCursor(t, "killswitch")
    t.clearCalls(); t.key(K.del)
    t.eq([t.settings.favorites, t.settings.recent], [["c:PL", "c:GB", "t:US:New York"], ["c:PL", "c:NL", "g:Double_VPN", "c:DE", "c:SE", "t:JP:Tokyo"]], "places")
    t.check(C.notCalled(t, "nordvpn set "), "ran")
  } },
  { id: "KEY-195", state: "off", title: "A tab that is opened again has the cursor on its first row, not on the row of the last time", run: function(t) {
    toView(t, "locations"); C.cursorTo(t, "Germany")
    t.check(t.panel.locIndex > 5, "row " + t.panel.locIndex)
    C.settingCursor(t, "killswitch"); toView(t, "locations")
    t.eq([t.panel.view, cur(t)], ["locations", "content:Fastest server"], "tab, cursor")
  } },
  { id: "KEY-122", state: "connected", vars: ["DNS=9.9.9.9"], title: "No letter, digit or sign is a command: it goes to the search, or does nothing on a page of Settings or with Alt", run: function(t) {
    t.clearCalls()
    ;["c", "d", "r", "f", "h", "j", "k", "l", "x", "D", "1", "4", "#", "д"].forEach(function(sign) {
      toView(t, "settings"); t.panel.keyCatcher.forceActiveFocus(); t.panel.gate.hover("content", { settingIndex: 0 })
      // QtTest types only what is on its own keyboard.
      if (sign === "д") t.panel.typeKey({ text: sign, modifiers: Qt.NoModifier }); else t.type(sign)
      t.eq([t.panel.query, t.panel.view, searchFocused(t)], [sign, "settings", true], sign + " on Settings: query, tab, the search has the keyboard")
      t.panel.searchField.text = ""
    })
    t.panel.keyCatcher.forceActiveFocus(); t.type("den")
    t.eq([t.panel.query, C.rowTitles(t).indexOf("Denmark") !== -1], ["den", true], "a word: query, Denmark is found")
    t.key(K.esc)
    ;["security", "allowlist", "dns", "general"].forEach(function(page) {
      C.openPage(t, page)
      t.type("cdrhjklx443/"); t.key(K.enter); t.wait(100)
      t.eq([t.panel.query, t.panel.settingsPage, cur(t)], ["", page, "none"], page + ": query, page, cursor")
    })
    toView(t, "favorites"); C.cursorTo(t, "Poland"); t.panel.keyCatcher.forceActiveFocus()
    ;[Qt.Key_X, Qt.Key_J, Qt.Key_D].forEach(function(k) { t.key(k, Qt.AltModifier) })
    t.eq([t.panel.query, cur(t), t.panel.favorites], ["", "content:Poland", ["c:PL", "c:GB", "t:US:New York"]], "with Alt: query, cursor, favorites")
    t.wait(300)
    t.eq([C.changes(t), C.switches(t)], [[], []], "commands")
  } },
  { id: "KEY-123", state: "off", settings: { favorites: [], recent: ["c:DE"], lastTarget: "c:DE" }, title: "Quick connect goes to no place, not to the last one, off and connected; in a pause it is Resume now", run: function(t) {
    toView(t, "settings"); t.wait(100)
    C.connectsAgain(t, "nordvpn connect", function() { t.panel.quickConnect() })
    t.fake("connect Sweden"); t.vpn.refresh()
    t.check(t.until(function() { return t.vpn.status.country === "Sweden" }, 3000), "not in Sweden")
    C.connectsAgain(t, "nordvpn connect", function() { t.panel.quickConnect() })
    t.fake("connect Sweden"); t.vpn.refresh()
    t.check(t.until(function() { return t.vpn.status.country === "Sweden" }, 3000), "not in Sweden again")
    var place = "nordvpn connect Sweden " + t.vpn.status.city
    t.fake("pause 5m"); C.state(t, "paused")
    C.connectsAgain(t, place, function() { t.panel.quickConnect() })
  } },
  { id: "KEY-125", state: "off", title: "Disconnect while off: no red error", run: function(t) {
    t.vpn.disconnect(); t.wait(800)
    t.eq(C.told(t), "", "error")
  } },
  { id: "KEY-127", state: "daemon-down", title: "Setup, consent and login screens: letters and digits do nothing, or are typed into the login's paste field", run: function(t) {
    var bad = []
    ;["daemon-down", "no-access", "signed-out", "consent"].forEach(function(s) {
      t.start(s, {})
      t.wait(200); t.clearCalls()
      var view = t.panel.view
      t.type("cd1234r")
      t.wait(400)
      var ran = t.calls().filter(function(c) { return /^nordvpn (connect|disconnect)/.test(c) })
      if (ran.length > 0 || t.panel.view !== view || t.panel.query !== "") bad.push(s + ": " + ran.concat([t.panel.view, t.panel.query]).join(", "))
      if (s === "signed-out" && t.panel.pasteField.text !== "cd1234r") bad.push(s + ": not typed into the field")
    })
    t.eq(bad, [], "screens")
  } },

  // The logout dialog
  { id: "KEY-130", state: "connected", title: "The logout question names what happens, and no other key reaches the panel", run: function(t) {
    C.settingCursor(t, "account"); t.key(K.enter)
    t.check(t.shows("Log out of NordVPN on this computer? The VPN disconnects") && t.shows("Cancel") && t.shows("Log out"), "texts")
    t.key(Qt.Key_J); t.key(Qt.Key_1)
    t.eq([t.panel.view, cur(t)], ["settings", "content:account"], "the panel took a key")
  } },
  { id: "KEY-131", state: "connected", title: "Esc closes the question, not the panel, and nothing runs", run: function(t) {
    C.settingCursor(t, "account"); t.key(K.enter); t.clearCalls(); t.key(K.esc)
    t.check(!C.asks(t) && t.panel.opened, "dialog or panel")
    t.check(C.notCalled(t, "nordvpn logout"), "ran")
  } },
  { id: "KEY-133", state: "connected", title: "Log out, Enter: nordvpn logout in the background, then the login with the keyboard in the paste field", run: function(t) {
    C.settingCursor(t, "account"); t.key(K.enter)
    t.key(K.right)
    t.eq(C.dialog(t).selectedIndex, 1, "Log out not selected")
    t.clearCalls(); t.key(K.enter)
    t.check(C.called(t, "nordvpn logout"), "calls " + t.calls())
    t.check(!C.asks(t), "dialog still open")
    t.check(t.until(function() { return t.panel.screen === "signin" && t.card("Log in to NordVPN") !== null }, 3000), "no login card: " + JSON.stringify(t.texts().slice(0, 8)))
    t.check(t.until(function() { return t.panel.pasteField && t.panel.pasteField.activeFocus }, 1000), "the keyboard is not in the paste field")
    t.check(t.panel.opened && !t.vpn.waitingForBrowser, "the panel closed, or it waits for a browser")
    t.check(t.until(function() { return t.vpn.connectionState === "disconnected" }, 2000), "the VPN stayed up: " + t.vpn.connectionState)
    t.eq(t.vpn.lastError, "", "error")
    t.check(C.notCalled(t, "terminal"), "a terminal opened: " + t.calls())
  } },
  { id: "KEY-135", state: "connected", title: "Enter right after a question opened cancels it", run: function(t) {
    C.settingCursor(t, "account"); t.key(K.enter); t.clearCalls(); t.key(K.enter)
    t.check(C.notCalled(t, "nordvpn logout"), "logged out")
  } },
  { id: "KEY-176", state: "double", vars: ASKS, title: "After Cancel of a question the search that had the keyboard has it again, and no letter runs a command", run: function(t) {
    var cancels = [function() { t.key(K.enter) }, function() { t.key(K.esc) }, function() { C.answer(t, "Cancel") }]
    C.whisper(t); t.clearCalls()
    Object.keys(QUESTIONS).forEach(function(id, i) {
      askFromSearch(t, id); cancels[i % 3]()
      t.type("cdr")
      t.eq([C.asks(t), t.panel.query], [false, "cdr"], id + ": question, query")
      t.key(K.esc)
    })
    t.wait(300)
    t.eq(t.calls().filter(function(c) { return /^nordvpn (set |connect|disconnect|logout|groups)/.test(c) }), [], "commands")
  } },
  { id: "KEY-179", state: "double", vars: ASKS, title: "After the yes of every question the letters c, d and r run nothing either: only what the yes asks for runs", run: function(t) {
    Object.keys(QUESTIONS).forEach(function(id, i) {
      if (i > 0) t.start("double", { vars: ASKS })
      C.whisper(t); t.clearCalls()
      askFromSearch(t, id); C.answer(t, QUESTIONS[id].yes)
      t.type("cdr"); t.wait(400)
      t.eq([C.asks(t), C.switches(t)], [false, QUESTIONS[id].runs], id + ": question, commands")
    })
  } },

  // The mouse
  { id: "KEY-140", state: "connected", title: "Hover a row, a tab, a button, a card: the cursor goes there, the keys go on from there", run: function(t) {
    var out = []
    t.hover(t.row("Netherlands")); out.push(cur(t))
    t.key(K.down); out.push(cur(t))
    function litTab() { return ["favorites", "locations"].filter(function(view) { return tab(t, view).hasCursor }) }
    t.hover(tab(t, "locations")); out.push(cur(t))
    t.eq(litTab(), ["locations"], "the tab that is lit under the mouse")
    t.hover(t.button("Pause")); out.push(cur(t))
    t.key(K.right); out.push(cur(t))
    t.key(K.down)
    t.eq([cur(t), litTab()], ["tabs:favorites", ["favorites"]], "by keys: cursor, the tab that is lit")
    toView(t, "specialty")
    t.hover(C.groupItem(t, "Double VPN")); out.push(cur(t))
    t.key(K.down); out.push(cur(t))
    t.eq(out, ["content:Netherlands", "content:Double VPN", "tabs:favorites", "main:1", "main:2", "content:Double VPN", "content:Onion Over VPN"], "cursor")
    t.hover(C.named(t, "supportText")); t.eq([cur(t), lit(t)], ["head:support", ["support"]], "Support: cursor, lit")
    C.say(t, { error: C.TOO_MANY, of: "connect" }); t.wait(100); t.hover(C.errorLink(t))
    t.eq([t.panel.area, C.errorLink(t).hasCursor], ["main", true], "the link under an error")
    C.settingAt(t, "notify"); t.hover(C.pageHead(t))
    t.eq([t.panel.cursorActive, t.panel.area], [true, "back"], "the way back of a page")
  } },
  { id: "KEY-211", state: "connected", title: "After the keys have moved the cursor away, a pointer that moves inside its row or button takes it back", run: function(t) {
    function back(item, key) {
      t.hover(item); var out = [cur(t)]
      t.key(key); t.wait(100); out.push(cur(t))
      t.move(item, item.width / 2 + 3, item.height / 2); t.wait(50); out.push(cur(t))
      return out
    }
    t.eq(back(t.row("Poland"), K.down), ["content:Poland", "content:United Kingdom", "content:Poland"], "a place: hover, key, move")
    t.eq(back(t.button("Pause"), K.right), ["main:1", "main:2", "main:1"], "a button: hover, key, move")
    toView(t, "settings")
    t.eq(back(t.panel.settingsFlick.rowAt(0), K.down), ["content:killswitch", "content:autoconnect", "content:killswitch"], "a setting: hover, key, move")
  } },
  { id: "KEY-141", state: "connected", title: "A click on a row, a card or a button does what Enter does", run: function(t) {
    t.click(t.button("Pause"))
    t.eq(t.panel.mainActions, ["5m", "15m", "30m", "1h", "24h"], "Pause: the lengths")
    t.key(K.esc)
    // The pointer of the tests stays at Pause, so this is the second click of a double click.
    t.wait(450); t.clearCalls(); C.clickRow(t, "Germany")
    t.check(C.called(t, "nordvpn connect de"), "row: " + t.calls())
    C.state(t, "connected")
    toView(t, "specialty")
    t.clearCalls(); t.click(C.groupItem(t, "Double VPN"))
    t.check(C.called(t, "nordvpn connect Double_VPN"), "card: " + t.calls())
  } },
  { id: "KEY-142", state: "connected", title: "A click on each tab shows it", run: function(t) {
    var out = []
    ;["settings", "specialty", "locations", "favorites"].forEach(function(v) { t.click(tab(t, v)); t.wait(100); out.push(t.panel.view) })
    t.eq(out, ["settings", "specialty", "locations", "favorites"], "tabs")
  } },
  { id: "KEY-143", state: "off", title: "Hover a row without a star: the star shows; its click stars without connecting", run: function(t) {
    var star = rowButton(t, "Netherlands", "\u{F04D2}")
    t.check(star && star.opacity === 0, "the star shows before the hover")
    t.hover(t.row("Netherlands"))
    t.check(t.until(function() { return star.opacity === 1 }, 1000), "no star on hover")
    t.clearCalls(); t.click(star)
    t.check(t.settings.favorites.indexOf("c:NL") !== -1, "not starred: " + t.settings.favorites)
    t.check(C.notCalled(t, "nordvpn connect"), "connected: " + t.calls())
  } },
  { id: "KEY-144", state: "off", title: "The chevron opens and closes the cities; nothing connects", run: function(t) {
    t.clearCalls()
    t.click(rowButton(t, "United Kingdom", "\u{F0142}")); t.wait(100)
    var a = t.panel.openPath
    t.click(rowButton(t, "United Kingdom", "\u{F0140}")); t.wait(100)
    t.eq([a, t.panel.openPath], ["c:GB", ""], "open, closed")
    t.check(C.notCalled(t, "nordvpn connect") && C.notCalled(t, "nordvpn disconnect", 10), "calls " + t.calls())
  } },
  { id: "KEY-145", state: "connected", title: "A notch of the wheel is three rows, in the lists and in Settings; the cursor stays where the keys put it", run: function(t) {
    // The pointer rests on the list; the keys move the cursor; then the wheel.
    // Rows passing under the still pointer must not take the cursor (PointerGate.hover).
    toView(t, "locations")
    var row = t.row(t.panel.rows[2].title)
    t.hover(row)
    t.key(K.down); t.key(K.down)
    var at = cur(t), list = t.panel.locationList, y = list.contentY
    for (var i = 0; i < 3; i++) t.wheel(list, -120)
    t.wait(200)
    t.eq([cur(t), list.contentY - y], [at, 9 * list.slot], "cursor, scrolled by three notches")
    t.wheel(list, 120); t.eq(list.contentY - y, 6 * list.slot, "one back")
    toView(t, "settings"); t.wait(100)
    var box = t.panel.settingsFlick
    t.wheel(box, -120); t.eq(box.contentY, 3 * (t.panel.metrics.rowHeight + t.panel.metrics.row), "Settings: scrolled by a notch")
    t.wheel(box, -120); t.eq(box.contentY, box.contentHeight - box.height, "Settings: the end")
  } },
  { id: "KEY-213", state: "connected", title: "On a screen where the page scrolls too, the wheel goes on from the end of the list to the page", run: function(t) {
    var page = C.room(t, 480), list = t.panel.locationList, end = page.contentHeight - page.height
    toView(t, "locations"); t.wait(100)
    t.check(page.interactive, "the page fits")
    page.contentY = end - 40; list.contentY = list.originY + list.contentHeight - list.height - 200; t.wait(50)
    var y = list.contentY
    t.wheel(list, -120); t.wait(300)
    t.eq([list.contentY > y, page.contentY], [true, end - 40], "the list scrolls, the page")
    for (var i = 0; i < 4; i++) t.wheel(list, -120)
    t.check(t.until(function() { return list.atYEnd && page.contentY === end }, 1000), "at the end of the list the page stays: " + page.contentY + " of " + end)
  } },
  { id: "KEY-214", state: "connected", vars: ["PORTS=22 80 443 8080 9000 9999"], title: "PageUp and PageDown move by the rows in sight, in the lists, a search and Settings; Home and End move the caret", run: function(t) {
    function press(key, times) { for (var i = 0; i < times; i++) t.key(key); t.wait(50) }
    function whole(what) {
      var list = t.panel.locationList, row = list.itemAtIndex(t.panel.locIndex), y = row.mapToItem(list, 0, 0).y
      t.check(y >= 0 && y + row.height <= list.height, what + ": " + cur(t) + " is not whole in sight")
    }
    t.key(Qt.Key_PageUp); t.eq(cur(t), "main:0", "PageUp on the buttons")
    toView(t, "locations")
    var seen = []
    ;[Qt.Key_PageDown, Qt.Key_PageDown, Qt.Key_PageDown, Qt.Key_PageUp].forEach(function(key) { press(key, 1); seen.push(t.panel.locIndex); whole("Locations") })
    t.eq([t.panel.area, seen, searchFocused(t)], ["content", [0, 6, 12, 6], true], "area, rows, keyboard in the search")
    press(Qt.Key_PageDown, 40); t.eq(t.panel.locIndex, t.panel.rows.length - 1, "the last row"); whole("the end")
    press(Qt.Key_PageUp, 40); t.eq(cur(t), "content:Fastest server", "the first row")
    C.room(t, 639); press(Qt.Key_PageDown, 1)
    t.eq(t.panel.locIndex, Math.floor((t.panel.locationList.height + t.panel.locationList.spacing) / t.panel.locationList.slot), "a short screen: the rows in sight"); whole("a short screen")
    C.room(t, 0)
    t.type("united"); t.key(Qt.Key_Home); t.eq(t.panel.searchField.cursorPosition, 0, "Home")
    t.key(Qt.Key_End); t.eq(t.panel.searchField.cursorPosition, 6, "End")
    press(Qt.Key_PageDown, 9); t.eq([t.panel.locIndex, t.panel.query], [t.panel.rows.length - 1, "united"], "a search: the last row, the query")
    t.key(K.esc)
    C.settingCursor(t, "allowlist-use"); seen = []
    ;[Qt.Key_PageDown, Qt.Key_PageDown, Qt.Key_PageUp].forEach(function(key) { press(key, 1); seen.push(cur(t)) })
    t.eq(seen, ["content:port:22/UDP|TCP", "content:port:9999/UDP|TCP", "content:port:22/UDP|TCP"], "the allowlist, whose first rows are high")
    C.settingCursor(t, "allowlist-port"); t.key(K.enter)
    t.check(C.named(t, "portField").activeFocus, "the keyboard is not in the field")
    press(Qt.Key_PageDown, 1)
    t.eq([C.named(t, "portField").activeFocus, t.panel.area, t.panel.settingIndex > 3], [false, "content", true], "from a field: its keyboard, area, on an entry")
  } },
  { id: "KEY-146", state: "connected", title: "A short screen: the page scrolls to the list and back to the buttons", run: function(t) {
    var page = C.room(t, 400)
    t.check(t.until(function() { return page.height > 0 && page.contentHeight > page.height + 100 }, 2000), "the page fits: " + page.height + " of " + page.contentHeight)
    t.eq(Math.round(page.contentY), -page.topMargin, "page at the top")
    C.cursorTo(t, "Poland")
    t.check(t.until(function() { return page.contentY > 100 }, 2000), "the page did not scroll to the list: " + page.contentY)
    for (var i = 0; i < 6 && t.panel.area !== "main"; i++) t.key(K.up)
    t.eq(cur(t), "main:0", "cursor")
    t.check(t.until(function() { return page.contentY < 1 - page.topMargin }, 2000), "the page did not scroll to the buttons: " + page.contentY)
  } },
  { id: "KEY-207", state: "connected", title: "A short screen: the row with the cursor stays in the card, also when a query or the mouse put the cursor in the list", run: function(t) {
    var page = C.room(t, 504)
    function lowest() {
      var row = t.panel.locationList.itemAtIndex(t.panel.locIndex)
      return Math.round(row.mapToItem(page, 0, row.height).y - page.height)
    }
    function walk(from) {
      for (var i = 0; i < 6; i++) { t.key(K.down); t.wait(50); t.check(lowest() <= 0, from + ", key " + (i + 1) + ": " + cur(t) + " is " + lowest() + " px under the card") }
    }
    t.type("united"); walk("a query")
    t.key(K.esc); toView(t, "locations"); page.contentY = -page.topMargin; t.wait(50)
    t.hover(t.panel.locationList.itemAtIndex(0)); t.eq(cur(t), "content:Fastest server", "the mouse")
    walk("the mouse")
  } },
  { id: "KEY-208", state: "connected", title: "On a short screen the tab gives up whole rows first, so only the list scrolls; on a shorter one the page scrolls too", run: function(t) {
    var tall = C.room(t, 0).height, page = C.room(t, 639), hints = C.named(t, "keyHints")
    function shown(what) {
      t.wait(100)
      var under = Math.round(hints.mapToItem(page, 0, hints.height).y - page.height)
      var list = t.panel.listView ? t.panel.locationList : t.panel.settingsFlick, row = t.panel.metrics.rowHeight
      t.eq([page.interactive, under <= 0], [false, true], what + ": the page scrolls, the hints are in the card")
      if (!t.panel.listView) return t.eq(list.height % (row + t.panel.metrics.row), row, what + ": what is left for the last row")
      var last = C.lastWhole(t)
      t.eq([Math.round(last.bottom), list.rows[last.index].type === "header"], [list.height, false], what + ": the last whole row ends the list, it is a title")
    }
    // 1080p at scale 1.5: the first recent place is whole, right under its title.
    C.room(t, 684)
    var recent = t.panel.locationList
    t.eq(C.rowTitles(t).slice(4, 6), ["# recent", "Netherlands"], "684 px: the title and the first recent place")
    t.eq(C.lastWhole(t).index, 5, "684 px: the last whole row, Netherlands")
    C.room(t, 639)
    ;["favorites", "locations", "specialty", "settings"].forEach(function(view) { toView(t, view); shown(view) })
    C.settingAt(t, "notify"); shown("a page of Settings")
    toView(t, "locations"); t.type("united"); shown("a search"); t.key(K.esc)
    page = C.room(t, 480)
    var list = t.panel.locationList, bar = t.find(function(i) { return i.list === page && i.minimumSize !== undefined })
    t.eq([list.height, page.interactive, bar.visible, bar.width], [3 * list.slot - list.spacing, true, true, t.panel.metrics.scrollThumb], "480 px: three rows, the page scrolls, its bar")
    t.check(hints.mapToItem(list, 0, 0).y - list.height < t.panel.metrics.section + t.panel.metrics.row, "480 px: from the list to the hints")
    C.room(t, 0)
    t.eq([list.height, page.interactive, page.height], [t.panel.metrics.tabHeight, false, tall], "with room again: the list, the page scrolls, its height")
  } },
  { id: "KEY-215", state: "connected", title: "On a short screen every row of Favorites shows whole or not at all, by keys, the wheel, a star and an opened country", run: function(t) {
    var list = t.panel.locationList, bad = []
    function look(what) {
      t.wait(30)
      list.rows.forEach(function(row, i) {
        var item = list.itemAtIndex(i), top = item ? item.y - list.contentY : 0, end = item ? top + item.height : 0
        if (end > 0.5 && top < list.height - 0.5 && (top < -0.5 || end > list.height + 0.5)) bad.push(what + ": row " + i + " from " + top + " to " + end + " of " + list.height)
      })
    }
    function press(key, times, what) { for (var i = 0; i < times; i++) { t.key(key); look(what + " " + i) } }
    ;[684, 639].forEach(function(room) {
      C.room(t, room); look(room + " px")
      press(K.down, list.rows.length + 3, "down"); press(K.up, list.rows.length - 3, "up")
      t.key(Qt.Key_S, Qt.ControlModifier); t.wait(150); look("a star")
      press(K.right, 1, "opened"); press(K.down, 3, "under it"); press(K.left, 1, "closed"); press(K.up, 12, "to the top")
      t.wheel(list, -120); look("a notch"); t.wheel(list, -120); look("two"); t.wheel(list, 120); t.wheel(list, 120); look("back")
    })
    t.eq(bad, [], "rows that are cut")
    // The first pixels of a scroll go to the title, so the place under it stands still.
    C.room(t, 684); list.positionViewAtBeginning(); t.wait(50)
    var title = list.titleIndex, under = list.itemAtIndex(title + 1).y - list.contentY
    list.contentY += 10; t.wait(50)
    t.eq([Math.round(list.itemAtIndex(title + 1).y - list.contentY), list.lowered < 1], [Math.round(under), true], "the place under the title, the title")
  } },

  // Right-to-left
  { id: "KEY-150", state: "connected", language: "ar", title: "Arabic: ← goes to the next button, which is on the left", run: function(t) {
    t.key(K.left)
    t.eq(cur(t), "main:1", "cursor")
  } },
  { id: "KEY-151", state: "connected", language: "ar", title: "Arabic: ← opens a country; → closes", run: function(t) {
    toView(t, "locations")
    C.cursorTo(t, "ألمانيا")
    t.panel.keyCatcher.forceActiveFocus(); t.wait(100)
    t.key(K.left); var a = t.panel.openPath
    t.key(K.right); var b = t.panel.openPath
    t.key(K.left)
    t.eq([a, b, t.panel.openPath], ["c:DE", "", "c:DE"], "open, closed, open")
  } },
  { id: "KEY-152", state: "connected", language: "ar", title: "Arabic: ← in the field opens a country", run: function(t) {
    t.type("ger"); t.key(K.left)
    t.eq(t.panel.openPath, "c:DE", "open")
  } },

  // Key hints
  { id: "KEY-196", state: "connected", title: "The hints name the keys that do something where the cursor is; under the mouse the line stands still", run: function(t) {
    var said = [C.hint(t)]
    function press(key) { t.key(key); t.wait(100); said.push(C.hint(t)) }
    t.eq(cur(t), "main:0", "cursor at the open")
    press(K.down)
    t.eq([said, cur(t).split(":")[0]], [["↑↓ move · Enter press · Alt+1–4 tabs", "↑↓ move · ←→ tabs"], "tabs"], "buttons, tabs")
    toView(t, "specialty"); said = []
    C.cursorTo(t, "Double VPN"); said.push(C.hint(t)); press(K.right); press(K.down); press(K.down)
    t.eq([said.map(function(line) { return line.replace(" · Enter connect · Ctrl+S star", "") }), C.cursorKey(t)], [["→ open", "← close", "→ open", "← close"], "g:Double_VPN:DK"], "a group, open, Canada that opens too, Denmark that does not")
    toView(t, "favorites"); said = []
    C.cursorTo(t, "Fastest server"); said.push(C.hint(t))
    C.cursorTo(t, "United Kingdom"); said.push(C.hint(t)); press(K.right); press(K.down)
    t.eq(said, ["↑↓ move · Enter connect", "→ open · Enter connect · Ctrl+S star · Delete remove", "← close · Enter connect · Ctrl+S star · Delete remove", "← close · Enter connect · Ctrl+S star"], "Favorites: the fastest server, a favorite, open, a city of it")
    C.settingCursor(t, "security"); t.wait(100)
    t.eq(C.hint(t), "↑↓ move · Enter open", "Security and privacy")
    toView(t, "locations"); var at = C.rowIndex(t, "Albania") + 1, row = t.panel.locationList.itemAtIndex(at)
    t.move(row, 40, 10); t.wait(50); t.move(row, 60, 14); t.wait(100)
    t.eq([t.panel.area, t.panel.cursorActive, t.panel.locIndex, C.hint(t)], ["content", true, at, "↑↓ move · Enter connect · Ctrl+S star"], "the mouse on a row")
    t.hover(t.button("Pause")); t.wait(50)
    t.eq([t.panel.area, C.hint(t)], ["main", "↑↓ move · Enter connect · Ctrl+S star"], "the mouse on a button")
    t.type("alb"); t.wait(100)
    t.eq([cur(t), C.hint(t)], ["content:Albania", "↑↓ move · Enter connect · Ctrl+S star"], "a search: cursor, keys")
  } },
  { id: "KEY-197", state: "connected", vars: PLACE_ON, title: "Alt+1 to 4 open the tabs from everywhere, with no cursor, so Enter presses nothing; a digit alone is typed", run: function(t) {
    var K1 = [Qt.Key_1, Qt.Key_2, Qt.Key_3, Qt.Key_4], views = ["favorites", "locations", "specialty", "settings"]
    function alt(n) { t.key(K1[n - 1], Qt.AltModifier); t.wait(150) }
    t.clearCalls()
    ;[4, 1, 4, 2, 4, 3, 2, 1].forEach(function(n) {
      alt(n); t.key(K.enter)
      t.eq([t.panel.view, t.panel.query, cur(t), t.panel.keyCatcher.activeFocus && !searchFocused(t)], [views[n - 1], "", "none", n === 4], "Alt+" + n)
    })
    t.type("sw"); alt(4)
    t.eq([t.panel.view, t.panel.query, t.panel.searching], ["settings", "", false], "out of a search")
    t.key(K.down); t.eq(cur(t), "content:killswitch", "the first arrow key")
    C.openPlaces(t); t.type("po"); alt(3)
    t.eq([t.panel.picking, t.panel.view, t.panel.query], [false, "specialty", ""], "out of the places for auto-connect")
    C.openPage(t, "dns"); alt(4)
    t.eq([t.panel.settingsPage, t.panel.view], ["", "settings"], "out of a page")
    t.eq(C.changes(t), [], "commands")
    alt(2); t.type("2"); t.eq([t.panel.view, t.panel.query], ["locations", "2"], "a digit alone")
    alt(1); t.key(K.space); alt(1); t.key(K.down); t.key(K.down); t.key(K.del); t.wait(100)
    t.eq([t.panel.searchField.text, t.panel.favorites], ["", ["c:GB", "t:US:New York"]], "a space, then Alt+1: search field, favorites after Delete on Poland")
  } },
  { id: "KEY-199", state: "off", vars: ["DNS=9.9.9.9"], title: "A search from Settings that is emptied gives the keyboard back to the rows, on the tab and on a page", run: function(t) {
    var ends = { Esc: function() { t.key(K.esc) }, x: function() { t.click(C.named(t, "searchClear")) } }
    t.clearCalls()
    for (var how in ends) {
      C.settingCursor(t, "killswitch"); t.type("ge"); ends[how](); t.wait(100)
      t.eq([t.panel.query, searchFocused(t), t.panel.keyCatcher.activeFocus], ["", false, true], how + ": query, the search has the keyboard, the panel has it")
      var seen = []; for (var i = 0; i < 5; i++) { t.key(K.down); seen.push(cur(t)) }
      t.eq(seen.slice(-4), ["content:autoconnect", "content:autoconnect-place", "content:protocol", "content:security"], how + ": ↓")
      t.key(K.up); t.key(K.right); t.key(K.right); t.key(K.left)
      t.eq([cur(t), t.panel.protocolIndex], ["content:protocol", 1], how + ": the protocols")
      C.openPage(t, "dns"); t.click(t.panel.searchField); t.type("ge"); ends[how](); t.wait(100); t.type("443")
      t.eq([t.panel.query, t.panel.settingsPage], ["", "dns"], how + " on a page: query, page")
    }
    // With / or a click the keyboard is in the empty field.
    toView(t, "settings"); t.hover(t.panel.settingsFlick.rowAt(0)); t.key(Qt.Key_Slash); t.wait(50)
    for (var n = 0; n < 3; n++) t.key(K.down)
    t.key(K.right); t.key(K.right); t.key(K.left)
    t.eq([searchFocused(t), cur(t), t.panel.protocolIndex], [true, "content:protocol", 1], "in the empty field: keyboard, row, protocol")
    t.eq(C.changes(t), [], "commands")
  } },
  { id: "KEY-198", state: "connected", vars: ["DNS=9.9.9.9"], title: "Alt+1 in a field of Settings opens Favorites and types nothing; not while a question is open", run: function(t) {
    C.openPage(t, "dns"); t.panel.editSetting("dns-add"); t.wait(100)
    t.type("1.1"); t.key(Qt.Key_1, Qt.AltModifier); t.wait(150)
    t.eq([t.panel.view, t.panel.settingsPage, searchFocused(t), t.panel.query], ["favorites", "", true, ""], "tab, page, keyboard in the search, query")
    toView(t, "settings"); t.panel.activateSetting("account"); t.wait(100); t.key(Qt.Key_2, Qt.AltModifier); t.wait(100)
    t.eq([t.panel.view, C.asks(t)], ["settings", true], "a question")
    // The French layout has "&" on the key of 1, and none of its digits without Shift.
    t.panel.endQuestion(); t.wait(50)
    t.eq([t.panel.tabKey({ key: Qt.Key_Ampersand, modifiers: Qt.AltModifier, nativeScanCode: 10 }), t.panel.view], [true, "favorites"], "the key of 1 on the French layout")
    t.eq([[Qt.Key_Q, 24, Qt.AltModifier], [Qt.Key_1, 10, Qt.NoModifier], [Qt.Key_1, 10, Qt.AltModifier | Qt.ControlModifier], [Qt.Key_5, 14, Qt.AltModifier]].map(function(k) { return t.panel.tabKey({ key: k[0], nativeScanCode: k[1], modifiers: k[2] }) }), [false, false, false, false], "other keys")
  } },
  { id: "KEY-166", state: "off", vars: ["GROUP_LIST=Dedicated_IP Double_VPN Onion_Over_VPN Standard_VPN_Servers Dedicated_Server Extra_Group Last_Group"], settings: { favorites: [], recent: [] }, title: "Arrows start on the first group and scroll to the last group, Ctrl+S stars it", run: function(t) {
    toView(t, "specialty"); t.panel.gate.hover("tabs", {})
    t.key(K.down)
    t.check(C.groupItem(t, "Dedicated IP").hasCursor, "first group has no cursor")
    for (var n = 1; n < t.panel.rows.length; n++) t.key(K.down)
    var list = t.panel.locationList
    var last = C.groupItem(t, "Last Group")
    t.check(last && last.hasCursor && last.mapToItem(list, 0, 0).y + last.height <= list.height, "last group is cut or has no cursor")
    t.key(Qt.Key_S, Qt.ControlModifier)
    t.eq(t.settings.favorites, ["g:Last_Group"], "favorites")
    t.check(t.until(function() { return C.groupItem(t, "Last Group") && C.groupItem(t, "Last Group").hasCursor }, 1000), "cursor moved")
  } },

  { id: "KEY-175", state: "off", title: "A pointer that rests where the panel opens leaves the cursor on Quick connect; it takes the cursor when it moves", run: function(t) {
    var row = t.row("Netherlands")
    t.hover(row)
    t.eq(cur(t), "content:Netherlands", "hover")
    // Qt says that the pointer has left, and where it rests again, only with a frame, which a
    // busy machine draws late. A move before that is the first the panel sees: it counts as the rest.
    t.panel.close()
    t.check(t.until(function() { return !t.panel.gate.watch.hovered }, 5000), "the pointer has not left")
    t.panel.open()
    t.check(t.until(function() { return !t.panel.gate.unseen }, 5000), "the panel has not seen the pointer")
    t.wait(50)
    t.eq(cur(t), "main:0", "at the open")
    row = t.row("Netherlands")
    t.move(row, row.width / 2 + 3, row.height / 2)
    t.check(t.until(function() { return cur(t) === "content:Netherlands" }, 2000), "after a move: " + cur(t))
  } },
  { id: "KEY-177", state: "off", vars: ["CONNECT_LIMIT=0", "CONNECT_SECONDS=0"], title: "A link that comes and goes under a resting pointer does not take the cursor off the row the keys put it on", run: function(t) {
    C.settingCursor(t, "killswitch")
    t.panel.quickConnect()
    C.error(t, C.TOO_MANY)
    var link = C.errorLink(t), page = t.panel.keyCatcher
    var at = link.mapToItem(page, link.width / 2, link.height / 2)
    C.say(t, { error: "" }); t.wait(100)
    t.move(page, at.x, at.y); t.wait(50)
    t.key(K.down)
    var row = cur(t)
    t.panel.quickConnect()
    t.check(t.until(function() { return C.errorLink(t) !== null }, 3000), "no link")
    t.wait(200)
    t.eq(cur(t), row, "the cursor while the link is under the pointer")
    t.setVar("CONNECT_LIMIT=")
    t.panel.quickConnect()
    t.check(C.state(t, "connected") && C.errorLink(t) === null, "not connected, or the link stayed")
    t.move(page, at.x + 2, at.y + 1); t.wait(100)
    t.eq(cur(t), row, "the cursor after a move")
  } },
  { id: "KEY-209", state: "off", title: "Logged out elsewhere while a hover waits for the pointer to move: the move leaves the cursor on the login", run: function(t) {
    toView(t, "settings")
    // On the map there is nothing to press.
    var page = t.panel.keyCatcher
    t.move(page, 200, 150); t.wait(50); t.key(K.down)
    t.panel.gate.hover("content", { settingIndex: 0 })
    t.fake("logout")
    t.check(t.until(function() { return t.panel.screen === "signin" }, 4000), "screen " + t.panel.screen)
    t.wait(200)
    t.move(page, 204, 150); t.wait(50); t.move(page, 208, 150); t.wait(50)
    t.eq([t.panel.area, t.panel.cursorActive], ["signin", true], "cursor")
  } },
  { id: "KEY-178", state: "off", title: "/ on Settings, then Enter with nothing typed, presses the switch the cursor is on, not the first place of Locations", run: function(t) {
    toView(t, "settings"); t.panel.gate.hover("tabs", {}); t.key(K.down)
    t.key(Qt.Key_Slash); t.wait(50)
    t.eq([cur(t), searchFocused(t)], ["content:killswitch", true], "cursor, the search has the keyboard")
    t.clearCalls(); t.key(K.enter)
    t.check(C.called(t, "nordvpn set killswitch on"), "calls " + t.calls())
    t.eq(C.switches(t), [], "commands that switch the VPN")
  } },
  { id: "KEY-180", state: "connected", vars: PLACE_ON, title: "Enter on Auto-connect to opens the places, and the keys right after it choose none; Esc goes back to its row", run: function(t) {
    C.settingCursor(t, "autoconnect-place")
    t.clearCalls()
    t.panel.activateCursor()
    // With no moment between the keys, as a held key or a fast hand sends them.
    t.eq([t.panel.picking, searchFocused(t), cur(t)], [true, true, "none"], "open, the search has the keyboard, cursor")
    t.key(K.enter); t.key(K.enter); t.key(K.space); t.key(K.del)
    t.type("cd1x"); t.wait(300)
    t.eq([C.changes(t), t.panel.searchField.text, t.panel.view], [[], " cd1x", "settings"], "commands, query, tab")
    t.key(K.esc)
    t.eq([cur(t), t.panel.picking], ["none", true], "after Esc: cursor, open")
    t.key(K.enter); t.key(K.esc)
    t.eq([cur(t), t.panel.picking, searchFocused(t)], ["content:autoconnect-place", false, false], "after a second Esc: cursor, open, the search")
    t.key(K.enter)
    t.check(t.panel.picking, "Enter did not open it again")
    t.eq(C.changes(t), [], "commands")
  } },
  { id: "KEY-181", state: "connected", vars: PLACE_ON, title: "The places for auto-connect by keyboard: Enter sets a city; ↑ goes to the way back, then to the buttons", run: function(t) {
    C.openPlaces(t); t.clearCalls()
    t.key(K.down)
    t.eq(cur(t), "content:Fastest server", "first key")
    C.cursorTo(t, "Germany"); t.key(K.right); t.key(K.down)
    t.eq(cur(t), "content:Berlin", "an open country")
    t.key(K.enter)
    t.check(C.called(t, "nordvpn set autoconnect on Germany Berlin"), "calls " + t.calls())
    t.until(function() { return !t.vpn.busy }, 3000)
    t.eq(cur(t), "content:Berlin", "after Enter")
    t.key(K.left)
    t.eq([cur(t), t.panel.openPath], ["content:Germany", ""], "left")
    C.cursorTo(t, "Fastest server"); t.key(K.up)
    t.eq(cur(t).split(":")[0], "back", "over the first row")
    t.key(K.up)
    t.eq(cur(t), "main:0", "over the head")
    t.key(K.down); t.key(K.enter)
    t.eq([t.panel.picking, cur(t), C.changes(t)], [false, "content:autoconnect-place", ["nordvpn set autoconnect on Germany Berlin"]], "Enter on the head: open, cursor, commands")
  } },
  { id: "KEY-182", state: "connected", vars: PLACE_ON, title: "Stars, removal and the right click do nothing among the places for auto-connect", run: function(t) {
    var before = JSON.stringify(t.settings)
    C.openPlaces(t); C.cursorTo(t, "Poland"); t.clearCalls()
    var row = t.row("Poland")
    t.check(!t.findAll(function(i) { return i.objectName === "rowStar" && i.visible }).length, "a star shows")
    t.key(Qt.Key_S, Qt.ControlModifier); t.key(K.del); t.panel.favoriteCursor()
    t.click(row, Qt.RightButton); t.click(row, Qt.MiddleButton); t.wait(300)
    t.eq([C.changes(t), JSON.stringify(t.settings) === before, t.panel.picking, t.vpn.connectionState], [[], true, true, "connected"], "commands, settings kept, open, state")
  } },
  { id: "KEY-183", state: "connected", vars: PLACE_ON, title: "A double click on Auto-connect to chooses no place, and one on the way back opens no tab", run: function(t) {
    toView(t, "settings")
    var item = C.placeRow(t), page = t.panel.keyCatcher
    var at = item.mapToItem(page, item.width / 3, item.height / 2)
    t.move(page, at.x, at.y); t.wait(50)
    t.clearCalls()
    t.clickAt(page, at.x, at.y); t.clickAt(page, at.x, at.y); t.wait(200)
    t.eq([t.panel.picking, C.changes(t), cur(t)], [true, [], "none"], "open, commands, cursor")
    t.check(t.until(function() { return !t.panel.gate.swapped }, 1500), "the list takes no click")
    t.clickAt(page, at.x, at.y)
    t.check(t.until(function() { return C.changes(t).length === 1 }, 2000) && C.switches(t).length === 0, "a click after that: " + t.calls())
    var back = C.named(t, "pageTitle")
    at = back.mapToItem(page, 4, back.height / 2)
    t.clickAt(page, at.x, at.y); t.clickAt(page, at.x, at.y); t.wait(100)
    t.eq([t.panel.picking, t.panel.view], [false, "settings"], "back: open, tab")
  } },
  { id: "KEY-184", state: "connected", vars: PLACE_ON, title: "After a moment without an answer the search among the places for auto-connect is back, and no key reached the VPN", run: function(t) {
    C.openPlaces(t); t.type("ger")
    t.clearCalls()
    t.setVar("FROZEN_SECONDS=0", "FROZEN=1"); t.vpn.refresh()
    t.check(t.until(function() { return !t.panel.ready }, 3000), "every status was answered")
    t.wait(50)
    t.type("cd"); t.key(K.enter)
    t.setVar("FROZEN="); t.vpn.refresh()
    t.check(t.until(function() { return t.panel.ready }, 3000), "NordVPN still does not answer")
    t.key(K.enter); t.wait(200)
    t.eq([t.panel.picking, t.panel.query, searchFocused(t), cur(t), C.changes(t)], [true, "ger", true, "none", []], "open, query, the search has the keyboard, cursor, commands")
    // A letter that comes before the search has the keyboard again.
    t.panel.keyCatcher.forceActiveFocus(); t.type("m")
    t.eq([t.panel.query, searchFocused(t)], ["germ", true], "query, the search has the keyboard")
    t.key(K.down); t.key(K.enter)
    t.check(C.called(t, "nordvpn set autoconnect on de"), "calls " + t.calls())
    t.eq(C.switches(t), [], "commands that switch the VPN")
  } },
  { id: "KEY-185", state: "connected", vars: PLACE_ON.concat(ASKS), title: "A question over the places for auto-connect gives the keyboard and the query back; a logout closes the list", run: function(t) {
    C.ipc(t, "connect").connect("g:Double_VPN"); C.state(t, "connected")
    C.whisper(t); t.clearCalls()
    C.openPlaces(t); t.type("ger")
    t.click(t.button("Reconnect"))
    t.check(C.asks(t), "no question")
    t.type("cd"); t.key(K.esc); t.type("m")
    t.eq([C.asks(t), t.panel.picking, t.panel.query, C.changes(t)], [false, true, "germ", []], "question, open, query, commands")
    t.fake("logout")
    t.check(t.until(function() { return t.panel.screen === "signin" }, 4000), "screen " + t.panel.screen)
    t.eq([t.panel.picking, t.panel.query], [false, ""], "logged out: open, query")
  } },
  { id: "KEY-186", state: "connected", vars: PLACE_ON.concat(["PQ=disabled"]), title: "A new protocol while a place for auto-connect is chosen: the cursor stays on its place, and goes when that is gone", run: function(t) {
    C.openPlaces(t); C.cursorTo(t, "Germany")
    C.whisper(t)
    t.eq(cur(t), "content:Germany", "cursor")
    var row = t.row("Germany")
    t.check(row && row.hasCursor && row.mapToItem(t.panel.locationList, 0, 0).y >= 0 && row.mapToItem(t.panel.locationList, 0, row.height).y <= t.panel.locationList.height + 0.01, "Germany is out of sight")
    t.clearCalls(); t.key(K.enter)
    t.check(t.until(function() { return C.changes(t).length > 0 }, 2000), "Enter did nothing")
    t.eq(C.changes(t), ["nordvpn set autoconnect on de"], "commands")
    t.fake("set protocol nordlynx"); t.vpn.refresh()
    t.check(t.until(function() { return t.panel.groups.length === 5 }, 4000), "the groups are not back"); t.wait(100)
    t.eq(cur(t), "content:Germany", "cursor, the groups back")
    t.panel.locationList.positionViewAtBeginning(); t.wait(50)
    t.hover(t.row("Double VPN"))
    t.eq(cur(t), "content:Double VPN", "the mouse")
    C.whisper(t)
    t.eq(cur(t), "none", "cursor, its group gone")
    t.clearCalls(); t.key(K.enter); t.wait(300)
    t.eq(C.changes(t), [], "Enter with the group gone")
  } },
  { id: "KEY-187", state: "connected", vars: PLACE_ON, title: "A slow double click on Auto-connect to chooses no place; on the way back it opens no tab", run: function(t) {
    toView(t, "settings")
    var page = t.panel.keyCatcher
    function slowly(item, x) {
      var at = item.mapToItem(page, x, item.height / 2)
      t.move(page, at.x, at.y); t.wait(50)
      t.clickAt(page, at.x, at.y); t.wait(120)
      t.press(page, at.x, at.y); t.wait(300)
      t.release(page, at.x, at.y); t.wait(200)
    }
    t.clearCalls()
    slowly(C.placeRow(t), C.placeRow(t).width / 3)
    t.eq([t.panel.picking, C.changes(t)], [true, []], "open, commands")
    var back = C.named(t, "pageTitle")
    slowly(back, 4)
    t.eq([t.panel.picking, t.panel.view], [false, "settings"], "back: open, tab")
    C.openPlaces(t)
    var at = back.mapToItem(page, 4, back.height / 2)
    t.move(page, at.x, at.y); t.clickAt(page, at.x, at.y)
    var other = tab(t, "specialty")
    at = other.mapToItem(page, other.width / 2, other.height / 2)
    t.move(page, at.x, at.y); t.clickAt(page, at.x, at.y)
    t.eq([t.panel.picking, t.panel.view], [false, "specialty"], "a click on another tab at once: open, tab")
  } },
  { id: "KEY-194", state: "connected", vars: PLACE_ON, title: "Auto-connect to a group in a country, by keyboard: down to a city, ← back one level at a time, and by a search", run: function(t) {
    C.openPlaces(t); t.clearCalls()
    C.cursorTo(t, "Double VPN"); t.key(K.right); t.wait(100)
    C.cursorTo(t, "Canada"); t.key(K.right); t.wait(100); t.key(K.down)
    t.eq(C.cursorKey(t), "g:Double_VPN:CA:Montreal", "cursor")
    t.key(K.enter)
    t.check(t.until(function() { return C.placeSaid(t)[0] === C.DOUBLE + " United States › Montreal" }, 3000), "says " + C.placeSaid(t))
    t.key(K.left); t.wait(100); var one = C.cursorKey(t)
    t.key(K.left); t.wait(100)
    t.eq([one, C.cursorKey(t), t.panel.openPath], ["g:Double_VPN:CA", "g:Double_VPN", ""], "after ←, after ← again, open")
    t.type("double neth"); t.key(K.enter)
    t.check(t.until(function() { return C.placeSaid(t)[0] === C.DOUBLE + " Any country › Netherlands" }, 3000), "says " + C.placeSaid(t))
    t.eq(C.changes(t), ["nordvpn set autoconnect on --group Double_VPN Canada Montreal", "nordvpn set autoconnect on --group Double_VPN nl"], "commands")
  } },

  { id: "KEY-188", state: "connected", title: "A page of Settings by keyboard: Enter opens it and presses nothing there, Esc and the way back go to its row", run: function(t) {
    C.settingCursor(t, "security"); t.clearCalls()
    t.key(K.enter); t.key(K.enter); t.key(K.enter); t.wait(200)
    t.eq([t.panel.settingsPage, cur(t), C.changes(t)], ["security", "none", []], "after three Enters: page, cursor, commands")
    var lan = t.panel.settingIds.indexOf("lan-discovery")
    for (var n = 0; n <= lan; n++) t.key(K.down)
    t.eq(cur(t), "content:lan-discovery", "down")
    t.key(K.enter)
    t.check(C.called(t, "nordvpn set lan-discovery off"), "calls " + t.calls())
    for (n = 0; n <= lan; n++) t.key(K.up)
    t.eq(cur(t).split(":")[0], "back", "over the first row")
    t.key(K.left); t.key(K.right)
    t.eq([t.panel.view, t.panel.settingsPage], ["settings", "security"], "left and right on the way back: tab, page")
    t.key(K.up)
    t.eq(cur(t), "main:0", "over the way back")
    t.key(K.down); t.key(K.enter)
    t.eq([t.panel.settingsPage, cur(t)], ["", "content:security"], "Enter on the way back: page, cursor")
    C.settingAt(t, "notify"); t.key(K.esc); t.wait(100)
    t.eq([t.panel.opened, t.panel.settingsPage, cur(t)], [true, "", "content:general"], "Esc: panel, page, cursor")
    var list = t.panel.settingsFlick, row = list.rowAt(t.panel.settingIndex), y = row.mapToItem(list, 0, 0).y
    t.check(y >= -0.01 && y + row.height <= list.height + 0.01, "its row is out of sight: " + y)
    t.key(K.esc)
    t.eq(t.panel.opened, false, "a second Esc: panel")
  } },
  { id: "KEY-200", state: "connected", title: "Account details by keyboard: Enter on a line that only says something does nothing, on a document it opens the browser", run: function(t) {
    C.settingCursor(t, "account-details"); t.clearCalls()
    t.key(K.enter); t.wait(100)
    t.eq([cur(t), C.hint(t)], ["none", "↑↓ move · Enter open · Esc back"], "opened: cursor, hints")
    ;["account-created", "dedicated-ip", "dedicated-server", "mfa"].forEach(function(id) {
      t.key(K.down); t.key(K.enter); t.wait(50)
      t.eq([cur(t), t.panel.opened, t.panel.settingsPage, C.asks(t), C.changes(t)], ["content:" + id, true, "account-details", false, []], id + ": cursor, panel, page, question, commands")
    })
    t.key(K.down); t.key(K.enter)
    t.check(C.called(t, "open https://my.nordaccount.com/legal/terms-of-service/"), "no terms: " + t.calls())
    t.check(t.until(function() { return !t.panel.opened }, 2000), "the panel stayed open over the browser")
  } },
  { id: "KEY-189", state: "connected", title: "A double click on General opens the page and presses nothing on it; one on the way back opens no tab", run: function(t) {
    toView(t, "settings")
    var page = t.panel.keyCatcher
    function twice(item, x, slow) {
      var at = item.mapToItem(page, x, item.height / 2)
      t.move(page, at.x, at.y); t.wait(50)
      t.clickAt(page, at.x, at.y)
      if (slow) { t.wait(120); t.press(page, at.x, at.y); t.wait(300); t.release(page, at.x, at.y) }
      else t.clickAt(page, at.x, at.y)
      t.wait(100)
      return at
    }
    ;[false, true].forEach(function(slow) {
      var index = C.settingAt(t, "general"), list = t.panel.settingsFlick
      // General stands where Restore, the fourth row, comes on its page.
      list.contentY = list.rowAt(index - 3).y; t.wait(50)
      var row = list.rowAt(index)
      var at = twice(row, row.width - 40, slow)
      t.eq([t.panel.settingsPage, C.asks(t)], ["general", false], "open, question")
      t.until(function() { return !t.panel.gate.swapped }, 1500)
      t.clickAt(page, at.x, at.y)
      t.check(C.asks(t), "Restore takes no click after it: the pointer is not over it")
      t.key(K.esc)
      twice(C.pageHead(t), 4, slow)
      t.eq([t.panel.settingsPage, t.panel.view], ["", "settings"], "back: page, tab")
      t.until(function() { return !t.panel.gate.swapped }, 1500)
    })
  } },
  { id: "KEY-190", state: "connected", title: "A search from a page of Settings covers it; Esc empties it, then goes back, then closes the panel", run: function(t) {
    toView(t, "settings"); C.settingAt(t, "lan-discovery")
    t.click(t.panel.searchField); t.wait(50); t.type("ger")
    t.eq([C.rowTitles(t)[0], C.pageHead(t)], ["Germany", null], "first result, head")
    t.key(K.esc)
    t.eq([t.panel.query, t.panel.settingsPage, t.shows("LAN discovery")], ["", "security", true], "Esc: query, page")
    t.key(K.esc)
    t.eq([t.panel.settingsPage, t.panel.opened, searchFocused(t)], ["", true, false], "a second Esc: page, panel, the search has the keyboard")
    t.key(K.esc)
    t.eq(t.panel.opened, false, "a third Esc")
  } },
  { id: "KEY-191", state: "connected", title: "After any way out of a page of Settings the tab starts at its own rows, and Enter presses none", run: function(t) {
    ;[["Alt+4", function() { t.key(Qt.Key_4, Qt.AltModifier) }], ["openView", function() { C.ipc(t, "openView").openView("settings") }],
      ["Alt+3", function() { t.key(Qt.Key_3, Qt.AltModifier); C.setView(t, "settings") }],
      ["close", function() { t.panel.close(); t.wait(100); C.ipc(t, "openView").openView("settings"); t.wait(150); t.panel.cursorActive = false }]].forEach(function(way) {
      // Of the last row of the tab, which is out of sight at its top.
      toView(t, "settings"); C.settingAt(t, "terms"); t.panel.cursorActive = false; t.clearCalls()
      way[1](); t.wait(100)
      t.eq([t.panel.view, t.panel.settingsPage, Math.round(t.panel.settingsFlick.contentY), t.shows("Favorites")], ["settings", "", 0, true], way[0] + ": tab, page, scroll")
      t.key(K.enter); t.wait(200)
      t.eq([C.changes(t), t.panel.settingsPage], [[], ""], way[0] + ": Enter ran, page")
    })
    C.settingAt(t, "notify")
    t.fake("logout")
    t.check(t.until(function() { return t.panel.screen === "signin" }, 4000), "screen " + t.panel.screen)
    t.eq(t.panel.settingsPage, "", "after the logout")
  } },
  { id: "KEY-192", state: "connected", vars: PLACE_ON, title: "After a moment without an answer a page of Settings is back, and Enter pressed nothing; without one Esc closes the panel", run: function(t) {
    toView(t, "settings"); C.settingAt(t, "notify"); t.clearCalls()
    C.silentOnce(t)
    t.key(K.enter); t.wait(200)
    t.eq([t.panel.settingsPage, cur(t), C.changes(t)], ["general", "none", []], "page, cursor, commands")
    t.key(K.down); t.key(K.enter)
    t.check(C.called(t, "nordvpn set notify"), "the keyboard is not on the page: " + t.calls())
    ;[["page", function() { C.settingAt(t, "dns-add") }], ["places", function() { C.openPlaces(t) }]].forEach(function(over) {
      over[1](); t.setVar("FROZEN=1"); t.vpn.refresh()
      t.check(t.until(function() { return t.panel.screen === "waiting" }, 8000), over[0] + ": every status was answered")
      t.wait(50); t.key(K.esc)
      t.eq(t.panel.opened, false, over[0] + ": open after one Esc")
      t.setVar("FROZEN="); t.panel.open()
      t.check(t.until(function() { return t.panel.ready }, 8000), over[0] + ": NordVPN still does not answer")
    })
  } },
  { id: "KEY-205", state: "connected", title: "After a moment without an answer the results of a search are back, and an Enter meant for them presses no button", run: function(t) {
    toView(t, "locations"); t.type("ger"); t.wait(150)
    t.eq(cur(t), "content:Germany", "cursor on the result"); t.clearCalls()
    C.silentOnce(t)
    t.key(K.enter); t.wait(200)
    t.eq([t.panel.query, C.rowTitles(t)[0], cur(t), C.switches(t)], ["ger", "Germany", "none", []], "query, first result, cursor, commands")
    t.key(K.down); t.key(K.enter)
    t.check(C.called(t, "nordvpn connect de"), "the keyboard is not in the search: " + t.calls())
  } },
  { id: "KEY-193", state: "connected", language: "ar", title: "Arabic: a page of Settings opens with the arrow on the left and closes with the glyph on the right", run: function(t) {
    toView(t, "settings")
    var page = t.panel.keyCatcher
    function press(item, x) { var at = item.mapToItem(page, x, item.height / 2); t.move(page, at.x, at.y); t.clickAt(page, at.x, at.y); t.wait(50) }
    press(t.panel.settingsFlick.rowAt(C.settingAt(t, "security")), 24)
    t.eq(t.panel.settingsPage, "security", "open")
    t.until(function() { return !t.panel.gate.swapped }, 1500); t.clearCalls()
    press(t.panel.settingsFlick.rowAt(C.settingAt(t, "lan-discovery")), 30)
    t.check(C.called(t, "nordvpn set lan-discovery off"), "calls " + t.calls())
    var glyph = t.find(function(i) { return i.objectName === "rowGlyph" && i.visible && (i.parent === C.pageHead(t).parent || i.parent.parent === C.pageHead(t).parent) })
    t.check(glyph && glyph.mapToItem(page, 0, 0).x > C.pageHead(t).mapToItem(page, 0, 0).x, "the way back is not on the right")
    press(glyph, glyph.width / 2)
    t.eq(t.panel.settingsPage, "", "back")
  } },
  { id: "KEY-201", state: "off", title: "Enter, Space or Delete held down is one press; the arrows, and Delete in a text, go on", run: function(t) {
    t.clearCalls(); t.hold(K.enter, 1300)
    C.state(t, "connected")
    t.eq(C.switches(t), ["nordvpn connect"], "Quick connect")
    ;[[K.enter, "on"], [K.space, "off"]].forEach(function(key) {
      C.settingCursor(t, "killswitch"); t.clearCalls()
      t.hold(key[0], 600)
      t.check(t.until(function() { return !t.vpn.saving("killswitch") }, 3000), "Kill Switch is still saved")
      t.eq(C.changes(t), ["nordvpn set killswitch " + key[1]], "Kill Switch " + key[1])
    })
    C.settingCursor(t, "account"); t.clearCalls()
    t.hold(K.enter, 600)
    t.eq([C.asks(t), C.changes(t)], [true, []], "Log out: the question, commands")
    t.key(K.esc)
    toView(t, "favorites"); C.cursorTo(t, "Poland")
    t.hold(K.del, 600)
    t.eq(t.settings.favorites, ["c:GB", "t:US:New York"], "favorites")
    t.type("ger"); t.panel.searchField.cursorPosition = 0
    t.hold(K.del, 600)
    t.eq([t.panel.query, t.settings.favorites], ["", ["c:GB", "t:US:New York"]], "Delete in a text: query, favorites")
    toView(t, "locations"); C.cursorTo(t, "Fastest server")
    t.hold(K.down, 600)
    t.check(t.panel.locIndex > 5, "down stopped at row " + t.panel.locIndex)
    C.openPage(t, "dns"); t.panel.gate.hover("content", { settingIndex: 0 }); t.key(K.enter); t.wait(100)
    t.type("9.9.9.9"); t.clearCalls()
    t.hold(K.enter, 900)
    t.check(t.until(function() { return t.panel.entryIds.length === 1 }, 3000), "the server is not on the list")
    t.eq([C.changes(t), t.panel.settingsFlick.typedIn()], [["nordvpn set dns 9.9.9.9"], "dns-add"], "a field: commands, the keyboard")
    // The token leaves the field, and the cursor is on the browser's card then.
    t.start("signed-out"); t.clearCalls()
    t.panel.pasteField.insert(0, "0123456789abcdef".repeat(4))
    t.hold(K.enter, 600)
    t.eq(t.calls().filter(function(c) { return /^(nordvpn login|open)/.test(c) }).length, 1, "commands of the login")
  } },
  { id: "KEY-202", state: "connected", vars: ["PQ=disabled", "DNS=1.1.1.1", "LAN=disabled", "SUBNETS=10.0.0.0/8"], title: "A double click on what asks answers nothing, and one on Cancel presses nothing under it, on a short screen too", run: function(t) {
    var asks = { protocol: "TCP", protection: "", "lan-discovery": "", account: "Log out", defaults: "Restore", "dns-use": "", "allowlist-use": "" }
    // A switch is pressed on its row, where the yes comes.
    function control(id) { return asks[id] !== "" ? t.button(asks[id]) : t.panel.settingsFlick.rowAt(t.panel.settingIds.indexOf(id)) }
    ;[0, 600, 480].forEach(function(room) {
      C.room(t, room)
      for (var id in asks) {
        toView(t, "settings"); t.panel.settingsFlick.show(C.settingAt(t, id)); t.wait(100)
        t.panel.panelFlick.contentY = Math.max(-t.panel.panelFlick.topMargin, t.panel.panelFlick.contentHeight - t.panel.panelFlick.height)
        var item = control(id), at = room + " " + id
        t.clearCalls()
        t.doubleClick(item, asks[id] !== "" ? item.width / 2 : 320, item.height / 2); t.wait(300)
        t.eq([C.asks(t), C.changes(t)], [true, []], at + ": question, commands")
        var shown = t.panel.settingsPage
        t.until(function() { return !t.panel.gate.swapped }, 1500)
        var cancel = C.answerButton(t, "Cancel")
        if (cancel) t.doubleClick(cancel, cancel.width / 2, cancel.height / 2); t.wait(300)
        t.eq([C.asks(t), t.panel.view, t.panel.settingsPage, C.changes(t)], [false, "settings", shown, []], at + ", Cancel: question, tab, page, commands")
        t.until(function() { return !t.panel.gate.swapped }, 1500)
      }
    })
    C.room(t, 0)
    ;[["protection", "Turn off"], ["lan-discovery", "Continue"], ["defaults", "Restore"]].forEach(function(one) {
      toView(t, "settings"); t.panel.settingsFlick.show(C.settingAt(t, one[0])); t.wait(100)
      t.panel.activateSetting(one[0]); t.wait(100); t.until(function() { return !t.panel.gate.swapped }, 1500); t.clearCalls()
      var shown = t.panel.settingsPage, yes = C.answerButton(t, one[1])
      t.doubleClick(yes, yes.width / 2, yes.height / 2); t.wait(500)
      t.eq([C.changes(t).length, t.panel.view, t.panel.settingsPage, C.asks(t)], [1, "settings", shown, false], one[0] + ", the yes: commands, tab, page, question")
      t.until(function() { return !t.vpn.busy && !t.panel.gate.swapped }, 3000)
    })
  } },
  { id: "KEY-203", state: "connected", vars: ["PQ=disabled"], title: "A double click beside a question or the open lengths closes them and connects to no place under it", run: function(t) {
    var row = t.row("New York")
    ;[["a question", function() { t.panel.pickProtocol("openvpn_tcp") }], ["the lengths", function() { t.panel.pauseOpen = true }]].forEach(function(over) {
      over[1](); t.wait(100); t.until(function() { return !t.panel.gate.swapped }, 1500); t.clearCalls()
      t.doubleClick(row, 60, row.height / 2); t.wait(300)
      t.eq([C.asks(t), t.panel.pauseOpen, C.changes(t)], [false, false, []], over[0] + ": question, lengths, commands")
    })
    t.until(function() { return !t.panel.gate.swapped }, 1500)
    t.click(row)
    t.check(C.called(t, "nordvpn connect United_States New_York"), "a click after it: " + t.calls())
  } },
  { id: "KEY-204", state: "connected", title: "While the shell fades the panel out, a search, an open country and a page of Settings stay as they are", run: function(t) {
    function closed() { t.panel.close(); t.wait(50) }
    t.type("ger"); t.key(K.right); var rows = C.rowTitles(t)
    closed(); t.eq([t.panel.query, C.rowTitles(t)], ["ger", rows], "a search")
    t.panel.open(); t.wait(100); t.eq([t.panel.query, t.panel.openPath, cur(t)], ["", "", "main:0"], "opened: query, country, cursor")
    toView(t, "settings"); C.settingAt(t, "account"); t.panel.activateSetting("account"); t.wait(50)
    closed(); t.eq([C.asks(t), t.panel.view], [false, "settings"], "a question")
    t.panel.open(); t.wait(100); C.settingAt(t, "notify"); closed()
    t.eq([t.panel.settingsPage, t.panel.settingIds.indexOf("notify") !== -1], ["general", true], "a page")
    C.ipc(t, "openView").openView("settings"); t.wait(150)
    t.eq([t.panel.settingsPage, t.panel.view], ["", "settings"], "opened again: page, tab")
  } },
  { id: "KEY-210", state: "off", settings: { favorites: [], recent: [] }, title: "The next opening starts anew: the list and the page at their top, and no country open", run: function(t) {
    var list = t.panel.locationList, page = t.panel.panelFlick
    function top() { return [Math.round(list.contentY - list.originY), Math.round(page.contentY + page.topMargin)] }
    list.positionViewAtEnd(); t.wait(100)
    t.check(top()[0] > 200, "not scrolled")
    C.reopen(t); t.eq(top(), [0, 0], "scrolled: the list, the page")
    C.toggleRow(t, "Germany"); t.wait(100)
    t.check(C.rowIndex(t, "Berlin") !== -1, "Germany is not open")
    C.reopen(t); t.eq([t.panel.openPath, C.rowIndex(t, "Berlin")], ["", -1], "open country, a city of it")
    C.room(t, 480); page.contentY = page.contentHeight - page.height; t.wait(50)
    t.check(top()[1] > 0, "the page is not scrolled")
    C.reopen(t); t.eq(top(), [0, 0], "on a short screen: the list, the page")
  } },
  { id: "KEY-206", state: "off", settings: { favorites: ["c:PL", "c:GB", "c:DE", "c:US", "c:FR", "c:SE", "c:NL", "c:CA", "c:IT", "c:ES"], recent: [] }, title: "A pointer that comes straight onto the star or the chevron of a row takes the cursor there, also after a scroll under it", run: function(t) {
    ;["rowStar", "rowChevronSlot"].forEach(function(name) {
      function button(title) { return t.find(function(i) { return i.objectName === name && i.parent && i.parent.parent === t.row(title) }) }
      t.panel.locationList.positionViewAtBeginning(); t.wait(50)
      t.hover(button("United Kingdom")); var out = [cur(t)]
      t.hover(button("United States")); out.push(cur(t))
      var under = button("United States"), at = under.mapToItem(t.panel.keyCatcher, under.width / 2, under.height / 2)
      t.panel.locationList.contentY += 2 * t.panel.locationList.slot; t.wait(100)
      t.move(t.panel.keyCatcher, at.x + 4, at.y); t.wait(50)
      out.push(cur(t))
      t.eq(out, ["content:United Kingdom", "content:United States", "content:Sweden"], name + ": cursor")
    })
  } },

  // In the real bar, by hand (`bar`: the steps; tests/README.md)
  { id: "KEY-01", p: 1, bar: "State `connected`, favorites saved; open the panel, press `Enter`, open it again and type `ger`",
    expected: "The Favorites tab shows. The cursor is on `Reconnect`. The search field has the focus (its caret blinks). `Enter` presses `Reconnect`; `ger` goes to the search field",
    why: "the keyboard focus of the real layer-shell window; the sandbox swaps the shell's KeyboardPanel for a plain item" },
  { id: "KEY-147", p: 2, bar: "Click outside the panel",
    expected: "The panel closes",
    why: "the click outside is caught by the shell's real KeyboardPanel window, which the sandbox swaps for a plain item" }
]
