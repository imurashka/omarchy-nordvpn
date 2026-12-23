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
    var list = t.panel.specialtyFlick
    var rows = []
    for (var index = 0; index < list.count; index++) rows.push(list.itemAtIndex(index).row.title)
    t.eq(rows, ["Dedicated IP", "Double VPN", "Onion Over VPN", "Standard VPN Servers", "Dedicated Server"], "rows")
    t.eq(list.itemAtIndex(0).mapToItem(null, 0, 0).y, firstY, "first row position")
  } },
  { id: "SPC-02", state: "off", title: "Each row's glyph and line, on NordLynx and NordWhisper", run: function(t) {
    open(t)
    var want = { Dedicated_IP: "An IP address only you use", Double_VPN: "Through two servers in two countries",
      Onion_Over_VPN: "VPN, then Tor, for .onion sites", Standard_VPN_Servers: "Ordinary servers, the fastest for every day",
      Obfuscated: "Hide the VPN itself, on networks that block VPNs" }
    var bad = []
    function look() {
      t.vpn.groups.forEach(function(g) {
        if (!want[g]) return
        var c = C.groupItem(t, t.panel.groupRows[t.vpn.groups.indexOf(g)].title)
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
    t.panel.pointAt("content", { groupIndex: 1 }); t.wait(200)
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
      t.panel.pointAt("content", { groupIndex: C.groupTitles(t).indexOf(title) })
      t.eq(shown(t), title, "cursor")
    }
    function shown(t) { return t.panel.cursorActive ? C.groupTitles(t)[t.panel.groupIndex] : "none" }
    onGroup("Standard VPN Servers")
    C.whisperGroups(t)
    t.eq(shown(t), "Standard VPN Servers", "the group that stays")
    t.fake("set protocol nordlynx"); t.vpn.refresh()
    t.check(t.until(function() { return t.panel.groupRows.length === 5 }, 4000), "the groups are not back"); t.wait(100)
    onGroup("Double VPN")
    C.whisperGroups(t)
    t.eq(shown(t), "none", "the group that is gone")
    t.clearCalls(); t.key(Qt.Key_Return); t.wait(300)
    t.eq(C.changes(t), [], "commands")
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
  { id: "SPC-27", state: "off", title: "A Double VPN server connected from a terminal: both flags, the row not current", run: function(t) {
    open(t)
    t.fake("connect uk")
    t.setVar("SERVER=United Kingdom - Netherlands #10", "HOST=uk-nl10.nordvpn.com", "COUNTRY=Netherlands", "CITY=Amsterdam", "GROUP=")
    t.check(t.until(function() { return C.hero(t).indexOf("🇬🇧 › 🇳🇱") !== -1 }, 3000), "head " + C.hero(t))
    t.eq(C.groupItem(t, "Double VPN").isCurrent, false, "row current")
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
