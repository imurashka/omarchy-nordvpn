.pragma library
.import "app/logic/Catalog.js" as Catalog
.import "app/logic/Rows.js" as Rows
.import "app/logic/Settings.js" as Settings

// What every case file shares: the default settings, the glyphs, and the
// steps cases repeat.

var DEFAULT_SETTINGS = { favorites: ["c:PL", "c:GB", "t:US:New York"], recent: ["c:PL", "c:NL", "g:Double_VPN", "c:DE", "c:SE", "t:JP:Tokyo"] }

var QUICK = "\u{F140B}"
// The icon of Double VPN.
var DOUBLE = Catalog.groupIcon("Double_VPN")
var LTR = function(s) { return "⁦" + s + "⁩" }

// The head's line, the way in, the lead and the text together, as it reads where there is room.
function hero(t) { var h = t.panel.heroLine, way = h.named || h; return [way.entry, way.via, way.lead, h.text].filter(Boolean).join(" ") }

// The item with this objectName, a part of the panel by its QML type, the bar
// icon and the map, when they show.
function named(t, name) { return t.find(function(i) { return i.objectName === name && i.visible }) }
function block(t, type) { return t.find(function(i) { return String(i).indexOf(type + "_") === 0 && i.visible }) }
function icon(t) { return t.find(function(i) { return i.active !== undefined && i.tooltipText !== undefined }) }
function map(t) { return t.find(function(i) { return i.serverPoint !== undefined }) }

// What the panel says over the map, an error or a note, or "".
function told(t) { return t.panel.notice ? t.panel.notice.text : "" }

// Gives the service an error or a note, by the names of Notices.js.
function say(t, what) { t.vpn.notices = Object.assign({}, t.vpn.notices, what) }

// NordVPN's reason for a refused connect, for CONNECT_LIMIT=0.
var TOO_MANY = "Too many connection attempts. Wait a while before trying again. Retrying now can make the waiting period longer."

// The panel closed for a page or a terminal, which an open one covers; opens
// it again.
function closedFor(t, what) {
  t.check(t.until(function() { return !t.panel.opened }, 2000), "the panel stayed open over " + what)
  t.panel.open()
  t.wait(150)
}

// What `read` returns, each new answer once, until `done` or for `ms`.
function seen(t, read, done, ms) {
  var out = []
  t.until(function() {
    var now = read()
    if (out[out.length - 1] !== now) out.push(now)
    return done()
  }, ms)
  return out
}

// What the panel says after a pause that ended without the VPN: NordVPN's sentence.
var NOT_BACK = "We couldn't connect you to the VPN. Please check your internet connection and try again"

// Waits for an error and checks its words over the map, and that none is cut.
function error(t, text, ms) {
  t.until(function() { return told(t) !== "" }, ms || 4000)
  t.eq(told(t), text, "over the map")
  t.wait(50)
  noticeFits(t)
}

// The same, as a warning: its title is in the urgent color.
function warned(t, text) {
  error(t, text)
  var title = named(t, "noticeTitle")
  t.check(title && sameColor(title.color, t.panel.urgent), "the title is not urgent")
}

// What stands over the map is whole and inside it.
function noticeFits(t) {
  // A new text is laid out in one of the next frames.
  t.until(function() { return !named(t, "noticeText").truncated }, 500)
  var title = named(t, "noticeTitle"), text = named(t, "noticeText"), link = errorLink(t)
  t.check(title && !title.truncated && title.lineCount === 1, "title: " + (title ? title.text : "none"))
  t.check(text && !text.truncated, "cut after " + (text ? text.lineCount : 0) + " lines: " + told(t))
  var world = map(t), last = link || text
  if (!world || !last) return
  var room = world.height - last.mapToItem(world, 0, last.height).y
  t.check(room >= 0, told(t) + ": " + Math.round(-room) + " px under the map")
}

// The link under the error, to NordVPN's page for it: its words, or "" for none.
function errorPage(t) {
  var link = errorLink(t)
  return link ? link.text : ""
}
// Whether an item is inside the page that scrolls. A button, a link or a tab
// grows with its text, and the page's layout with it, so only the width of the
// page's box says that the text is too long.
function inside(item) {
  var box = item.parent
  while (box.flickableDirection === undefined) box = box.parent
  var x = item.mapToItem(box.contentItem, 0, 0).x
  return x >= -0.01 && x + item.width <= box.contentWidth + 0.01
}

function errorLink(t) { return named(t, "errorPage") }

// Presses the link and checks the page, and that the panel makes room for it.
function openErrorPage(t, url) {
  t.clearCalls()
  t.click(errorLink(t))
  t.check(called(t, "open " + url), "no page " + url + ": " + t.calls())
  t.check(t.until(function() { return !t.panel.opened }, 2000), "the panel stayed open over the browser")
}

