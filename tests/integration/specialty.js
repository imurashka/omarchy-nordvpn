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
// The chevron of the row with this path, in sight.
function chevron(t, path) {
  var index = C.rowPaths(t).indexOf(path)
  t.panel.locationList.positionViewAtIndex(index, 4); t.wait(100)
  return C.chevronOf(t, t.panel.locationList.itemAtIndex(index))
}
// Clicks a protocol button in Settings and waits for the client to have it.
function pickProtocol(t, label, value) {
  C.setView(t, "settings"); t.panel.scrollSettingIntoView(t.panel.settingIds.indexOf("protocol")); t.wait(150)
  t.click(t.find(function(i) { return i.text === label && i.visible && i.width > 0 && i.lineCount !== undefined }))
  t.check(t.until(function() { return t.vpn.vpnSettings.protocol === value && !t.vpn.busy }, 3000), "protocol " + t.vpn.vpnSettings.protocol)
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
    t.panel.pointAt("content", { locIndex: 1 }); t.wait(200)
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
      t.panel.pointAt("content", { locIndex: C.rowIndex(t, title) })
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
  // small list of servers (tools/look-panel/servers.json).
  { id: "SPC-40", state: "off", title: "The chevron of Double VPN opens its countries with their numbers of servers in the group, and closes them; nothing connects", run: function(t) {
    open(t); t.clearCalls()
    t.eq(t.panel.rows.filter(function(r) { return r.expandable }).map(function(r) { return r.title }), ["Double VPN", "Onion Over VPN"], "groups that open")
    t.click(chevron(t, "g:Double_VPN")); t.wait(200)
    t.eq(C.rowTitles(t).slice(1, 13), ["Double VPN", "Canada", "Denmark", "France", "Hong Kong", "Netherlands", "Sweden", "Switzerland", "Taiwan", "United Kingdom", "United States", "Onion Over VPN"], "rows")
    t.eq(["Canada", "Netherlands"].map(function(n) { return C.subtitle(t, t.panel.rows[C.rowIndex(t, n)]) }), ["2 servers · 2 cities", "5 servers"], "lines")
    t.click(chevron(t, "g:Double_VPN/g:Double_VPN:CA")); t.wait(200)
    t.eq(C.rowTitles(t).slice(1, 6), ["Double VPN", "Canada", "Montreal", "Toronto", "Denmark"], "with Canada open")
    t.click(chevron(t, "g:Double_VPN")); t.wait(200)
    t.eq(C.rowTitles(t), C.groupTitles(t), "closed")
    t.eq(C.switches(t), [], "commands")
  } },
  { id: "SPC-41", state: "off", vars: ["CONNECT_SECONDS=1.5"], settings: { favorites: [], recent: [] }, title: "Click Netherlands under Double VPN: it connects through the group there, and the head, the marked rows and the recent place say so", run: function(t) {
    open(t); C.toggleRow(t, "Double VPN"); t.wait(150)
    t.clearCalls(); C.clickRow(t, "Netherlands")
    t.check(C.called(t, "nordvpn connect --group Double_VPN nl"), "calls " + t.calls())
    t.check(t.until(function() { return C.hero(t).indexOf("Connecting to Double VPN › Netherlands…") !== -1 }, 2000), "head while connecting " + C.hero(t))
    var going = C.currentKeys(t)
    t.check(C.state(t, "connected"), "state " + t.vpn.connectionState)
    t.check(/^\S+ › 🇳🇱 Amsterdam · /.test(C.hero(t)), "head " + C.hero(t))
    t.eq([going, C.currentKeys(t)], [["g:Double_VPN", "g:Double_VPN:NL"], ["g:Double_VPN", "g:Double_VPN:NL"]], "marked while connecting, and then")
    C.setView(t, "locations")
    t.eq(C.currentKeys(t), [], "marked on Locations")
    C.setView(t, "favorites")
    t.eq([C.rowTitles(t), C.currentKeys(t), t.settings.lastTarget], [["Fastest server", "# recent", "Double VPN › Netherlands"], ["g:Double_VPN:NL"], "g:Double_VPN:NL"], "Favorites, marked, last")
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
    t.until(function() { return !t.panel.listSwapped }, 1500)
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
    t.eq(C.rowTitles(t), ["Fastest server", "Netherlands", "Double VPN › Netherlands"], "Favorites")
    var rows = [1, 2].map(function(i) { return t.panel.locationList.itemAtIndex(i) })
    t.eq(rows.map(function(r) { return [r.leadText, r.subtitle] }), [["🇳🇱", "189 servers"], ["\u{F0D3C}", "5 servers"]], "glyph, line")
    t.clearCalls(); C.clickRow(t, "Double VPN › Netherlands")
    t.check(C.called(t, "nordvpn connect --group Double_VPN nl") && C.state(t, "connected"), "calls " + t.calls())
    t.eq(C.currentKeys(t), ["g:Double_VPN:NL"], "marked")
    C.cursorTo(t, "Double VPN › Netherlands"); t.key(Qt.Key_Delete)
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
    t.eq(C.rowTitles(t), ["Fastest server", "Double VPN › Netherlands"], "Favorites")
    t.clearCalls(); C.clickRow(t, "Double VPN › Netherlands")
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
  { id: "SPC-51", state: "off", language: "ar", settings: { favorites: ["g:Double_VPN:NL"], recent: [] }, title: "Arabic: a favorite in a group reads from the right; ← opens a group, → closes it", run: function(t) {
    t.check(t.shows("\u200fDouble VPN › هولندا"), "Favorites " + C.rowTitles(t))
    open(t); C.cursorTo(t, "Double VPN")
    t.key(Qt.Key_Left); var a = t.panel.openPath
    t.key(Qt.Key_Down); t.key(Qt.Key_Right)
    t.eq([a, t.panel.openPath, C.cursorKey(t)], ["g:Double_VPN", "", "g:Double_VPN"], "open, closed, cursor")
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
    t.check(C.hero(t).indexOf("🇬🇧 › 🇳🇱 Amsterdam · " + C.LTR("#10")) !== -1, "head " + C.hero(t))
  } },
  { id: "SPC-26", state: "off", vars: ["PROTOCOL=nordwhisper"], settings: { favorites: ["g:Double_VPN"], recent: [] }, title: "Double VPN favorite on NordWhisper: the client's error in the head", run: function(t) {
    C.clickRow(t, "Double VPN")
    t.until(function() { return t.vpn.lastError !== "" }, 3000)
    t.check(C.state(t, "disconnected") && C.hero(t) === "The specified server is not available at the moment or does not support your connection settings.", "head " + C.hero(t))
  } },
  { id: "SPC-27", state: "off", title: "A Double VPN server connected from a terminal by its name, so with no Group line: both flags, the group's row current, the plain country's not", run: function(t) {
    open(t)
    t.fake("connect uk")
    t.setVar("SERVER=United Kingdom - Netherlands #10", "HOST=uk-nl10.nordvpn.com", "COUNTRY=Netherlands", "CITY=Amsterdam", "GROUP=")
    t.check(t.until(function() { return C.hero(t).indexOf("🇬🇧 › 🇳🇱") !== -1 }, 3000), "head " + C.hero(t))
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
  { id: "SPC-33", state: "off", title: "Dedicated IP with no add-on: the client's text in the head with a link to Nord Account's page, back to off, nothing pulsing", run: function(t) {
    open(t); t.click(C.groupItem(t, "Dedicated IP"))
    C.error(t, "You don’t have a dedicated IP subscription. To get a personal IP address, continue in the browser.")
    t.check(C.state(t, "disconnected"), "state " + t.vpn.connectionState)
    t.eq(t.findAll(function(i) { return i.pulsing === true && i.visible }).length, 0, "pulsing")
    t.eq(C.errorPage(t), "Get dedicated IP", "link")
    C.openErrorPage(t, "https://my.nordaccount.com/plans/dedicated-ip/")
    passKept(t)
  } },
  { id: "SPC-37", state: "off", vars: ["PQ=disabled"], title: "Dedicated Server with no subscription: the client's text in the head, without its link", run: function(t) {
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
  } }
]
