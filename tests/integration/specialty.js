.pragma library
.import "common.js" as C

// The Specialty tab: a card for each group `nordvpn groups` prints, and a
// card connects with `nordvpn connect <group>`. What 6.1.1 does (research
// https://github.com/imurashka/omarchy-nordvpn/issues/55; the lists come from
// Nord's live server list and can change without a new client):
//   NordLynx, OpenVPN UDP, TCP  Dedicated_IP Double_VPN Onion_Over_VPN Standard_VPN_Servers Dedicated_Server
//   NordWhisper                 Obfuscated Standard_VPN_Servers Dedicated_Server
// P2P is no group any more (`connect p2p` fails), the OpenVPN Obfuscated_Servers
// are gone. `nordvpn status` prints a `Group` line only while connected, only
// when the connect named the group, and only for Double VPN, Onion Over VPN,
// Dedicated IP and Obfuscated. Double VPN: two servers, sites see the second.
// Onion over VPN: on into Tor. Obfuscated: hides the VPN. Dedicated IP: an
// address of this account, a paid add-on. Dedicated server: a server of this
// account, NordLynx and post-quantum off.

function open(t) { C.setView(t, "specialty") }
function card(t, title) { return t.card(title) }
function groupRow(t, key) { return t.panel.groupRows.filter(function(g) { return g.key === key })[0] }
function cardLine(t, group) { return t.panel.strings.t("group." + group, "") }
// Scrolls a card into view and clicks it; the last cards sit below the fold.
function clickCard(t, title) {
  t.panel.scrollCardIntoView(t.panel.specialtyFlick, C.groupTitles(t).indexOf(title)); t.wait(150)
  t.click(card(t, title))
}
// Clicks a protocol button in Settings and waits for the client to have it.
function pickProtocol(t, label, value) {
  C.setView(t, "settings"); t.panel.scrollCardIntoView(t.panel.settingsFlick, 7); t.wait(150)
  t.click(t.find(function(i) { return i.text === label && i.visible && i.width > 0 && i.lineCount !== undefined }))
  t.check(t.until(function() { return t.vpn.vpnSettings.protocol === value && t.vpn.action === "" }, 3000), "protocol " + t.vpn.vpnSettings.protocol)
}

