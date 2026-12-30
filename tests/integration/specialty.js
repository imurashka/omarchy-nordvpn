.pragma library
.import "common.js" as C

// The Specialty tab: a row for each group `nordvpn groups` prints, and a
// row connects with `nordvpn connect <group>`. What 6.2.1 does
// (docs/nordvpn-cli.md; the lists come from Nord's live server list and can
// change without a new client):
//   NordLynx, OpenVPN           Dedicated_IP Double_VPN Onion_Over_VPN Standard_VPN_Servers Dedicated_Server
//   NordWhisper                 Obfuscated Standard_VPN_Servers Dedicated_Server
// P2P is no group any more (`connect p2p` fails), the OpenVPN Obfuscated_Servers
// are gone. `nordvpn status` prints a `Group` line only while connected, only
// when the connect named the group, and only for Double VPN, Onion Over VPN,
// Dedicated IP and Obfuscated. Double VPN: two servers, sites see the second.
// Onion over VPN: on into Tor. Obfuscated: hides the VPN. Dedicated IP: an
// address of this account, a paid add-on. Dedicated server: a server of this
// account, NordLynx and post-quantum off.

function open(t) { C.setView(t, "specialty") }
// Clicks a protocol button in Settings and waits for the client to have it.
function pickProtocol(t, label, value) {
  C.setView(t, "settings"); t.panel.scrollSettingIntoView(t.panel.settingIds.indexOf("protocol")); t.wait(150)
  t.click(t.find(function(i) { return i.text === label && i.visible && i.width > 0 && i.lineCount !== undefined }))
  t.check(t.until(function() { return t.vpn.vpnSettings.protocol === value && !t.vpn.busy }, 3000), "protocol " + t.vpn.vpnSettings.protocol)
}
// The rows of the Netherlands in Double VPN: the open country, and what is marked
// for a connection that goes in through Sweden.
var NL = "g:Double_VPN/g:Double_VPN:NL"
var OVER_PAIR = ["g:Double_VPN", "g:Double_VPN:NL", "p:SE:NL"]
function openPairs(t) { open(t); t.panel.openPath = NL; t.wait(150) }
// What NordVPN's API says of the servers of a pair, and after how many seconds.
function answer(t, filter) { t.sh("cat >\"$FAKE_NORDVPN_DIR/recommend\" <<'EOF'\n" + filter + "\nEOF") }
function delay(t, seconds) { t.sh("echo " + seconds + " >\"$FAKE_NORDVPN_DIR/curl-delay\"") }
// How often it was asked.
function asked(t) { return t.calls().filter(function(c) { return c.indexOf("/v1/servers/recommendations?") !== -1 }).length }
// A press on a protocol, which asks before a reconnect.
function pressProtocol(t, label) {
  C.setView(t, "settings"); t.panel.scrollSettingIntoView(t.panel.settingIds.indexOf("protocol")); t.wait(150)
  t.click(t.find(function(i) { return i.text === label && i.visible && i.width > 0 && i.lineCount !== undefined }))
  t.wait(100)
}
// The fake's subscription links hold the pass "fake-pass", as the real ones
// hold one for the user's Nord Account: not in a text of the panel, in a
// command (a notification, a browser) or in the shell's log.
function passKept(t) {
  var pass = /fake-pass|trusted_pass/
  t.eq(t.findAll(function(i) { return typeof i.text === "string" && pass.test(i.text) }).length, 0, "texts with the pass")
  t.eq(t.calls().filter(function(c) { return pass.test(c) }).length, 0, "commands with the pass")
  t.eq(t.sh("grep -cE 'fake-pass|trusted_pass' " + JSON.stringify(t.work + "/log")).trim(), "0", "log lines with the pass")
}