// Finds a shown QML Text, inside an item when one is given.
function textItem(t, text, owner) {
  return t.find(function(i) {
    if (!i.visible || i.opacity <= 0 || i.width <= 0 || i.lineCount === undefined || i.text !== text) return false
    if (!owner) return true
    for (var parent = i.parent; parent; parent = parent.parent) if (parent === owner) return true
    return false
  })
}

// The dialog of a question, whether it asks one, and a press on one of its buttons.
function dialog(t) { return t.find(function(i) { return i.selectedIndex !== undefined && i.confirmText !== undefined }) }
function asks(t) { var d = dialog(t); return !!d && d.opened }
function answerButton(t, text) { return t.find(function(i) { return i.modelData === text && i.destructive !== undefined && i.visible }) }
function answer(t, text) { t.click(answerButton(t, text)) }

// One poll that NordVPN does not answer, and the next one that it does.
function silentOnce(t) {
  t.setVar("FROZEN_SECONDS=0", "FROZEN=1"); t.vpn.refresh()
  t.check(t.until(function() { return t.vpn.problem !== "" }, 3000), "every status was answered")
  t.setVar("FROZEN="); t.vpn.refresh()
  t.check(t.until(function() { return t.vpn.problem === "" }, 3000), "NordVPN still does not answer")
  t.wait(300)
}

// The files on the disk are of `version` now, as after `omarchy plugin update`.
function installFiles(t, version) {
  var path = JSON.stringify(t.work + "/manifest.json")
  t.sh("jq '.version=\"" + version + "\"' " + JSON.stringify(t.vpn.manifestPath) + " >" + path + ".new && mv " + path + ".new " + path)
  t.vpn.manifestPath = t.work + "/manifest.json"
}

// Waits until a `nordvpn` call starting with `line` is logged.
function called(t, line, ms) {
  return t.until(function() { return t.calls().some(function(c) { return c === line || c.indexOf(line + " ") === 0 }) }, ms || 3000)
}

// How often it was.
function count(t, line) { return t.calls().filter(function(c) { return c === line }).length }

// The processes of this sandbox that have `text` in their command line, as their names.
function running(t, text) {
  return t.sh("grep -lszxF \"FAKE_NORDVPN_DIR=$FAKE_NORDVPN_DIR\" /proc/[0-9]*/environ | while IFS=/ read -r _ _ pid _; do "
    + "tr '\\0' ' ' 2>/dev/null </proc/$pid/cmdline | grep -q '[" + text[0] + "]" + text.slice(1) + "' && cat /proc/$pid/comm; done").split("\n").filter(function(l) { return l !== "" })
}

// Closes the panel and opens it again.
function reopen(t) { t.panel.close(); t.wait(100); t.panel.open(); t.wait(200) }

function notCalled(t, prefix, ms) {
  t.wait(ms || 600)
  return !t.calls().some(function(c) { return c.indexOf(prefix) === 0 })
}

// Waits until the panel shows this state of the VPN, with no command running, or the case
// fails. After a connect has ended the panel shows it as connecting until the next status.
function state(t, s, ms) {
  var ok = t.until(function() { return t.vpn.connectionState === s && !t.vpn.busy && !t.vpn.connecting }, ms || 5000)
  t.check(ok, "not " + s + ": " + t.vpn.connectionState + (t.vpn.busy ? ", busy" : "") + ", error " + JSON.stringify(t.vpn.lastError))
  return ok
}

// The panel on a screen with this much room for its card; gives the page that scrolls.
function room(t, height) {
  t.find(function(i) { return i.availableCardHeight !== undefined && i.fittedContentHeight !== undefined }).availableCardHeight = height
  t.wait(100)
  return t.panel.panelFlick
}

// The last row of the list that shows whole: its index, and where it ends in the list.
function lastWhole(t) {
  var list = t.panel.locationList, last = { index: -1, bottom: 0 }
  list.rows.forEach(function(row, i) {
    var item = list.itemAtIndex(i), bottom = item ? item.y + item.height - list.contentY : 0
    if (item && item.y >= list.contentY - 0.5 && bottom <= list.height + 0.5) last = { index: i, bottom: bottom }
  })
  return last
}

// The buttons under the map, as their texts.
function mainTexts(t) {
  return t.findAll(function(i) { return i.iconText !== undefined && i.text !== undefined && i.visible && i.hasCursor !== undefined && i.parent && i.parent.parent && String(i.parent).indexOf("QQuickRowLayout") === 0 && i.width > 0 }).map(function(i) { return i.text })
}