var cases = [
  { id: "SPC-01", state: "off", title: "The help line, then a card per group in the client's order", run: function(t) {
    open(t)
    t.check(t.shows("Servers for a purpose. Which ones show depends on the protocol."), "help line")
    t.eq(C.groupTitles(t), ["Dedicated IP", "Double VPN", "Onion Over VPN", "Standard VPN Servers", "Dedicated Server"], "cards")
  } },
  { id: "SPC-02", state: "off", title: "Each card's glyph and line, on NordLynx and NordWhisper", run: function(t) {
    open(t)
    var want = { Dedicated_IP: "Your own address, for sites that block shared ones", Double_VPN: "Through two servers in two countries",
      Onion_Over_VPN: "The VPN, then the Tor network, for .onion sites", Standard_VPN_Servers: "Ordinary servers, the fastest for every day",
      Obfuscated: "Hide the VPN itself, on networks that block VPNs" }
    var bad = []
    function look() {
      t.vpn.groups.forEach(function(g) {
        if (!want[g]) return
        var c = card(t, t.panel.groupRows[t.vpn.groups.indexOf(g)].title)
        if (!c || c.description !== want[g] || c.glyph === "") bad.push(g + ": " + (c ? c.description : "no card"))
      })
    }
    look()
    t.setVar("PROTOCOL=nordwhisper"); t.vpn.refreshDetails(); t.until(function() { return t.vpn.groups[0] === "Obfuscated" }, 2000); t.wait(200)
    look()
    t.eq(bad, [], "cards")
  } },
  { id: "SPC-03", state: "off", title: "Dedicated Server has a line", run: function(t) {
    open(t)
    var c = card(t, "Dedicated Server")
    t.check(c && c.description !== "", "no line")
  } },
  { id: "SPC-04", state: "off", vars: ["GROUP_LIST=Double_VPN Foo_Bar"], title: "A group with no text: its name, the generic glyph, no key", run: function(t) {
    open(t)
    var c = card(t, "Foo Bar")
    t.check(c && c.description === "" && c.glyph === "\u{F0582}", "card " + (c ? c.description + " " + c.glyph : "missing"))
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
  { id: "SPC-09", state: "off", settings: { favorites: [], recent: [] }, title: "A card's star: shows under the cursor, stars without connecting", run: function(t) {
    open(t)
    t.panel.pointAt("content", { groupIndex: 1 }); t.wait(200)
    var c = card(t, "Double VPN")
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
  { id: "SPC-21", state: "double", title: "Double VPN card current", run: function(t) {
    open(t)
    var c = card(t, "Double VPN")
    t.check(c && c.current, "not current")
  } },
  { id: "SPC-22", state: "double", title: "Click the current Double VPN card disconnects", run: function(t) {
    open(t); t.clearCalls(); t.click(card(t, "Double VPN"))
    t.check(C.called(t, "nordvpn disconnect"), "calls " + t.calls())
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
    open(t); t.click(card(t, "Double VPN")); C.state(t, "connected")
    t.clearCalls(); t.click(t.button("Reconnect"))
    t.check(C.called(t, "nordvpn connect Double_VPN"), "calls " + t.calls())
  } },
  { id: "SPC-32", state: "off", settings: { favorites: ["g:Obfuscated"], recent: [] }, title: "Obfuscated on NordLynx: the client's error", run: function(t) {
    C.clickRow(t, "Obfuscated")
    t.until(function() { return t.vpn.lastError !== "" }, 3000)
    t.check(t.shows("The specified server is not available at the moment or does not support your connection settings."), "error " + t.vpn.lastError)
  } },
  { id: "SPC-35", state: "off", title: "Connected through a group: its country's row is not current", run: function(t) {
    open(t); t.click(card(t, "Onion Over VPN")); C.state(t, "connected")
    C.setView(t, "locations")
    t.eq(C.isCurrent(t, "Switzerland"), false, "Switzerland current")
  } },
  { id: "SPC-06", state: "off", title: "NordWhisper in Settings: the cards follow at once", run: function(t) {
    pickProtocol(t, "Whisper", "nordwhisper")
    open(t)
    t.check(t.until(function() { return C.groupTitles(t).join() === "Obfuscated,Standard VPN Servers,Dedicated Server" }, 3000), "cards " + C.groupTitles(t))
  } },
  { id: "SPC-07", state: "off", title: "UDP, TCP, then NordLynx: the groups are read again each time", run: function(t) {
    ;[["UDP", "openvpn_udp"], ["TCP", "openvpn_tcp"], ["NordLynx", "nordlynx"]].forEach(function(p) {
      t.clearCalls()
      pickProtocol(t, p[0], p[1])
      t.check(C.called(t, "nordvpn groups"), "groups not read after " + p[0])
    })
    t.setVar("GROUP_LIST=Double_VPN Standard_VPN_Servers")
    pickProtocol(t, "TCP", "openvpn_tcp")
    open(t)
    t.check(t.until(function() { return C.groupTitles(t).join() === "Double VPN,Standard VPN Servers" }, 3000), "cards did not follow " + C.groupTitles(t))
  } },
  { id: "SPC-20", state: "off", vars: ["CONNECT_SECONDS=1.5"], title: "Click Double VPN: connecting to it, then both flags and the exit place", run: function(t) {
    open(t); t.clearCalls(); t.click(card(t, "Double VPN"))
    t.check(C.called(t, "nordvpn connect Double_VPN"), "calls " + t.calls())
    t.check(t.until(function() { return C.hero(t).indexOf("Connecting to Double VPN…") !== -1 }, 2000), "head while connecting " + C.hero(t))
    C.state(t, "connected")
    t.check(C.hero(t).indexOf("🇬🇧 › 🇳🇱 Amsterdam, Netherlands · " + C.LTR("#10")) !== -1, "head " + C.hero(t))
  } },
  { id: "SPC-26", state: "off", vars: ["PROTOCOL=nordwhisper"], settings: { favorites: ["g:Double_VPN"], recent: [] }, title: "Double VPN favorite on NordWhisper: the client's error, Not protected", run: function(t) {
    C.clickRow(t, "Double VPN")
    t.until(function() { return t.vpn.lastError !== "" }, 3000)
    t.check(t.shows("The specified server is not available at the moment or does not support your connection settings."), "error " + t.vpn.lastError)
    t.check(C.state(t, "disconnected") && C.hero(t) === "Not protected", "head " + C.hero(t))
  } },
  { id: "SPC-27", state: "off", title: "A Double VPN server connected from a terminal: both flags, the card not current", run: function(t) {
    open(t)
    t.fake("connect uk")
    t.setVar("SERVER=United Kingdom - Netherlands #10", "HOST=uk-nl10.nordvpn.com", "COUNTRY=Netherlands", "CITY=Amsterdam", "GROUP=")
    t.check(t.until(function() { return C.hero(t).indexOf("🇬🇧 › 🇳🇱") !== -1 }, 3000), "head " + C.hero(t))
    t.eq(card(t, "Double VPN").current, false, "card current")
  } },
  { id: "SPC-30", state: "off", title: "Onion Over VPN: connects, its place, current; a second click disconnects", run: function(t) {
    open(t); t.clearCalls(); t.click(card(t, "Onion Over VPN"))
    t.check(C.called(t, "nordvpn connect Onion_Over_VPN"), "calls " + t.calls())
    C.state(t, "connected")
    t.check(C.hero(t).indexOf("Zurich, Switzerland") !== -1, "head " + C.hero(t))
    t.check(t.until(function() { return card(t, "Onion Over VPN").current }, 2000), "not current")
    t.click(card(t, "Onion Over VPN"))
    t.check(C.state(t, "disconnected"), "not disconnected")
  } },
  { id: "SPC-31", state: "off", vars: ["PROTOCOL=nordwhisper"], title: "Obfuscated on NordWhisper: connects, the card current", run: function(t) {
    open(t); t.clearCalls(); t.click(card(t, "Obfuscated"))
    t.check(C.called(t, "nordvpn connect Obfuscated"), "calls " + t.calls())
    C.state(t, "connected")
    t.check(t.until(function() { return card(t, "Obfuscated").current }, 2000), "not current")
  } },
  { id: "SPC-33", state: "off", title: "Dedicated IP with no add-on: the client's text, back to off, nothing pulsing", run: function(t) {
    open(t); t.click(card(t, "Dedicated IP"))
    t.until(function() { return t.vpn.lastError !== "" }, 3000)
    t.check(t.shows("You don’t have a dedicated IP subscription."), "error " + t.vpn.lastError)
    t.check(C.state(t, "disconnected"), "state " + t.vpn.connectionState)
    t.eq([C.hero(t), t.findAll(function(i) { return i.pulsing === true && i.visible }).length], ["Not protected", 0], "head, pulsing")
  } },
  { id: "SPC-34", state: "off", title: "Standard VPN Servers: connects, the card current with no Group line", run: function(t) {
    open(t); t.clearCalls(); clickCard(t, "Standard VPN Servers")
    t.check(C.called(t, "nordvpn connect Standard_VPN_Servers"), "calls " + t.calls())
    C.state(t, "connected")
    t.eq(t.vpn.status.group, "", "group line")
    t.check(t.until(function() { return card(t, "Standard VPN Servers").current }, 2000), "not current")
  } },
  { id: "SPC-36", state: "off", vars: ["PQ=enabled"], title: "Post-quantum on, Dedicated Server: the client's refusal", run: function(t) {
    open(t); t.clearCalls(); clickCard(t, "Dedicated Server")
    t.check(C.called(t, "nordvpn connect Dedicated_Server"), "calls " + t.calls())
    t.until(function() { return t.vpn.lastError !== "" }, 3000)
    t.check(t.shows("The specified server is not available at the moment or does not support your connection settings."), "error " + t.vpn.lastError)
  } }
]