var cases = [
  { id: "SPC-01", state: "off", title: "The list starts with the first group in the client's order", run: function(t) {
    C.setView(t, "favorites")
    var firstY = t.panel.locationList.itemAtIndex(0).mapToItem(null, 0, 0).y
    open(t)
    var list = t.panel.locationList
    var rows = []
    for (var index = 0; index < list.count; index++) rows.push(list.itemAtIndex(index).row.title)
    t.eq(rows, ["Dedicated IP", "Double VPN", "Onion Over VPN", "Standard VPN Servers", "Dedicated Server"], "rows")
    t.eq(list.itemAtIndex(0).mapToItem(null, 0, 0).y, firstY, "first row position")
  } },
  { id: "SPC-02", state: "off", title: "Each row's glyph and line, on NordLynx and NordWhisper", run: function(t) {
    open(t)
    var want = { Dedicated_IP: "An IP address only you use", Double_VPN: "Through two servers in two countries",
      Onion_Over_VPN: "VPN, then Tor, for .onion sites", Standard_VPN_Servers: "Ordinary servers, the fastest for every day",
      Obfuscated: "Hide the VPN on networks that block VPNs" }
    var bad = []
    function look() {
      t.vpn.groups.forEach(function(g) {
        if (!want[g]) return
        var c = C.groupItem(t, g.replace(/_/g, " "))
        if (!c || c.subtitle !== want[g] || c.leadText === "") bad.push(g + ": " + (c ? c.subtitle : "no row"))
      })
    }
    look()
    t.setVar("PROTOCOL=nordwhisper"); t.vpn.refreshDetails(); t.until(function() { return t.vpn.groups[0] === "Obfuscated" }, 2000); t.wait(200)
    look()
    t.eq(bad, [], "rows")
  } },
  { id: "SPC-03", state: "off", title: "Dedicated Server has a line", run: function(t) {
    open(t)
    var c = C.groupItem(t, "Dedicated Server")
    t.check(c && c.subtitle !== "", "no line")
  } },
  { id: "SPC-04", state: "off", vars: ["GROUP_LIST=Double_VPN Foo_Bar"], title: "A group with no text: its name, the generic glyph, no key", run: function(t) {
    open(t)
    var c = C.groupItem(t, "Foo Bar")
    t.check(c && c.subtitle === "" && c.leadText === "\u{F0582}", "row " + (c ? c.subtitle + " " + c.leadText : "missing"))
    t.check(!t.texts().some(function(s) { return s.indexOf("group.") !== -1 }), "a key shows")
  } },
  { id: "SPC-05", state: "off", title: "NordLynx groups", run: function(t) {
    t.eq(t.vpn.groups, ["Dedicated_IP", "Double_VPN", "Onion_Over_VPN", "Standard_VPN_Servers", "Dedicated_Server"], "groups")
  } },
  { id: "SPC-08", state: "off", title: "groups fails: the list stays, no error", run: function(t) {
    open(t)
    var before = t.vpn.groups.slice()
    t.setVar("GROUPS_FAIL=1"); t.vpn.refreshDetails(); t.wait(800)
    t.eq([t.vpn.groups, t.vpn.lastError], [before, ""], "groups, error")
  } },
  { id: "SPC-09", state: "off", settings: { favorites: [], recent: [] }, title: "A row's star: shows under the cursor, stars without connecting", run: function(t) {
    open(t)
    t.panel.gate.hover("content", { locIndex: 1 }); t.wait(200)
    var star = t.findAll(function(i) { return i.iconText === "\u{F04D2}" && i.visible && i.opacity > 0.5 })[0]
    t.check(!!star, "no star")
    t.clearCalls(); t.click(star)
    t.eq(t.settings.favorites, ["g:Double_VPN"], "favorites")
    t.check(C.notCalled(t, "nordvpn connect"), "connected")
  } },
  { id: "SPC-10", state: "off", settings: { favorites: ["g:Double_VPN"], recent: [] }, title: "A starred group keeps its star and is on Favorites", run: function(t) {
    open(t)
    t.check(t.findAll(function(i) { return i.iconText === "\u{F04CE}" && i.visible && i.opacity > 0.5 }).length === 1, "no star")
    C.setView(t, "favorites")
    t.check(C.rowIndex(t, "Double VPN") !== -1, "not on Favorites")
  } },
  { id: "SPC-11", state: "off", settings: { favorites: ["g:P2P"], recent: [] }, title: "An old g:P2P favorite: the client's error, and Delete removes it", run: function(t) {
    C.clickRow(t, "P2P")
    t.until(function() { return t.vpn.lastError !== "" }, 3000)
    t.check(t.shows("P2P group is no longer available. All servers now support P2P."), "error " + t.vpn.lastError)
    C.cursorTo(t, "P2P"); t.key(Qt.Key_Delete)
    t.eq(t.settings.favorites, [], "favorites")
  } },
  { id: "SPC-12", state: "off", vars: ["PQ=disabled"], title: "The protocol is changed in a terminal: the cursor stays on its group, and goes when the group is gone, so Enter connects to no other one", run: function(t) {
    open(t)
    function onGroup(title) {
      t.panel.gate.hover("content", { locIndex: C.rowIndex(t, title) })
      t.eq(shown(t), title, "cursor")
    }
    function shown(t) { return t.panel.cursorActive ? C.rowTitles(t)[t.panel.locIndex] : "none" }
    onGroup("Standard VPN Servers")
    C.whisperGroups(t)
    t.eq(shown(t), "Standard VPN Servers", "the group that stays")
    t.fake("set protocol nordlynx"); t.vpn.refresh()
    t.check(t.until(function() { return t.panel.groups.length === 5 }, 4000), "the groups are not back"); t.wait(100)
    onGroup("Double VPN")
    C.whisperGroups(t)
    t.eq(shown(t), "none", "the group that is gone")
    t.clearCalls(); t.key(Qt.Key_Return); t.wait(300)
    t.eq(C.changes(t), [], "commands")
  } },
  // A group opens its countries, and a country its cities. The sandbox has a
  // small list of servers (tools/sandbox/servers.json).
  { id: "SPC-40", state: "off", title: "The chevron of Double VPN opens its countries, the one of a country its cities, and they close; nothing connects", run: function(t) {
    open(t); t.clearCalls()
    t.eq(t.panel.rows.filter(function(r) { return r.expandable }).map(function(r) { return r.title }), ["Double VPN", "Onion Over VPN"], "groups that open")
    t.click(C.chevronAt(t, "g:Double_VPN")); t.wait(200)
    t.eq(C.rowTitles(t).slice(1, 13), ["Double VPN", "Canada", "Denmark", "France", "Hong Kong", "Netherlands", "Sweden", "Switzerland", "Taiwan", "United Kingdom", "United States", "Onion Over VPN"], "rows")
    t.click(C.chevronAt(t, "g:Double_VPN/g:Double_VPN:CA")); t.wait(200)
    t.eq(C.rowTitles(t).slice(1, 6), ["Double VPN", "Canada", "Montreal", "Toronto", "Denmark"], "with Canada open")
    t.click(C.chevronAt(t, "g:Double_VPN")); t.wait(200)
    t.eq(C.rowTitles(t), C.groupTitles(t), "closed")
    t.eq(C.switches(t), [], "commands")
  } },
  { id: "SPC-41", state: "off", vars: ["CONNECT_SECONDS=1.5"], settings: { favorites: [], recent: [] }, title: "Click Netherlands under Double VPN: it connects through the group there, and the head, the marked rows and the recent place say so", run: function(t) {
    open(t); C.toggleRow(t, "Double VPN"); t.wait(150)
    t.clearCalls(); C.clickRow(t, "Netherlands")
    t.check(C.called(t, "nordvpn connect --group Double_VPN nl"), "calls " + t.calls())
    t.check(t.until(function() { return C.hero(t).indexOf("Connecting to Any country › Netherlands…") !== -1 }, 2000), "head while connecting " + C.hero(t))
    var going = C.currentKeys(t)
    t.check(C.state(t, "connected"), "state " + t.vpn.connectionState)
    t.check(/^\S+ [A-Z][A-Za-z ]+ › 🇳🇱 Amsterdam · /.test(C.hero(t)), "head " + C.hero(t))
    t.eq([going, C.currentKeys(t)], [["g:Double_VPN", "g:Double_VPN:NL"], ["g:Double_VPN", "g:Double_VPN:NL"]], "marked while connecting, and then")
    C.setView(t, "locations")
    t.eq(C.currentKeys(t), [], "marked on Locations")
    C.setView(t, "favorites")
    t.eq([C.rowTitles(t), C.currentKeys(t), t.settings.lastTarget], [["Fastest server", "# recent", "Any country › Netherlands"], ["g:Double_VPN:NL"], "g:Double_VPN:NL"], "Favorites, marked, last")
  } },
  { id: "SPC-42", state: "off", title: "By keyboard: → opens Double VPN and a country of it, Enter connects to a city there, ← goes back one level at a time", run: function(t) {
    open(t); C.cursorTo(t, "Double VPN")
    t.key(Qt.Key_Right); t.wait(150)
    t.eq(t.panel.openPath, "g:Double_VPN", "open")
    C.cursorTo(t, "United States"); t.key(Qt.Key_Right); t.wait(150)
    t.key(Qt.Key_Down); t.key(Qt.Key_Down); t.wait(100)
    t.eq(C.cursorKey(t), "g:Double_VPN:US:New York", "cursor")
    t.clearCalls(); t.key(Qt.Key_Return)
    t.check(C.called(t, "nordvpn connect --group Double_VPN United_States New_York"), "calls " + t.calls())
    t.check(C.state(t, "connected"), "state " + t.vpn.connectionState)
    t.key(Qt.Key_Left); t.wait(150); var one = [C.cursorKey(t), t.panel.openPath]
    t.key(Qt.Key_Left); t.wait(150); var two = [C.cursorKey(t), t.panel.openPath]
    t.eq([one, two], [["g:Double_VPN:US", "g:Double_VPN"], ["g:Double_VPN", ""]], "after ←, after ← again")
    t.check(C.groupItem(t, "Double VPN").isCurrent, "the closed group is not marked")
  } },
  { id: "SPC-43", state: "off", vars: ["PROTOCOL=nordwhisper"], title: "Far down in the 150 countries of Obfuscated: the group stays at the top of the list, the cursor's row is never under it, and one ← goes back to it", run: function(t) {
    open(t); C.cursorTo(t, "Obfuscated"); t.key(Qt.Key_Right); t.wait(200)
    t.check(t.panel.rows.length > 140, "rows " + t.panel.rows.length)
    t.eq(C.keptRow(t), null, "kept over itself")
    C.cursorTo(t, "Sweden"); t.wait(150)
    function inSight(label) {
      var kept = C.keptRow(t), list = t.panel.locationList
      t.check(kept !== null, label + ": the group is not kept")
      if (!kept) return
      var y = list.itemAtIndex(t.panel.locIndex).mapToItem(list, 0, 0).y
      t.eq([C.title(t, kept.row), Math.round(kept.parent.y)], ["Obfuscated", 0], label + ": kept")
      t.check(y >= kept.height && y + kept.height <= list.height + 0.5, label + ": the row is at " + y + ", the kept one ends at " + kept.height)
    }
    inSight("down to Sweden")
    for (var i = 0; i < 9; i++) t.key(Qt.Key_Up)
    t.wait(150); inSight("nine rows up")
    t.key(Qt.Key_Left); t.wait(200)
    t.eq([C.cursorKey(t), t.panel.openPath, Math.round(t.panel.locationList.contentY)], ["g:Obfuscated", "", 0], "cursor, open, scroll")
  } },
  { id: "SPC-44", state: "off", vars: ["PROTOCOL=nordwhisper"], title: "By mouse, far down among the cities of the United States in Obfuscated: the kept row names both; its chevron goes back to the country, then to the group; a click on it connects there", run: function(t) {
    open(t); C.toggleRow(t, "Obfuscated"); t.wait(150); C.toggleRow(t, "United States"); t.wait(150)
    var list = t.panel.locationList, us = C.rowPaths(t).indexOf("g:Obfuscated/g:Obfuscated:US")
    list.positionViewAtIndex(us + 30, 0); t.wait(150)
    var kept = C.keptRow(t)
    t.eq(C.title(t, kept.row), "Obfuscated › United States", "kept")
    t.clearCalls(); t.click(C.chevronOf(t, kept)); t.wait(200)
    var row = list.itemAtIndex(us), y = row ? row.mapToItem(list, 0, 0).y : -1
    t.eq(t.panel.openPath, "g:Obfuscated", "open after the first press")
    t.check(y >= row.height && y < list.height, "United States is not in sight: " + y)
    t.eq(C.title(t, C.keptRow(t).row), "Obfuscated", "kept after the first press")
    t.click(C.chevronOf(t, C.keptRow(t))); t.wait(200)
    t.eq([t.panel.openPath, Math.round(list.contentY), C.switches(t)], ["", 0, []], "open, scroll, commands")
    t.until(function() { return !t.panel.gate.swapped }, 1500)
    C.toggleRow(t, "Obfuscated"); t.wait(150); list.positionViewAtIndex(40, 0); t.wait(150)
    t.click(C.keptRow(t))
    t.check(C.called(t, "nordvpn connect Obfuscated"), "calls " + t.calls())
  } },
  { id: "SPC-45", state: "off", settings: { favorites: ["c:NL"], recent: [] }, title: "The star of Netherlands under Double VPN is not the one of Netherlands: both are favorites, told apart by the group's icon and name, and each goes by itself", run: function(t) {
    open(t); C.toggleRow(t, "Double VPN"); t.wait(150)
    C.cursorTo(t, "Netherlands")
    t.eq(t.panel.rows[t.panel.locIndex].favorite, false, "starred by the plain one")
    t.key(Qt.Key_S, Qt.ControlModifier); t.wait(150)
    t.eq([t.settings.favorites, C.cursorKey(t), t.panel.openPath], [["c:NL", "g:Double_VPN:NL"], "g:Double_VPN:NL", "g:Double_VPN"], "favorites, cursor, open")
    C.setView(t, "favorites")
    t.eq(C.rowTitles(t), ["Fastest server", "Netherlands", "Any country › Netherlands"], "Favorites")
    var rows = [1, 2].map(function(i) { return t.panel.locationList.itemAtIndex(i) })
    t.eq(rows.map(function(r) { return [r.leadText, r.subtitle] }), [["🇳🇱", "189 servers"], ["\u{F0D3C}", "Double VPN · 5 servers"]], "glyph, line")
    t.clearCalls(); C.clickRow(t, "Any country › Netherlands")
    t.check(C.called(t, "nordvpn connect --group Double_VPN nl") && C.state(t, "connected"), "calls " + t.calls())
    t.eq(C.currentKeys(t), ["g:Double_VPN:NL"], "marked")
    C.cursorTo(t, "Any country › Netherlands"); t.key(Qt.Key_Delete)
    t.eq(t.settings.favorites, ["c:NL"], "after Delete")
  } },
  { id: "SPC-46", state: "off", vars: ["PQ=disabled"], title: "The protocol is changed in a terminal while the cursor is on a country of Double VPN: the group goes with its countries, and Enter connects nowhere", run: function(t) {
    open(t); C.cursorTo(t, "Double VPN"); t.key(Qt.Key_Right); t.wait(150)
    C.cursorTo(t, "Sweden")
    C.whisperGroups(t)
    t.eq([C.rowTitles(t), C.cursorKey(t)], [["Obfuscated", "Standard VPN Servers", "Dedicated Server"], "none"], "rows, cursor")
    t.clearCalls(); t.key(Qt.Key_Return); t.wait(300)
    t.eq(C.changes(t), [], "commands")
    // A place that both protocols have stays under the cursor.
    t.fake("set protocol openvpn_udp"); t.vpn.refresh()
    t.check(t.until(function() { return t.vpn.groups.indexOf("Double_VPN") !== -1 }, 4000), "no Double VPN"); t.wait(150)
    if (t.panel.openPath === "" ) C.toggleRow(t, "Double VPN")
    C.cursorTo(t, "Sweden")
    t.fake("set protocol nordlynx"); t.vpn.refresh()
    t.check(t.until(function() { return t.vpn.groups.indexOf("Dedicated_Server") !== -1 && t.vpn.protocol === "nordlynx" }, 4000), "not NordLynx"); t.wait(150)
    t.eq(C.cursorKey(t), "g:Double_VPN:SE", "cursor")
  } },
  { id: "SPC-47", state: "off", settings: { favorites: [], recent: [] }, title: "Onion Over VPN in Sweden: the head names the group and the city; Reconnect, a pause and Resume now stay there", run: function(t) {
    open(t); C.toggleRow(t, "Onion Over VPN"); t.wait(150)
    C.clickRow(t, "Sweden"); t.check(C.state(t, "connected"), "state " + t.vpn.connectionState)
    t.check(/^\S+ Onion Over VPN › 🇸🇪 Stockholm · /.test(C.hero(t)), "head " + C.hero(t))
    var line = "nordvpn connect --group Onion_Over_VPN se"
    C.connectsAgain(t, line, function() { t.click(t.button("Reconnect")) })
    t.vpn.pause("5m"); t.check(C.state(t, "paused"), "not paused")
    C.connectsAgain(t, line, function() { t.click(t.button("Resume now")) })
    t.eq(t.settings.recent, ["g:Onion_Over_VPN:SE"], "recent")
  } },
  { id: "SPC-48", state: "off", catalog: "names", title: "With no list of servers no group has a chevron, and → does nothing", run: function(t) {
    open(t)
    t.eq(t.panel.rows.filter(function(r) { return r.expandable }).length, 0, "groups that open")
    C.cursorTo(t, "Double VPN"); t.key(Qt.Key_Right); t.wait(150)
    t.eq([t.panel.openPath, C.rowTitles(t)], ["", C.groupTitles(t)], "open, rows")
  } },
  { id: "SPC-49", state: "off", vars: ["PROTOCOL=nordwhisper"], settings: { favorites: ["g:Double_VPN:NL"], recent: [] }, title: "A favorite in Double VPN with NordWhisper: it stays on Favorites, and a press gets NordVPN's refusal", run: function(t) {
    t.eq(C.rowTitles(t), ["Fastest server", "Any country › Netherlands"], "Favorites")
    t.clearCalls(); C.clickRow(t, "Any country › Netherlands")
    t.check(C.called(t, "nordvpn connect --group Double_VPN nl"), "calls " + t.calls())
    C.error(t, "The specified server is not available at the moment or does not support your connection settings.")
  } },
  { id: "SPC-50", state: "off", title: "What is open on Specialty is closed on the other tabs, and closed again back there", run: function(t) {
    open(t); C.toggleRow(t, "Double VPN"); t.wait(150)
    C.setView(t, "favorites")
    t.check(C.rowIndex(t, "Double VPN") !== -1 && C.rowIndex(t, "Taiwan") === -1, "Favorites " + C.rowTitles(t))
    // It opens there too, by its own chevron.
    C.toggleRow(t, "Double VPN"); t.wait(150)
    t.check(C.rowIndex(t, "Taiwan") > C.rowIndex(t, "Double VPN"), "not open: " + C.rowTitles(t))
    open(t)
    t.eq(C.rowTitles(t), C.groupTitles(t), "Specialty")
  } },
  { id: "SPC-51", state: "off", language: "ar", settings: { favorites: ["g:Double_VPN:NL", "g:Onion_Over_VPN:NL"], recent: [] }, title: "Arabic: a favorite in a group reads from the right, also the number under it; ← opens a group, → closes it, and the hints say so", run: function(t) {
    t.check(t.shows("\u200fأي دولة \u200f› هولندا") && t.shows("\u200fOnion Over VPN \u200f› هولندا"), "Favorites " + C.rowTitles(t))
    t.check(t.shows("\u200fDouble VPN · \u200f"), "the line under it: " + t.texts())
    open(t); C.cursorTo(t, "Double VPN")
    var hints = [C.hint(t).split(" · ")[0]]
    t.key(Qt.Key_Left); var a = t.panel.openPath
    hints.push(C.hint(t).split(" · ")[0])
    t.eq(hints, ["\u200f← فتح", "\u200f→ إغلاق"], "hints")
    t.key(Qt.Key_Down); t.key(Qt.Key_Right)
    t.eq([a, t.panel.openPath, C.cursorKey(t)], ["g:Double_VPN", "", "g:Double_VPN"], "open, closed, cursor")
  } },
  // The way in of Double VPN. The API is asked which server of the pair is good
  // now, and the sandbox answers with those of servers.json; `answer` makes
  // another answer of it with jq, and `delay` holds it back for some seconds.
  { id: "SPC-52", state: "off", title: "Double VPN open: its line says how to read the rows, each exit country how it is reached, by its one entry or by any of several; closed, what the group does", run: function(t) {
    open(t)
    var line = function() { return C.groupItem(t, "Double VPN").subtitle }
    var before = line()
    t.click(C.chevronAt(t, "g:Double_VPN")); t.wait(200)
    t.eq([before, line()], ["Through two servers in two countries", "Entry country › exit country"], "the group's line, closed and open")
    t.eq(["Canada", "Denmark", "Netherlands", "Sweden"].map(function(n) { return C.subtitle(t, t.panel.rows[C.rowIndex(t, n)]) }),
      ["United States › Canada", "Sweden › Denmark", "Any of 3 countries › Netherlands", "Any of 4 countries › Sweden"], "lines")
    t.eq(["Denmark", "Netherlands", "Canada"].map(function(n) { return C.chevronAt(t, C.rowPaths(t)[C.rowIndex(t, n)]).tooltipText }), ["", "Show entry countries", "Show cities"], "chevrons")
    t.click(C.chevronAt(t, NL)); t.wait(200)
    t.eq(C.rowTitles(t).slice(C.rowIndex(t, "Netherlands"), C.rowIndex(t, "Netherlands") + 5), ["Netherlands", "Sweden › Netherlands", "Switzerland › Netherlands", "United Kingdom › Netherlands", "Sweden"], "with Netherlands open")
    var row = t.panel.locationList.itemAtIndex(C.rowIndex(t, "Sweden › Netherlands"))
    t.eq([row.leadText, row.subtitle], ["🇳🇱", "2 servers"], "flag, line")
    t.eq([C.chevronAt(t, NL).tooltipText, C.switches(t), asked(t)], ["Hide entry countries", [], 0], "chevron, commands, questions to the API")
  } },
  { id: "SPC-53", state: "off", vars: ["CONNECT_SECONDS=1.5"], settings: { favorites: [], recent: [] }, title: "Click Sweden › Netherlands: one connect, to a server that goes in there and comes out here; the head, the marked rows, the recent place and the tooltip name both", run: function(t) {
    openPairs(t); delay(t, 0.8)
    t.clearCalls(); C.clickRow(t, "Sweden › Netherlands")
    t.eq([C.hero(t), t.vpn.connecting, C.currentKeys(t)], ["\u{F0D3C} Connecting to Sweden › Netherlands…", true, OVER_PAIR], "head, connecting and marked at once")
    t.check(!!t.button("Cancel"), "no Cancel")
    t.check(C.called(t, "nordvpn connect"), "no connect")
    t.eq(C.hero(t), "\u{F0D3C} Connecting to Sweden › Netherlands…", "head while NordVPN connects")
    t.check(C.state(t, "connected"), "state " + t.vpn.connectionState)
    t.eq([C.switches(t), asked(t)], [["nordvpn connect --group Double_VPN se-nl15"], 1], "commands, questions to the API")
    var question = t.calls().filter(function(c) { return c.indexOf("recommendations") !== -1 })[0] || ""
    t.eq(question.split("&fields")[0], "curl -sfg --proto =https --max-time 3 --max-filesize 500000 https://api.nordvpn.com/v1/servers/recommendations?limit=0&filters[servers_groups]=1&filters[country_id]=153&filters[servers_technologies]=35", "question")
    t.eq([C.hero(t), C.currentKeys(t), t.panel.tooltip], ["🇸🇪 Sweden › 🇳🇱 Amsterdam · " + C.LTR("#15"), OVER_PAIR, "NordVPN: Double VPN · Sweden › Amsterdam, Netherlands\nse-nl15.nordvpn.com\nPost-quantum encryption"], "head, marked, tooltip")
    C.setView(t, "favorites")
    var row = t.panel.locationList.itemAtIndex(2)
    t.eq([C.rowTitles(t), row.leadText, row.subtitle, C.currentKeys(t), t.settings.lastTarget], [["Fastest server", "# recent", "Sweden › Netherlands"], "\u{F0D3C}", "Double VPN · 2 servers", ["p:SE:NL"], "p:SE:NL"], "Favorites, its icon and line, marked, last")
    C.setView(t, "locations")
    t.eq(C.currentKeys(t), [], "marked on Locations")
  } },
  { id: "SPC-54", state: "off", settings: { favorites: [], recent: [] }, title: "By keyboard: → opens Double VPN and the Netherlands, Ctrl+S stars Sweden › Netherlands and Enter connects through it; ← goes back; a press on the Netherlands leaves the entry to NordVPN", run: function(t) {
    open(t); C.cursorTo(t, "Double VPN"); t.key(Qt.Key_Right); t.wait(150)
    C.cursorTo(t, "Netherlands"); t.key(Qt.Key_Right); t.wait(150)
    t.key(Qt.Key_Down); t.key(Qt.Key_S, Qt.ControlModifier); t.wait(150)
    t.eq([C.cursorKey(t), t.settings.favorites], ["p:SE:NL", ["p:SE:NL"]], "cursor, favorites")
    t.clearCalls(); t.key(Qt.Key_Return)
    t.check(C.called(t, "nordvpn connect --group Double_VPN se-nl15") && C.state(t, "connected"), "calls " + t.calls())
    t.key(Qt.Key_Left); t.wait(150)
    t.eq([C.cursorKey(t), t.panel.openPath], ["g:Double_VPN:NL", "g:Double_VPN"], "cursor and open after ←")
    C.connectsAgain(t, "nordvpn connect --group Double_VPN nl", function() { t.key(Qt.Key_Return) })
    t.eq([asked(t), C.currentKeys(t)], [0, ["g:Double_VPN", "g:Double_VPN:NL"]], "questions to the API, marked")
    C.setView(t, "favorites"); t.clearCalls(); C.clickRow(t, "Sweden › Netherlands")
    t.check(C.called(t, "nordvpn connect --group Double_VPN se-nl15"), "the favorite: " + t.calls())
  } },
  { id: "SPC-55", state: "off", title: "Two presses on a pair, and one on another place while the API is asked: one connect", run: function(t) {
    openPairs(t); delay(t, 1)
    t.clearCalls(); C.clickRow(t, "Sweden › Netherlands"); C.clickRow(t, "Sweden › Netherlands")
    C.clickRow(t, "United Kingdom › Netherlands")
    t.eq(C.ipc(t, "connect").connect("c:PL"), "Connecting to NordVPN is already in progress.", "answer to the IPC call")
    C.setView(t, "settings"); t.eq(t.panel.settingOff("protocol"), true, "the protocol is off")
    t.check(C.called(t, "nordvpn connect") && C.state(t, "connected"), "state " + t.vpn.connectionState); t.wait(400)
    t.eq([C.switches(t), asked(t)], [["nordvpn connect --group Double_VPN se-nl15"], 1], "commands, questions to the API")
  } },
  { id: "SPC-56", state: "connected", title: "Cancel while the API is asked: nothing runs, and the VPN stays on the server it had; the next press connects", run: function(t) {
    openPairs(t); delay(t, 2)
    var server = t.vpn.status.server
    t.clearCalls(); C.clickRow(t, "Sweden › Netherlands"); t.wait(300)
    t.click(t.button("Cancel"))
    t.check(t.until(function() { return !t.vpn.busy }, 1000), "still busy")
    t.wait(2200)
    t.eq([C.switches(t), t.vpn.status.server, t.vpn.connectionState, t.vpn.lastError], [[], server, "connected", ""], "commands, server, state, error")
    delay(t, 0)
    C.connectsAgain(t, "nordvpn connect --group Double_VPN se-nl15", function() { C.clickRow(t, "Sweden › Netherlands") })
  } },
  { id: "SPC-57", state: "off", title: "The panel closes while the API is asked: it still connects, once, and the pair is a recent place", run: function(t) {
    openPairs(t); delay(t, 0.8)
    t.clearCalls(); C.clickRow(t, "Sweden › Netherlands"); t.panel.close()
    t.check(C.called(t, "nordvpn connect") && C.state(t, "connected", 8000), "state " + t.vpn.connectionState)
    t.eq([C.switches(t), t.settings.recent[0]], [["nordvpn connect --group Double_VPN se-nl15"], "p:SE:NL"], "commands, recent place")
  } },
  { id: "SPC-58", state: "off", vars: ["PQ=disabled"], title: "The protocol is changed in a terminal while the API is asked, to one without Double VPN: NordVPN refuses the one connect and the panel says why", run: function(t) {
    openPairs(t); delay(t, 1)
    t.clearCalls(); C.clickRow(t, "Sweden › Netherlands"); t.fake("set protocol nordwhisper")
    C.error(t, "The specified server is not available at the moment or does not support your connection settings.")
    t.wait(300)
    t.eq([C.switches(t), t.vpn.connectionState], [["nordvpn connect --group Double_VPN se-nl15"], "disconnected"], "commands, state")
  } },
  { id: "SPC-59", state: "off", title: "The API says nothing, too late, or something else: a server of the pair from the panel's own list", run: function(t) {
    openPairs(t); t.vpn.choiceLimitSec = 1
    ;[["the API fails", function() { t.sh("echo fail >\"$FAKE_NORDVPN_DIR/load\"") }],
      ["it takes too long", function() { t.sh("echo 42 >\"$FAKE_NORDVPN_DIR/load\""); delay(t, 1.5) }],
      ["no list", function() { delay(t, 0); answer(t, '{ message: "gone" }') }], ["an empty list", function() { answer(t, "[]") }],
      ["the filter for the country is ignored", function() { answer(t, 'map(.locations[0].country.code = "PL")') }],
      ["other names", function() { answer(t, 'map(.hostname = "--help.nordvpn.com")') }]].forEach(function(way) {
      way[1](); t.clearCalls(); C.clickRow(t, "Sweden › Netherlands")
      t.check(C.called(t, "nordvpn connect", 4000) && C.state(t, "connected"), way[0] + ": " + t.vpn.connectionState + " " + t.vpn.lastError)
      t.check(C.switches(t).length === 1 && /^nordvpn connect --group Double_VPN se-nl1[58]$/.test(C.switches(t)[0]), way[0] + ": " + C.switches(t))
      t.eq(t.vpn.wayInKey, "p:SE:NL", way[0] + ": way in")
    })
  } },
  { id: "SPC-60", state: "connected", vars: ["PQ=disabled"], settings: { favorites: ["p:SE:NL", "p:PL:NL"], recent: [] }, title: "NordVPN has no server of the pair, for this protocol or at all: the panel says so, nothing runs, and a VPN that is up or paused stays so", run: function(t) {
    var none = "Double VPN has no server for these two countries with your protocol right now"
    function refused(title, state, label) {
      t.clearCalls(); C.clickRow(t, title); C.error(t, none)
      t.eq([C.switches(t), t.vpn.connectionState, t.vpn.pendingKey], [[], state, ""], label)
    }
    t.eq([C.rowTitles(t), t.panel.rows.map(function(r) { return C.subtitle(t, r) }).slice(1)], [["Fastest server", "Sweden › Netherlands", "Poland › Netherlands"], ["Double VPN · 2 servers", "Double VPN"]], "rows, lines")
    refused("Poland › Netherlands", "connected", "a pair that is not there")
    answer(t, 'map(select(.hostname | startswith("se-") | not))')
    refused("Sweden › Netherlands", "connected", "no server of the pair in the answer")
    t.vpn.pause("5m"); t.check(C.state(t, "paused"), "not paused")
    refused("Sweden › Netherlands", "paused", "in a pause")
    answer(t, "."); C.whisperGroups(t)
    refused("Sweden › Netherlands", "paused", "with NordWhisper")
  } },
  { id: "SPC-61", state: "off", settings: { favorites: [], recent: [] }, title: "Reconnect, and Resume now after a pause, keep the pair and ask for a good server of it each time", run: function(t) {
    var line = "nordvpn connect --group Double_VPN uk-nl12"
    openPairs(t); answer(t, "reverse")
    C.clickRow(t, "United Kingdom › Netherlands"); t.check(C.state(t, "connected"), "state " + t.vpn.connectionState)
    C.connectsAgain(t, line, function() { t.click(t.button("Reconnect")) })
    t.eq(asked(t), 1, "questions to the API")
    t.vpn.pause("5m"); t.check(C.state(t, "paused"), "not paused")
    C.connectsAgain(t, line, function() { t.click(t.button("Resume now")) })
    t.eq([asked(t), t.settings.recent, t.vpn.status.group], [1, ["p:GB:NL"], "Double VPN"], "questions to the API, recent, group")
  } },
  { id: "SPC-62", state: "connected", title: "Disconnect while the API is asked: the VPN goes off and stays off; a logout waits for the connect and ends it", run: function(t) {
    openPairs(t); delay(t, 1)
    t.clearCalls(); C.clickRow(t, "Sweden › Netherlands"); t.wait(200)
    t.eq(C.ipc(t, "toggleVpn").toggleVpn(), "ok", "answer")
    t.check(C.state(t, "disconnected"), "state " + t.vpn.connectionState); t.wait(1200)
    t.eq([C.switches(t), t.vpn.connectionState, t.vpn.lastError], [["nordvpn disconnect"], "disconnected", ""], "commands, state, error")
    t.clearCalls(); C.clickRow(t, "Sweden › Netherlands"); t.wait(200); t.vpn.logout()
    t.check(t.until(function() { return t.vpn.loggedIn === false && !t.vpn.busy }, 6000), "still logged in"); t.wait(300)
    t.eq([C.changes(t), t.vpn.connectionState], [["nordvpn connect --group Double_VPN se-nl15", "nordvpn logout"], "disconnected"], "commands, state")
  } },
  { id: "SPC-63", state: "connected", vars: ["SERVER=Sweden - Netherlands #18", "HOST=se-nl18.nordvpn.com", "COUNTRY=Netherlands", "CITY=Amsterdam", "GROUP=Double VPN"], settings: { favorites: ["p:SE:NL", "p:CH:NL", "g:Double_VPN:NL"], recent: [], lastTarget: "p:SE:NL" }, title: "After a restart of the shell the pair is marked and Reconnect keeps it; not after a connect elsewhere through another entry", run: function(t) {
    t.check(C.state(t, "connected"), "not connected")
    t.eq(C.currentKeys(t), ["p:SE:NL", "g:Double_VPN:NL"], "marked")
    C.connectsAgain(t, "nordvpn connect --group Double_VPN se-nl15", function() { t.click(t.button("Reconnect")) })
    t.fake("connect ch-nl17"); t.vpn.refresh()
    t.check(t.until(function() { return t.vpn.status.host === "ch-nl17.nordvpn.com" && !t.vpn.busy }, 4000), "not on ch-nl17"); t.wait(200)
    t.eq(C.currentKeys(t), ["p:CH:NL", "g:Double_VPN:NL"], "marked after the connect elsewhere")
    C.connectsAgain(t, "nordvpn connect --group Double_VPN Netherlands Amsterdam", function() { t.click(t.button("Reconnect")) })
  } },
  { id: "SPC-64", state: "off", vars: ["PQ=disabled"], title: "Connected through a pair, a new protocol: the reconnect asks for a server that has it; with one without Double VPN the question says so, and the yes goes to the exit", run: function(t) {
    C.ipc(t, "connect").connect("p:SE:NL"); t.check(C.state(t, "connected"), "not connected")
    t.clearCalls(); pressProtocol(t, "TCP"); C.answer(t, "Reconnect now")
    t.check(C.called(t, "nordvpn connect") && C.state(t, "connected"), "no reconnect: " + t.calls())
    t.eq([C.changes(t), asked(t), t.calls().some(function(c) { return c.indexOf("filters[servers_technologies]=5&") !== -1 })], [["nordvpn set protocol openvpn_tcp", "nordvpn connect --group Double_VPN se-nl15"], 1, true], "commands, questions to the API, for TCP")
    t.clearCalls(); pressProtocol(t, "Whisper")
    t.check(t.shows("Double VPN is not available with NordWhisper"), "question " + t.texts().slice(0, 8))
    C.answer(t, "Reconnect now")
    t.check(C.called(t, "nordvpn connect") && C.state(t, "connected"), "no reconnect: " + t.calls())
    t.eq(C.changes(t), ["nordvpn set protocol nordwhisper", "nordvpn connect Netherlands Amsterdam"], "commands")
  } },
  { id: "SPC-65", state: "off", vars: ["AUTOCONNECT=enabled"], settings: { favorites: ["g:Double_VPN:US:New York", "g:Double_VPN:NL"], recent: [] }, title: "Favorites in Double VPN say how they are reached; in the places for auto-connect the entries do not open, and no search finds a pair", run: function(t) {
    t.eq(t.panel.rows.slice(1).map(function(r) { return [C.plain(C.title(t, r)), C.subtitle(t, r)] }),
      [["Canada › New York", "Double VPN · United States"], ["Any country › Netherlands", "Double VPN · 5 servers"]], "Favorites")
    C.openPlaces(t); C.toggleRow(t, "Double VPN"); t.wait(150)
    var nl = t.panel.rows[C.rowPaths(t).indexOf(NL)]
    t.eq([C.subtitle(t, nl), nl.expandable], ["Any of 3 countries › Netherlands", false], "Netherlands for auto-connect: its line, does it open")
    t.type("sweden netherlands")
    t.eq(t.panel.rows.length, 0, "found " + C.rowPaths(t))
  } },
  { id: "SPC-66", state: "off", language: "ar", vars: ["AUTOCONNECT=enabled"], title: "Arabic: a pair reads from the right, the entry first, in its row, in the head, in both tooltips and over the places for auto-connect", run: function(t) {
    openPairs(t)
    t.check(t.shows("\u200fالسويد \u200f› هولندا"), "rows " + C.rowTitles(t))
    C.clickRow(t, "\u200fالسويد \u200f› هولندا"); t.check(C.state(t, "connected"), "state " + t.vpn.connectionState)
    t.eq([C.hero(t), t.panel.tooltip.replace(/\u200f/g, "").split("\n")[0]], ["\u200f🇸🇪 السويد \u200f› 🇳🇱 Amsterdam · " + C.LTR("#15"), "NordVPN: Double VPN · السويد › Amsterdam، هولندا"], "head, tooltip")
    // The line under it on Favorites starts with "Double VPN", and still reads from the right.
    C.setView(t, "favorites")
    var line = t.find(function(i) { return i.objectName === "rowDescription" && i.visible && i.text.indexOf("Double VPN · ") !== -1 })
    t.check(line && line.text.charAt(0) === "\u200f", "line " + (line ? JSON.stringify(line.text) : "none"))
    // So do the tooltip of the head, and the place that was just set.
    var head = t.find(function(i) { return i.tip !== undefined })
    t.move(head, head.width - 30, 8); t.wait(50); t.move(head, head.width - 34, 8)
    t.check(t.until(function() { return head.tip !== "" }, 2000), "no tooltip")
    t.eq(head.tip.split("\n")[0], "\u200fDouble VPN · \u200fالسويد \u200f› \u200fAmsterdam، هولندا", "tooltip of the head")
    C.openPlaces(t)
    ;["g:Double_VPN:NL", "g:Double_VPN:NL:Amsterdam", "g:Onion_Over_VPN:NL"].forEach(function(key) {
      t.vpn.autoConnectPlace = key; t.wait(50)
      var place = t.find(function(i) { return i.objectName === "autoConnectPlace" })
      t.check(place.texts.length > 1 && place.texts.every(function(s) { return s.charAt(0) === "\u200f" }), key + ": " + JSON.stringify(place.texts))
    })
  } },
  { id: "SPC-67", state: "off", vars: ["PROTOCOL=nordwhisper"], title: "The new list of servers lands while Obfuscated is open and scrolled far down: the list stays, for the keyboard and for a click on the same spot", run: function(t) {
    open(t); t.panel.openPath = "g:Obfuscated"; t.wait(150)
    var list = t.panel.locationList
    function land() { t.vpn.servers = t.vpn.servers.map(function(e, i) { return i % 7 ? e : Object.assign({}, e, { numbers: e.numbers.concat([99999]) }) }); t.wait(200) }
    for (var i = 0; i < 45; i++) t.key(Qt.Key_Down)
    var on = C.cursorKey(t), y = list.contentY
    t.check(y > 1000, "scrolled to " + y)
    land()
    t.eq([C.cursorKey(t), list.contentY], [on, y], "cursor, scroll")
    t.move(list, 100, 150); t.wait(50); t.move(list, 103, 152); t.wait(80)
    on = C.cursorKey(t); land()
    t.eq([C.cursorKey(t), list.contentY], [on, y], "cursor of the mouse, scroll")
    t.clearCalls(); t.clickAt(list, 103, 152)
    t.check(C.called(t, "nordvpn connect --group Obfuscated " + on.slice(-2).toLowerCase()), on + ": calls " + t.calls())
  } },
  { id: "SPC-68", state: "off", vars: ["PROTOCOL=nordwhisper", "AUTOCONNECT=enabled"], settings: { favorites: ["g:Obfuscated", "c:DE", "c:US", "c:GB"], recent: ["c:PL", "c:FR", "c:CA"] }, title: "The chevron of a country closes the long Obfuscated above it, on Favorites and among the places for auto-connect: the country stays under the pointer as far as the shorter list allows, and a second press closes it", run: function(t) {
    var list = t.panel.locationList
    ;["favorites", "auto-connect"].forEach(function(where) {
      if (where === "auto-connect") C.openPlaces(t); else C.setView(t, where)
      t.panel.toggleExpand(t.panel.rows.filter(function(r) { return r.path === "g:Obfuscated" })[0]); t.wait(200)
      var path = where === "auto-connect" ? "c:AU" : "c:US"
      var chevron = C.chevronAt(t, path)
      function at() { var item = list.itemAtIndex(C.rowPaths(t).indexOf(path)); return item ? Math.round(item.mapToItem(list, 0, 0).y) : "out of sight" }
      var y = at(); t.click(chevron); t.wait(200)
      y = Math.min(y, C.rowPaths(t).indexOf(path) * list.slot)
      t.eq([t.panel.openPath, at()], [path, y], where + ": open, place of the row")
      t.until(function() { return !t.panel.gate.swapped }, 1500)
      t.click(C.chevronOf(t, list.itemAtIndex(C.rowPaths(t).indexOf(path)))); t.wait(200)
      t.eq([t.panel.openPath, at()], ["", y], where + ": closed, place of the row")
    })
  } },
  { id: "SPC-75", state: "off", vars: ["PROTOCOL=nordwhisper"], settings: { favorites: ["g:Obfuscated", "c:DE", "c:US"], recent: ["c:PL", "c:FR", "c:CA"] }, title: "New rows from a poll in the moment that a chevron closes the long Obfuscated above it: the country stays under the pointer", run: function(t) {
    var list = t.panel.locationList
    t.panel.toggleExpand(t.panel.rows.filter(function(r) { return r.path === "g:Obfuscated" })[0]); t.wait(200)
    C.chevronAt(t, "c:US")
    var us = t.panel.rows.filter(function(r) { return r.path === "c:US" })[0]
    t.vpn.catalog = t.vpn.catalog.slice()
    t.panel.toggleExpand(us); t.wait(200)
    var item = list.itemAtIndex(C.rowPaths(t).indexOf("c:US"))
    t.eq([t.panel.openPath, item ? Math.round(item.mapToItem(list, 0, 0).y) : "out of sight"], ["c:US", 3 * list.slot], "open, place of the row")
  } },
  { id: "SPC-69", state: "off", vars: ["PROTOCOL=nordwhisper"], title: "The row kept at the top of the list: under a resting pointer it has the cursor when a scroll makes it another row, and the strip under it lets no click through to the list", run: function(t) {
    open(t); t.panel.openPath = "g:Obfuscated/g:Obfuscated:US"; t.wait(150)
    var list = t.panel.locationList, us = C.rowPaths(t).indexOf("g:Obfuscated/g:Obfuscated:US")
    list.contentY = list.originY + (us - 4) * list.slot; t.wait(100)
    t.move(list, 100, 18); t.wait(50); t.move(list, 103, 20); t.wait(100)
    t.eq([C.title(t, C.keptRow(t).row), C.cursorKey(t)], ["Obfuscated", "g:Obfuscated"], "kept row, cursor")
    // In one step, as a fast wheel does: with a pause between the two rows Qt sends a hover.
    list.contentY = list.originY + (us + 2) * list.slot; t.wait(100)
    t.eq([C.title(t, C.keptRow(t).row), C.cursorKey(t), C.keptRow(t).hasCursor], ["Obfuscated › United States", "g:Obfuscated:US", true], "kept row, cursor, lit after the scroll")
    t.move(list, 103, list.slot - 2); t.wait(80)
    t.clearCalls(); t.clickAt(list, 103, list.slot - 2)
    t.check(C.notCalled(t, "nordvpn connect"), "calls " + t.calls())
  } },
  { id: "SPC-70", state: "connected", vars: ["SERVER=Hong Kong - Taiwan#3", "HOST=hk-tw3.nordvpn.com", "COUNTRY=Taiwan", "CITY=Taipei", "GROUP=Double VPN"], settings: { favorites: ["p:HK:TW", "c:TW"], recent: [], lastTarget: "p:HK:TW" }, title: "Hong Kong - Taiwan#3, whose name has no space before the number: both flags in the head, the pair marked and not the country, and Reconnect keeps the pair", run: function(t) {
    C.setView(t, "favorites")
    t.eq([C.hero(t), C.currentKeys(t), t.panel.resumeTarget.kind], ["🇭🇰 Hong Kong › 🇹🇼 Taipei · " + C.LTR("#3"), ["p:HK:TW"], "pair"], "head, marked, where Reconnect goes")
    C.connectsAgain(t, "nordvpn connect --group Double_VPN hk-tw3", function() { t.click(t.button("Reconnect")) })
  } },
  { id: "SPC-71", state: "off", vars: ["SETTINGS_FAIL=1"], settings: { favorites: ["p:SE:NL"], recent: [] }, title: "NordVPN's settings cannot be read, so nobody knows the protocol: a press on a pair connects to one of its servers, and without the list the panel says that there is none", run: function(t) {
    C.setView(t, "favorites"); t.clearCalls(); C.clickRow(t, "Sweden › Netherlands")
    t.check(t.until(function() { return /^nordvpn connect --group Double_VPN se-nl\d+$/.test(C.switches(t)[0]) }, 3000), "calls " + t.calls())
    t.check(C.state(t, "connected") && t.vpn.status.server.indexOf("Sweden - Netherlands") === 0, "server " + t.vpn.status.server)
    t.vpn.servers = []; t.clearCalls(); C.clickRow(t, "Sweden › Netherlands")
    C.error(t, "Double VPN has no server for these two countries with your protocol right now")
    t.eq(C.switches(t), [], "commands")
  } },
  { id: "SPC-21", state: "double", title: "Double VPN row current", run: function(t) {
    open(t)
    var c = C.groupItem(t, "Double VPN")
    t.check(c && c.isCurrent, "not current")
  } },
  { id: "SPC-22", state: "double", title: "Click the current Double VPN row connects to Double VPN again", run: function(t) {
    open(t)
    C.connectsAgain(t, "nordvpn connect Double_VPN", function() { t.click(C.groupItem(t, "Double VPN")) })
  } },
  { id: "SPC-23", state: "double", title: "Double VPN: map on the exit, the IP, the load of the double server", run: function(t) {
    var map = t.find(function(i) { return i.serverPoint !== undefined })
    t.check(map && map.server && map.server.city === "Amsterdam", "map server " + JSON.stringify(map ? map.server : null))
    t.check(t.shows("Your IP 109.70.150.97"), "caption")
    t.check(C.called(t, "curl -sfg --proto =https --max-time 10 --max-filesize 500000 https://api.nordvpn.com/v1/servers?filters[servers.name]=United%20Kingdom%20-%20Netherlands%20%2310&limit=1"), "load request " + t.calls().filter(function(c) { return c.indexOf("curl") === 0 }))
  } },
  { id: "SPC-24", state: "double", title: "Double VPN: neither country row is current", run: function(t) {
    C.setView(t, "locations")
    t.eq([C.isCurrent(t, "Netherlands"), C.isCurrent(t, "United Kingdom")], [false, false], "current")
  } },
  { id: "SPC-25", state: "off", title: "Reconnect through Double VPN", run: function(t) {
    open(t); t.click(C.groupItem(t, "Double VPN")); C.state(t, "connected")
    t.clearCalls(); t.click(t.button("Reconnect"))
    t.check(C.called(t, "nordvpn connect Double_VPN"), "calls " + t.calls())
  } },
  { id: "SPC-32", state: "off", settings: { favorites: ["g:Obfuscated"], recent: [] }, title: "Obfuscated on NordLynx: the client's error", run: function(t) {
    C.clickRow(t, "Obfuscated")
    t.until(function() { return t.vpn.lastError !== "" }, 3000)
    t.check(t.shows("The specified server is not available at the moment or does not support your connection settings."), "error " + t.vpn.lastError)
  } },
  { id: "SPC-35", state: "off", title: "Connected through a group: its country's row is not current", run: function(t) {
    open(t); t.click(C.groupItem(t, "Onion Over VPN")); C.state(t, "connected")
    C.setView(t, "locations")
    t.eq(C.isCurrent(t, "Switzerland"), false, "Switzerland current")
  } },
  { id: "SPC-06", state: "off", vars: ["PQ=disabled"], title: "NordWhisper in Settings: the rows follow at once", run: function(t) {
    pickProtocol(t, "Whisper", "nordwhisper")
    open(t)
    t.check(t.until(function() { return C.groupTitles(t).join() === "Obfuscated,Standard VPN Servers,Dedicated Server" }, 3000), "rows " + C.groupTitles(t))
  } },
  { id: "SPC-07", state: "off", vars: ["PQ=disabled"], title: "UDP, TCP, then NordLynx: the groups are read again each time", run: function(t) {
    ;[["UDP", "openvpn_udp"], ["TCP", "openvpn_tcp"], ["NordLynx", "nordlynx"]].forEach(function(p) {
      t.clearCalls()
      pickProtocol(t, p[0], p[1])
      t.check(C.called(t, "nordvpn groups"), "groups not read after " + p[0])
    })
    t.setVar("GROUP_LIST=Double_VPN Standard_VPN_Servers")
    pickProtocol(t, "TCP", "openvpn_tcp")
    open(t)
    t.check(t.until(function() { return C.groupTitles(t).join() === "Double VPN,Standard VPN Servers" }, 3000), "rows did not follow " + C.groupTitles(t))
  } },
  { id: "SPC-20", state: "off", vars: ["CONNECT_SECONDS=1.5"], title: "Click Double VPN: connecting to it, then both flags and the exit place", run: function(t) {
    open(t); t.clearCalls(); t.click(C.groupItem(t, "Double VPN"))
    t.check(C.called(t, "nordvpn connect Double_VPN"), "calls " + t.calls())
    t.check(t.until(function() { return C.hero(t).indexOf("Connecting to Double VPN…") !== -1 }, 2000), "head while connecting " + C.hero(t))
    C.state(t, "connected")
    t.check(C.hero(t).indexOf("🇬🇧 United Kingdom › 🇳🇱 Amsterdam · " + C.LTR("#10")) !== -1, "head " + C.hero(t))
  } },
  { id: "SPC-26", state: "off", vars: ["PROTOCOL=nordwhisper"], settings: { favorites: ["g:Double_VPN"], recent: [] }, title: "Double VPN favorite on NordWhisper: the client's error over the map", run: function(t) {
    C.clickRow(t, "Double VPN")
    t.until(function() { return t.vpn.lastError !== "" }, 3000)
    t.check(C.state(t, "disconnected"), "state " + t.vpn.connectionState)
    C.warned(t, "The specified server is not available at the moment or does not support your connection settings.")
  } },
  { id: "SPC-27", state: "off", title: "A Double VPN server connected from a terminal by its name, so with no Group line: both flags, the group's row current, the plain country's not", run: function(t) {
    open(t)
    t.fake("connect uk")
    t.setVar("SERVER=United Kingdom - Netherlands #10", "HOST=uk-nl10.nordvpn.com", "COUNTRY=Netherlands", "CITY=Amsterdam", "GROUP=")
    t.check(t.until(function() { return C.hero(t).indexOf("🇬🇧 United Kingdom › 🇳🇱") !== -1 }, 3000), "head " + C.hero(t))
    t.eq(C.groupItem(t, "Double VPN").isCurrent, true, "the group's row current")
    C.setView(t, "locations")
    t.eq(C.isCurrent(t, "Netherlands"), false, "the plain country current")
  } },
  { id: "SPC-30", state: "off", title: "Onion Over VPN: connects, its place, current; a second click connects again", run: function(t) {
    open(t); t.clearCalls(); t.click(C.groupItem(t, "Onion Over VPN"))
    t.check(C.called(t, "nordvpn connect Onion_Over_VPN"), "calls " + t.calls())
    C.state(t, "connected")
    t.check(C.hero(t).indexOf("🇨🇭 Zurich · ") !== -1, "head " + C.hero(t))
    t.check(t.until(function() { return C.groupItem(t, "Onion Over VPN").isCurrent }, 2000), "not current")
    C.connectsAgain(t, "nordvpn connect Onion_Over_VPN", function() { t.click(C.groupItem(t, "Onion Over VPN")) })
  } },
  { id: "SPC-31", state: "off", vars: ["PROTOCOL=nordwhisper"], title: "Obfuscated on NordWhisper: connects, the row current", run: function(t) {
    open(t); t.clearCalls(); t.click(C.groupItem(t, "Obfuscated"))
    t.check(C.called(t, "nordvpn connect Obfuscated"), "calls " + t.calls())
    C.state(t, "connected")
    t.check(t.until(function() { return C.groupItem(t, "Obfuscated").isCurrent }, 2000), "not current")
  } },
  { id: "SPC-33", state: "off", title: "Dedicated IP with no add-on: the client's text over the map with a link to Nord Account's page, back to off, nothing pulsing", run: function(t) {
    open(t); t.click(C.groupItem(t, "Dedicated IP"))
    C.error(t, "You don’t have a dedicated IP subscription. To get a personal IP address, continue in the browser.")
    t.check(C.state(t, "disconnected"), "state " + t.vpn.connectionState)
    t.eq(t.findAll(function(i) { return i.pulsing === true && i.visible }).length, 0, "pulsing")
    t.eq(C.errorPage(t), "Get dedicated IP", "link")
    C.openErrorPage(t, "https://my.nordaccount.com/plans/dedicated-ip/")
    passKept(t)
  } },
  { id: "SPC-37", state: "off", vars: ["PQ=disabled"], title: "Dedicated Server with no subscription: the client's text over the map, without its link", run: function(t) {
    open(t); t.click(C.groupItem(t, "Dedicated Server"))
    C.error(t, "Get a server that's exclusively yours. To get a personal dedicated server, continue in the browser.")
    passKept(t)
  } },
  { id: "SPC-34", state: "off", title: "Standard VPN Servers: connects, the row current with no Group line", run: function(t) {
    open(t); t.clearCalls(); t.click(C.groupItem(t, "Standard VPN Servers"))
    t.check(C.called(t, "nordvpn connect Standard_VPN_Servers"), "calls " + t.calls())
    C.state(t, "connected")
    t.eq(t.vpn.status.group, "", "group line")
    t.check(t.until(function() { return C.groupItem(t, "Standard VPN Servers").isCurrent }, 2000), "not current")
  } },
  { id: "SPC-36", state: "off", vars: ["PQ=enabled"], title: "Post-quantum on, Dedicated Server: the client's refusal", run: function(t) {
    open(t); t.clearCalls(); t.click(C.groupItem(t, "Dedicated Server"))
    t.check(C.called(t, "nordvpn connect Dedicated_Server"), "calls " + t.calls())
    t.until(function() { return t.vpn.lastError !== "" }, 3000)
    t.check(t.shows("Post-quantum encryption is not compatible with Dedicated Server."), "error " + t.vpn.lastError)
  } },

  // In the real bar, by hand (`bar`: the steps; tests/README.md)
  { id: "SPC-72", p: 1, bar: "NordLynx, connected to any place. On Specialty open Double VPN and Netherlands, press `Sweden › Netherlands`; then `Reconnect`; then `Pause` for 5m and `Resume now`; then `Pause` for 5m once more, close the panel and wait until the time is up. Look at `nordvpn status` after each",
    expected: "Each time `nordvpn status` says a server `Sweden - Netherlands #…` and `Group: Double VPN`; the head has the two flags, Sweden first, and the recent place is `Sweden › Netherlands`. After the pause it is connected again by itself, to the server it had, and the panel shows no error",
    why: "NordVPN's real API chooses the server, and the real daemon ends the pause" },
  { id: "SPC-73", p: 1, bar: "In a terminal `nordvpn connect se-nl18` with the panel open on Specialty and Double VPN, Netherlands open in it, then `nordvpn connect --group Double_VPN nl` with the panel closed, and open it again",
    expected: "Both times the shield and the head follow within 2 s of the command's end: `Amsterdam · #18` with the flags of Sweden and the Netherlands, then the server that NordVPN picked with its own two flags. Double VPN, Netherlands and the pair in use are marked. The recent places stay as they were",
    why: "what the real `nordvpn status` says after a connect by a server's name and one through a group" },
  { id: "SPC-74", p: 2, bar: "The VPN off, `nordvpn set post-quantum off`, `nordvpn set protocol nordwhisper`. On Specialty open Obfuscated, type `germany`, open it with its arrow and press a city; then `Reconnect`; then press NordLynx on Settings and `Reconnect now`. After it `nordvpn set post-quantum on`",
    expected: "`nordvpn status` says that city and `Group: Obfuscated`, twice. The question says that Obfuscated is not available with NordLynx; after the yes the VPN is in the same city with NordLynx and no group",
    why: "NordVPN's real daemon makes the group Obfuscated from its own list of servers" }
]