// The rows of the list, as their titles (headers as "# title"). What stands
// under an open row has only its own name; `rowPaths` tells it from the same
// name elsewhere.
function rowTitles(t) {
  return t.panel.rows.map(function(r) { return r.type === "header" ? "# " + r.label : (r.type === "quick" ? "Fastest server" : plain(Rows.title(r, t.panel.tr))) })
}
// Without the marks that keep "#318" from left to right.
function plain(text) { return text.replace(/[\u2066\u2069]/g, "") }
function rowPaths(t) { return t.panel.rows.map(function(r) { return r.type === "header" ? "# " + r.label : r.path }) }
// The line of keys at the bottom, without the marks that keep a key by its word.
function hint(t) { return named(t, "keyHints").text.replace(/[\u2066-\u2069]/g, "") }
// The rows marked as the connection, as their keys.
function currentKeys(t) { return t.panel.rows.filter(function(r) { return t.panel.rowIsCurrent(r) }).map(function(r) { return r.key }) }
// The key of the row that the cursor is on.
function cursorKey(t) { return t.panel.cursorActive && t.panel.area === "content" && t.panel.listView ? t.panel.rows[t.panel.locIndex].key : "none" }
// The row that a list keeps over the rows of an open one, or null.
function keptRow(t) {
  var box = named(t, "keptRow")
  return box ? box.children[0] : null
}
function chevronOf(t, row) {
  return t.find(function(i) {
    for (var p = i; i.objectName === "rowChevronSlot" && p; p = p.parent) if (p === row) return true
    return false
  })
}
// The chevron of the row with this path, scrolled into sight and not under the
// kept row.
function chevronAt(t, path) {
  var index = rowPaths(t).indexOf(path)
  t.panel.locationList.showRow(index); t.wait(100)
  return chevronOf(t, t.panel.locationList.itemAtIndex(index))
}

function rowIndex(t, title) { return rowTitles(t).indexOf(title) }
// Its chevron, without the mouse.
function toggleRow(t, title) { t.panel.toggleExpand(t.panel.rows[rowIndex(t, title)]) }

// Puts the keyboard cursor on the list's row `title` with the arrow keys
// from the buttons under the map. To a far row the cursor jumps, but for the
// last three.
function cursorTo(t, title) {
  var target = rowIndex(t, title)
  if (target < 0) { t.check(false, "no row " + title + " in " + JSON.stringify(rowTitles(t))); return false }
  for (var n = 0; n < 6 && t.panel.area !== "content"; n++) t.key(Qt.Key_Down)
  if (Math.abs(target - t.panel.locIndex) > 4) t.panel.applyCursor(Object.assign(t.panel.cursorState(), { locIndex: target + (t.panel.locIndex < target ? -3 : 3) }))
  for (var i = 0; i < 400 && t.panel.locIndex !== target; i++) t.key(t.panel.locIndex < target ? Qt.Key_Down : Qt.Key_Up)
  t.check(t.panel.area === "content" && t.panel.locIndex === target, "cursor not on " + title)
  return t.panel.locIndex === target
}

// NordWhisper is set in a terminal: it has other server groups, so the lists
// that have groups change.
function whisper(t) {
  t.fake("set protocol nordwhisper"); t.vpn.refresh()
  t.check(t.until(function() { return t.vpn.vpnSettings.protocol === "nordwhisper" && t.vpn.groups.indexOf("Obfuscated") !== -1 }, 4000), "NordWhisper is not seen: " + t.vpn.vpnSettings.protocol + ", " + t.vpn.groups)
  t.wait(150)
}

// Scrolls the list to the row and clicks it.
function clickRow(t, title) {
  var index = rowIndex(t, title)
  if (index < 0) { t.check(false, "no row " + title); return }
  t.panel.locationList.positionViewAtIndex(index, 1)
  t.wait(100)
  var item = t.find(function(i) { return i.rowIndex === index && i.row !== undefined && i.visible })
  t.click(item)
}

function isCurrent(t, title) {
  var r = t.panel.rows[rowIndex(t, title)]
  return !!r && t.panel.rowIsCurrent(r)
}

function setView(t, view) { t.panel.setView(view); t.wait(40) }

function ipc(t, name) {
  var data = t.panel.data
  for (var i = 0; i < data.length; i++) if (data[i] && typeof data[i][name] === "function" && typeof data[i].openView === "function") return data[i]
  return null
}

// Shows the page of Settings that has the row `id`, unless it is on show, and
// gives the row's number there.
function settingAt(t, id) {
  var page = Settings.pageOf(id)
  if (t.panel.view !== "settings") setView(t, "settings")
  if (t.panel.settingsPage !== page) { t.panel.settingsPage = page; t.wait(50) }
  return t.panel.settingIds.indexOf(id)
}
// The pages of Settings, "" for the tab itself, and the rows of one.
function settingsPages() { return Object.keys(Settings.PAGES) }
function pageRows(page) { return Settings.rows(page) }
// Shows Settings or one of its pages, from its top.
function openPage(t, page) { setView(t, "settings"); t.panel.settingsPage = page; t.wait(60) }
// Puts the cursor on a row of Settings, on its page, as the arrow keys do: gate.hover()
// waits for a pointer that rests to move.
function settingCursor(t, id) {
  if (t.panel.view !== "settings" || t.panel.settingIds.indexOf(id) === -1) settingAt(t, id)
  t.panel.applyCursor(Object.assign(t.panel.cursorState(), { active: true, area: "content", settingIndex: t.panel.settingIds.indexOf(id) }))
}
function pageHead(t) { return named(t, "pageTitle") }
// The buttons of the protocol, and a press on one, which asks first while the VPN is up.
function protocols(t) { return t.find(function(i) { return i.options !== undefined && i.cursorIndex !== undefined && i.visible }) }
function pickProtocol(t, label) {
  t.panel.settingsFlick.show(settingAt(t, "protocol")); t.wait(150)
  t.click(t.button(label))
}

// The row of Settings that opens the places for auto-connect, and a click on
// it. The list takes no click for a moment, the second one of a double click.
function placeRow(t) { return t.panel.settingsFlick.rowAt(t.panel.settingIds.indexOf("autoconnect-place")) }
function openPlaces(t) {
  setView(t, "settings")
  t.click(placeRow(t))
  t.check(t.panel.picking, "the list of places did not open")
  t.until(function() { return !t.panel.gate.swapped }, 1500)
}

// What the panel says about the place of auto-connect: over the list, in the
// row of Settings, and the rows it marks.
function placeSaid(t) {
  var head = t.find(function(i) { return i.objectName === "autoConnectPlace" })
  return [head.text, Settings.row("autoconnect-place", t.vpn, t.panel.settingsUi, t.panel.tr).lines[0], t.panel.picking ? rowTitles(t).filter(function(title, n) { return t.panel.rowIsCurrent(t.panel.rows[n]) }) : []]
}
var NO_PLACE = ["", "NordVPN does not say which place is saved", []]

// The line that a row of Settings shows, in the words there was room for.
function settingLine(t, row) {
  return t.find(function(i) {
    if (i.objectName !== "rowDescription") return false
    for (var parent = i.parent; parent; parent = parent.parent) if (parent === row) return true
    return false
  }).text
}

// The commands that change something.
function changes(t) { return t.calls().filter(function(c) { return /^nordvpn (set |connect|disconnect|pause|logout|allowlist)/.test(c) }) }

// The server groups on the Specialty tab, as their titles, and the row of one.
function groupTitles(t) { return t.vpn.groups.map(function(g) { return g.replace(/_/g, " ") }) }

function groupItem(t, title) {
  for (var i = 0; i < t.panel.rows.length; i++) if (t.panel.rows[i].type === "group" && t.panel.rows[i].title === title) return t.panel.locationList.itemAtIndex(i)
  return null
}

// A command from a terminal, which the case does not wait for.
function elsewhere(t, args) { t.sh("setsid -f env bash " + JSON.stringify(t.fakeScript) + " " + args + " >/dev/null 2>&1 </dev/null") }

// Polls every 10 s from here on, as with the panel closed, so a press comes
// before the poll that sees what was done elsewhere.
function pollSlowly(t) { t.vpn.panelOpen = false }

// Two colors within a rounding step of each other.
function sameColor(a, b) {
  return !!a && !!b && Math.abs(a.r - b.r) < 0.01 && Math.abs(a.g - b.g) < 0.01 && Math.abs(a.b - b.b) < 0.01 && Math.abs(a.a - b.a) < 0.01
}

// What a row says, as LocationRow draws it.
function subtitle(t, row) { return Rows.subtitle(row, t.panel.tr) }
function title(t, row) { return Rows.title(row, t.panel.tr) }
function lead(t, row) { return Rows.lead(row) }

// Waits until the fake's connect has started (its status says Connecting),
// so a cancel reaches a connect that is under way, or the case fails.
function connectStarted(t) {
  var ok = t.until(function() { return t.vpn.connectionState === "connecting" }, 2500)
  t.check(ok, "the connect did not start: " + t.vpn.connectionState)
  return ok
}

// The commands that switch the VPN, in their order.
function switches(t) { return t.calls().filter(function(c) { return /^nordvpn (connect|disconnect|pause)/.test(c) }) }

// A press runs `line`, a connect, and no other command that switches the VPN,
// which is up after it. The VPN may be up before it too.
function connectsAgain(t, line, press) {
  t.clearCalls()
  press()
  t.check(called(t, line), "calls " + t.calls())
  t.check(state(t, "connected"), "state " + t.vpn.connectionState)
  t.wait(300)
  t.eq([switches(t), t.vpn.connectionState, told(t)], [[line], "connected", ""], "commands, state, error")
}
