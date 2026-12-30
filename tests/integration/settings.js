.pragma library
.import "common.js" as C

// The Settings tab and its pages. A helper
// that takes a row shows its page first. A switch runs `nordvpn set <name> on|off` and shows what
// `nordvpn settings` reads back, not what was clicked.

function open(t) { C.setView(t, "settings") }
function toggle(t, label) { at(t, IDS[label]); return t.find(function(i) { return i.title === label && i.checked !== undefined && i.visible }) }
function show(t, index) { t.panel.settingsFlick.show(index); t.wait(150) }
// The pointer over a row: a hand where a press does something.
function hand(t, id) {
  var row = t.panel.settingsFlick.rowAt(at(t, id))
  return t.find(function(i) { return i.parent === row && i.cursorShape !== undefined }).cursorShape === Qt.PointingHandCursor
}
function at(t, id) { return C.settingAt(t, id) }
function click(t, label) { show(t, at(t, IDS[label])); t.click(toggle(t, label)) }
function autoLine(t) { var a = toggle(t, "Auto-connect"); return a ? a.description : "" }
function selected(t) { at(t, "protocol"); return C.protocols(t).value }
function look(t, label) {
  at(t, IDS[label])
  return t.findAll(function(i) { return i.trackHeight !== undefined && i.visible }).filter(function(i) { for (var p = i.parent; p; p = p.parent) if (p.title === label) return true; return false })[0].opacity
}
var PQ = "Post-quantum encryption"
var PQ_ON = "This setting is not compatible with post-quantum encryption. To use it, turn off post-quantum encryption first"
var ASK = "Reconnect to change protocol? To apply this change, we'll reconnect you to the VPN"
var RECONNECT = "Reconnect to apply changes"
var AUTO = "At startup: fastest server or chosen place"
var ASK_DNS = "Turn off custom DNS? Real-time protection works with our default DNS servers only"
var ASK_LAN = "Enabling LAN discovery will remove any private subnets from allowlist. Continue?"
// A line of `nordvpn settings`, or the subnets on the allowlist.
function setting(t, name) { return (new RegExp("^" + name + ": (.*)$", "m").exec(t.fake("settings")) || [])[1] }
function subnets(t) { return (t.fake("settings").match(/^\t.+$/gm) || []).map(function(l) { return l.trim() }) }
var IDS = { "Kill Switch": "killswitch", "Auto-connect": "autoconnect", "LAN discovery": "lan-discovery", "Real-time protection": "protection",
  "Post-quantum encryption": "post-quantum", "Notifications": "notify", "Tray icon": "tray", "App performance data": "analytics",
  "Firewall": "firewall", "Route traffic through the VPN": "routing", "Ignore ARP requests": "arp-ignore", "Encrypted Client Hello": "ech" }
var LABELS = Object.keys(IDS)
IDS["Use custom DNS"] = "dns-use"
IDS["Use allowlist"] = "allowlist-use"
var RESTART = "Restart NordVPN's service or the computer to use the new firewall mark"
function field(t) { return C.named(t, "markField") }
function markLine(t) {
  var row = t.panel.settingsFlick.rowAt(at(t, "fwmark"))
  return C.textItem(t, row.description, row)
}
function click2(t, id) { var n = at(t, id); show(t, n); t.click(t.panel.settingsFlick.rowAt(n)) }
// The page of custom DNS: the field, its line, Add, a server's delete button,
// and the list that NordVPN has and the panel shows.
function dns(t) { return C.named(t, "dnsField") }
function dnsAdd(t) { return C.named(t, "dnsButton") }
function dnsLine(t) { return t.panel.settingsFlick.rowAt(1).description }
function bin(t, server) {
  var row = t.panel.settingsFlick.rowAt(t.panel.settingIds.indexOf("dns:" + server))
  return row ? row.controlItem : null
}
// The title and the line of each row of the page on show.
function details(t) { return t.panel.settingIds.map(function(id, index) { var row = t.panel.settingsFlick.rowAt(index); return [row.title, row.description] }) }
function cursorId(t) { return t.panel.settingIds[t.panel.settingIndex] }
function hasDns(t, want) {
  var rows = want === "disabled" ? [] : want.split(", ")
  t.check(t.until(function() { return !t.vpn.saving("dns") && setting(t, "DNS") === want && t.panel.settingIds.slice(2).join() === rows.map(function(s) { return "dns:" + s }).join() }, 4000),
    "wanted " + want + ", NordVPN has " + setting(t, "DNS") + ", rows " + t.panel.settingIds)
  t.wait(50)
}
// The page of the allowlist: a control by its name, the line of a row, and the
// entries that NordVPN has and the panel shows.
var BAD_PORT = "Invalid format. Example: 3000-3010"
var LARGE = "Adding this subnet range may be unsafe. The subnet range you entered is too large and may allow unprotected traffic to enter or leave your device"
var DOUBLE = "This is already on the list"
var ASK_LARGE = "\u206611.0.0.0 - 11.255.255.255\u2069\n\nTraffic to this range will bypass the VPN and Kill Switch, and sites there will see your real IP address. Add it anyway?"
function line(t, id) { return t.panel.settingsFlick.rowAt(t.panel.settingIds.indexOf(id)).description }
function onList(t, want) {
  t.check(t.until(function() { return !t.vpn.saving("allowlist") && t.panel.settingIds.slice(3).join() === want.join() }, 4000), "wanted " + want + ", rows " + t.panel.settingIds)
  t.eq((t.fake("settings").match(/^\s+\d.*$/gm) || []).length, want.length, "entries that NordVPN has")
  t.wait(50)
}
var PLACE_ON = ["AUTOCONNECT=enabled", "AUTOCONNECT_PLACE=de"]

var cases = [
  { id: "SET-01", state: "off", title: "The rows of the tab and of its pages in order, the switches as the client has them", run: function(t) {
    open(t)
    var order = {}
    C.settingsPages().forEach(function(page) {
      C.openPage(t, page)
      order[page] = t.panel.settingIds.map(function(id, index) { return t.panel.settingsFlick.rowAt(index).title })
    })
    t.eq(order, { "": ["Kill Switch", "Auto-connect", "Auto-connect to", "Protocol", "Security and privacy", "Real-time protection", "General", "Account", "Plan", "Account details"],
      "autoconnect-place": [],
      security: ["Post-quantum encryption", "Allowlist", "Custom DNS", "LAN discovery", "Firewall", "Route traffic through the VPN", "Firewall mark", "Ignore ARP requests", "Encrypted Client Hello"],
      allowlist: ["Use allowlist", "Add a port or a range", "Add a subnet"],
      dns: ["Use custom DNS", "Add a DNS server"],
      general: ["Notifications", "Tray icon", "App performance data", "Default settings"],
      "account-details": ["Account created", "Dedicated IP", "Dedicated Server", "Multi-factor authentication (MFA)", "Terms of Service", "Auto-renewal terms", "Privacy Policy"] }, "order")
    t.eq(LABELS.map(function(l) { return toggle(t, l).checked }), [false, false, true, false, true, false, false, false, true, true, true, false], "values")
  } },
  { id: "SET-03", state: "off", title: "Kill Switch on: the switch follows the settings read again, and the client's line does not show", run: function(t) {
    open(t); t.clearCalls(); click(t, "Kill Switch")
    t.check(C.called(t, "nordvpn set killswitch on"), "calls " + t.calls())
    t.check(t.until(function() { return toggle(t, "Kill Switch").checked }, 3000), "switch did not follow")
    var calls = t.calls()
    t.check(calls.indexOf("nordvpn settings", calls.indexOf("nordvpn set killswitch on")) !== -1, "settings not read again " + calls)
    t.check(!t.shows("Kill Switch has been successfully set to 'enabled'."), "the client's line shows")
  } },
  { id: "SET-65", state: "off", vars: ["FIREWALL=disabled"], title: "With the firewall off Kill Switch is dimmed, says why and takes no press, until the firewall is on again", run: function(t) {
    open(t); t.clearCalls(); click(t, "Kill Switch")
    C.settingCursor(t, "killswitch"); t.key(Qt.Key_Return)
    t.check(C.notCalled(t, "nordvpn set "), "calls " + t.calls())
    t.eq([toggle(t, "Kill Switch").description, look(t, "Kill Switch"), hand(t, "killswitch"), C.told(t)], ["Needs Firewall (Security and privacy)", t.panel.metrics.offOpacity, false, ""], "line, opacity, hand, error")
    t.setVar("FIREWALL=enabled")
    t.check(t.until(function() { return look(t, "Kill Switch") === 1 }, 3000), "still dimmed")
    t.eq([toggle(t, "Kill Switch").description, hand(t, "killswitch")], ["Block the internet whenever the VPN is down", true], "line, hand")
    click(t, "Kill Switch")
    t.check(C.called(t, "nordvpn set killswitch on"), "calls " + t.calls())
  } },
  { id: "SET-04", state: "connected", vars: ["KILLSWITCH=enabled"], title: "Kill Switch on, disconnect: the head, the icon and the map turn urgent", run: function(t) {
    t.click(t.button("Disconnect")); C.state(t, "disconnected")
    t.check(t.until(function() { return C.hero(t) === "Kill Switch is blocking the internet" }, 3000), "head " + C.hero(t))
    var icon = C.icon(t)
    t.eq(icon ? [icon.text, icon.active] : [], ["\u{F0ECC}", true], "icon glyph, urgent")
    var map = C.map(t)
    t.check(map && C.sameColor(map.accent, t.panel.urgent), "map accent not urgent")
  } },
  { id: "SET-05", state: "blocked", vars: ["CONNECT_SECONDS=1"], title: "Blocked, then connect: the icon and the map are not urgent, while it connects and after it", run: function(t) {
    t.key(Qt.Key_Return); C.connectStarted(t)
    t.eq([t.panel.urgentState, t.panel.tooltip], [false, "Connecting…"], "while it connects: urgent, tooltip")
    C.state(t, "connected")
    var icon = C.icon(t)
    t.eq(icon ? [icon.text, icon.active, t.vpn.blocked] : [], ["\u{F099D}", false, false], "icon glyph, urgent, blocked")
    var map = C.map(t)
    t.check(map && C.sameColor(map.accent, t.panel.accent), "map accent not the normal one")
  } },
  { id: "SET-06", state: "off", title: "LAN, Real-time protection, Notifications, Tray; a stale LAN switch shows no failure", run: function(t) {
    open(t); t.clearCalls()
    var want = ["nordvpn set lan-discovery off", "nordvpn set protection on", "nordvpn set notify on", "nordvpn set tray on"]
    ;["LAN discovery", "Real-time protection", "Notifications", "Tray icon"].forEach(function(l, n) {
      click(t, l); C.called(t, want[n]); t.until(function() { return !t.vpn.busy }, 3000); t.wait(400)
    })
    t.eq(want.filter(function(w) { return t.calls().indexOf(w) === -1 }), [], "missing calls")
    t.eq(["LAN discovery", "Real-time protection", "Notifications", "Tray icon"].map(function(l) { return toggle(t, l).checked }), [false, true, true, true], "switches")
    // The panel reads LAN discovery as on, then the client turns it off.
    t.setVar("LAN=enabled")
    t.rebuild({ settings: t.settings }); open(t)
    t.check(toggle(t, "LAN discovery").checked, "LAN did not start on")
    C.pollSlowly(t); t.wait(300); t.setVar("LAN=disabled")
    t.clearCalls(); click(t, "LAN discovery")
    t.check(C.called(t, "nordvpn set lan-discovery off"), "no command for the stale switch: " + t.calls())
    t.check(t.until(function() { return !t.vpn.busy && !toggle(t, "LAN discovery").checked }, 3000), "LAN switch did not follow")
    t.eq(C.told(t), "", "a failure shows")
  } },
  { id: "SET-07", state: "off", vars: ["CONSENT=enabled"], title: "App performance data shows the consent; a click runs set analytics off, then on", run: function(t) {
    open(t)
    t.check(toggle(t, "App performance data").checked, "consent enabled, switch off")
    t.clearCalls(); click(t, "App performance data")
    t.check(C.called(t, "nordvpn set analytics off"), "calls " + t.calls())
    t.check(t.until(function() { return !t.vpn.saving("analytics") && !toggle(t, "App performance data").checked }, 3000), "switch did not follow")
    t.eq([t.vpn.vpnSettings.consent, C.told(t)], ["disabled", ""], "consent, error")
    t.clearCalls(); click(t, "App performance data")
    t.check(C.called(t, "nordvpn set analytics on"), "calls " + t.calls())
    t.check(t.until(function() { return toggle(t, "App performance data").checked }, 3000), "switch did not follow")
  } },
  { id: "SET-10", state: "off", vars: ["PROTOCOL=openvpn_udp"], title: "Post-quantum with OpenVPN or NordWhisper: off, dimmed, and takes no press; with NordLynx it works", run: function(t) {
    open(t)
    ;["openvpn_udp", "nordwhisper"].forEach(function(p) {
      t.setVar("PROTOCOL=" + p); t.vpn.refreshDetails()
      t.until(function() { return t.vpn.vpnSettings.protocol === p }, 3000)
      t.eq([toggle(t, PQ).checked, look(t, PQ) < 0.7, hand(t, "post-quantum"), look(t, "Notifications")], [false, true, false, 1], p + ": switch, dimmed, hand, another one")
      t.clearCalls(); click(t, PQ); t.key(Qt.Key_Return)
      t.check(C.notCalled(t, "nordvpn set ", 300), p + ": ran " + t.calls())
    })
    t.check(t.shows("Only available with the NordLynx protocol"), "the line does not say why")
    t.setVar("PROTOCOL=nordlynx"); t.setVar("PQ=disabled"); t.vpn.refreshDetails()
    t.check(t.until(function() { return look(t, PQ) === 1 }, 3000), "still dimmed with NordLynx")
    click(t, PQ)
    t.check(t.until(function() { return toggle(t, PQ).checked }, 3000), "switch")
  } },
  { id: "SET-11", state: "off", vars: ["SET_FAIL=Something went wrong."], title: "A failed set: a warning over the map, switch as the client has it", run: function(t) {
    open(t); click(t, "Kill Switch")
    C.warned(t, "Something went wrong.")
    t.wait(800)
    t.eq(toggle(t, "Kill Switch").checked, false, "switch")
  } },
  { id: "SET-12", state: "off", vars: ["KILLSWITCH=enabled"], title: "The daemon stops: switches keep their values; daemon-down", run: function(t) {
    t.setVar("PROBLEM=daemon"); t.vpn.refreshDetails()
    t.until(function() { return t.vpn.problem === "daemon" }, 3000)
    t.eq([t.vpn.vpnSettings.killSwitch, t.panel.heroLine.text], [true, "Service not running"], "switch, head")
  } },
  { id: "SET-13", state: "off", vars: ["SET_SECONDS=1.5"], title: "Two switches fast: both are saved; the one being saved cannot be pressed again and looks so", run: function(t) {
    open(t); t.clearCalls(); click(t, "Kill Switch")
    t.eq([look(t, "Kill Switch") < 0.7, look(t, "Notifications")], [true, 1], "Kill Switch dimmed, Notifications not")
    click(t, "Kill Switch"); click(t, "Notifications")
    t.check(C.called(t, "nordvpn set notify on", 800), "Notifications waits: " + t.calls())
    t.check(t.until(function() { return toggle(t, "Kill Switch").checked && toggle(t, "Notifications").checked }, 4000), "switches")
    t.eq(t.calls().filter(function(c) { return c.indexOf("nordvpn set ") === 0 }), ["nordvpn set killswitch on", "nordvpn set notify on"], "sets")
    t.check(t.until(function() { return look(t, "Kill Switch") === 1 }, 1000), "still dimmed")
  } },

  { id: "SET-15", state: "off", vars: ["CONNECT_SECONDS=2.5", "PQ=disabled"], title: "While it connects, Kill Switch goes to NordVPN at once and the protocol buttons cannot be pressed and look so", run: function(t) {
    t.click(t.button("Quick connect")); open(t)
    C.connectStarted(t)
    t.clearCalls(); click(t, "Kill Switch")
    t.check(C.called(t, "nordvpn set killswitch on", 800), "Kill Switch waits: " + t.calls())
    show(t, at(t, "protocol"))
    t.check(t.vpn.connecting, "the connect ended too early")
    t.check(C.protocols(t).opacity < 0.7, "protocol buttons not dimmed")
    t.click(t.button("UDP"))
    t.panel.settingIndex = at(t, "protocol"); t.panel.protocolIndex = 1; t.panel.area = "content"; t.panel.cursorActive = true
    t.panel.activateCursor()
    t.check(C.notCalled(t, "nordvpn set protocol", 300), "the protocol was set")
    C.state(t, "connected")
    t.check(t.until(function() { return toggle(t, "Kill Switch").checked }, 1000), "Kill Switch not saved after the connect")
    t.check(t.until(function() { return C.protocols(t).opacity === 1 }, 1000), "still dimmed")
    t.click(t.button("UDP"))
    t.check(C.asks(t), "the protocol cannot be pressed after the connect")
  } },
  { id: "SET-16", state: "off", vars: ["PQ=disabled"], title: "Changed in a terminal while Settings is open: the switches, the protocol and the server groups follow", run: function(t) {
    open(t)
    t.fake("set killswitch on"); t.fake("set notify on"); t.fake("set lan-discovery off"); t.fake("set protocol nordwhisper")
    t.check(t.until(function() { return toggle(t, "Kill Switch").checked && toggle(t, "Notifications").checked && !toggle(t, "LAN discovery").checked }, 3000), "switches")
    open(t)
    t.check(t.until(function() { return C.protocols(t).value === "nordwhisper" }, 3000), "protocol")
    t.check(t.until(function() { return t.vpn.groups[0] === "Obfuscated" }, 3000), "groups " + t.vpn.groups)
    t.eq(C.hero(t), "Kill Switch is blocking the internet", "head")
  } },
  { id: "SET-17", state: "off", vars: ["SET_SECONDS=2.5"], title: "While a switch is saved it goes over once and never back, and takes no press until the new value is read", run: function(t) {
    open(t); t.clearCalls(); click(t, "Kill Switch")
    var seen = [], live = false
    function note() {
      var now = toggle(t, "Kill Switch").checked
      if (seen[seen.length - 1] !== now) seen.push(now)
      if (!now && !t.panel.settingOff("killswitch")) live = true
      return false
    }
    t.until(note, 2000)
    t.check(t.vpn.saving("killswitch") && t.calls().filter(function(c) { return c === "nordvpn settings" }).length >= 1, "no poll while it is saved: " + t.calls())
    t.until(note, 2500)
    t.eq([seen, t.vpn.saving("killswitch"), live], [[false, true], false, false], "the switch, being saved, a press with the old value")
    t.setVar("SET_SECONDS="); at(t, "notify"); t.vpn.restoreDefaults()
    var states = C.seen(t, function() { return toggle(t, "Notifications").checked + (t.panel.settingOff("notify") ? ", off" : "") }, function() { return !t.panel.settingOff("notify") && toggle(t, "Notifications").checked }, 5000)
    t.eq([states.indexOf("false"), states.slice(-1)], [-1, ["true"]], "after Restore: " + states)
  } },

  // What a switch deletes
  { id: "SET-56", state: "connected", vars: ["DNS=1.1.1.1, 8.8.8.8"], title: "Real-time protection on with own DNS servers asks first: Cancel and Esc change nothing, the yes deletes them", run: function(t) {
    open(t); t.clearCalls(); click(t, "Real-time protection")
    t.check(C.asks(t) && t.shows(ASK_DNS), "no dialog")
    t.eq([C.dialog(t).selectedIndex, C.dialog(t).confirmText], [0, "Turn off"], "Cancel selected, the confirm button")
    C.answer(t, "Cancel")
    click(t, "Real-time protection"); t.key(Qt.Key_Escape)
    t.check(!C.asks(t) && t.panel.opened, "dialog or panel")
    t.wait(500)
    t.eq([C.changes(t), setting(t, "DNS"), toggle(t, "Real-time protection").checked], [[], "1.1.1.1, 8.8.8.8", false], "before the yes: commands, DNS, switch")
    click(t, "Real-time protection"); C.answer(t, "Turn off")
    t.check(!C.asks(t), "dialog still open")
    t.check(t.until(function() { return toggle(t, "Real-time protection").checked }, 3000), "switch did not follow")
    t.eq([C.changes(t), setting(t, "DNS"), C.told(t)], [["nordvpn set protection on"], "disabled", ""], "commands, DNS, error")
    // Nothing is left to lose, and off deletes nothing.
    click(t, "Real-time protection")
    t.check(!C.asks(t) && t.until(function() { return !toggle(t, "Real-time protection").checked }, 3000), "off asks, or did not follow")
  } },
  { id: "SET-57", state: "off", vars: ["LAN=disabled", "SUBNETS=8.8.8.0/24 192.168.1.0/24 169.254.0.0/16"], title: "LAN discovery on with private subnets asks first, by keys: the yes deletes these and leaves the public one", run: function(t) {
    C.settingCursor(t, "lan-discovery"); t.clearCalls()
    t.key(Qt.Key_Return)
    t.check(C.asks(t) && t.shows(ASK_LAN), "no dialog")
    t.eq([C.dialog(t).selectedIndex, C.dialog(t).confirmText], [0, "Continue"], "Cancel selected, the confirm button")
    t.key(Qt.Key_Return); t.wait(500)
    t.eq([C.asks(t), C.changes(t), subnets(t).length], [false, [], 3], "after Enter at once: dialog, commands, subnets")
    t.key(Qt.Key_Return); t.key(Qt.Key_Right); t.key(Qt.Key_Return)
    t.check(t.until(function() { return toggle(t, "LAN discovery").checked }, 3000), "switch did not follow")
    t.eq([C.changes(t), subnets(t), C.told(t)], [["nordvpn set lan-discovery on"], ["8.8.8.0/24"], ""], "commands, subnets, error")
  } },
  { id: "SET-58", state: "off", vars: ["LAN=disabled", "SUBNETS=8.8.8.0/24 172.32.0.0/16"], title: "LAN discovery and Real-time protection ask nothing when there is nothing to lose", run: function(t) {
    open(t); t.clearCalls()
    click(t, "LAN discovery"); click(t, "Real-time protection")
    t.check(!C.asks(t), "asks")
    t.check(t.until(function() { return toggle(t, "LAN discovery").checked && toggle(t, "Real-time protection").checked }, 3000), "switches did not follow")
    t.eq([C.changes(t), subnets(t)], [["nordvpn set lan-discovery on", "nordvpn set protection on"], ["8.8.8.0/24", "172.32.0.0/16"]], "commands, subnets")
    t.start("off", { vars: ["LAN=disabled", "DNS=1.1.1.1"] }); open(t); click(t, "LAN discovery")
    t.check(!C.asks(t), "LAN discovery asks about DNS servers")
    t.start("off", { vars: ["LAN=disabled", "SUBNETS=10.0.0.0/8"] }); open(t); click(t, "Real-time protection")
    t.check(!C.asks(t), "Real-time protection asks about subnets")
  } },
  { id: "SET-59", state: "off", vars: ["DNS=1.1.1.1"], title: "The question about DNS servers goes with the panel; servers set in a terminal count at once", run: function(t) {
    open(t); click(t, "Real-time protection")
    t.check(C.asks(t), "no dialog")
    C.reopen(t)
    t.check(!C.asks(t), "dialog")
    t.start("off"); open(t)
    t.setVar("DNS=9.9.9.9"); t.wait(1500)
    t.clearCalls(); click(t, "Real-time protection")
    t.check(C.asks(t) && C.changes(t).length === 0, "not asked: " + C.changes(t))
  } },

  { id: "SET-81", state: "off", title: "A page of Settings opens by a press on its row, has its title and the way back in place of the tabs, at one height", run: function(t) {
    open(t)
    var height = t.panel.keyCatcher.implicitHeight
    ;[["security", "Security and privacy", "LAN discovery"], ["general", "General", "Tray icon"]].forEach(function(page) {
      ;["rowTitle", "settingControl"].forEach(function(part) {
        show(t, at(t, page[0]))
        var row = t.panel.settingsFlick.rowAt(at(t, page[0]))
        t.click(t.find(function(i) {
          if (i.objectName !== part || !i.visible) return false
          for (var p = i.parent; p; p = p.parent) if (p === row) return true
          return false
        }))
        t.wait(50)
        t.eq([t.panel.settingsPage, C.pageHead(t).text, t.shows(page[2]), t.shows("Favorites"), t.shows("Auto-connect")], [page[0], page[1], true, false, false], page[1] + ", " + part)
        t.check(t.shows("\u2068↑↓ move\u2069 · \u2068Enter toggle\u2069 · \u2068Esc back\u2069"), "hints")
        t.eq(t.panel.keyCatcher.implicitHeight, height, "height")
        t.until(function() { return !t.panel.gate.swapped }, 1500)
        t.click(C.pageHead(t)); t.wait(50)
        t.eq([t.panel.settingsPage, t.shows("Favorites")], ["", true], "back")
        t.until(function() { return !t.panel.gate.swapped }, 1500)
      })
    })
  } },

  // The firewall, its mark, routing, ARP ignore and ECH
  { id: "SET-82", state: "off", title: "Firewall, routing and ARP ignore by mouse and by keys: each runs its command, and the lines say what off means", run: function(t) {
    open(t)
    ;[["Firewall", "firewall"], ["Route traffic through the VPN", "routing"], ["Ignore ARP requests", "arp-ignore"]].forEach(function(s) {
      t.clearCalls(); click(t, s[0])
      t.check(t.until(function() { return !toggle(t, s[0]).checked }, 3000), s[0] + ": off did not follow")
      t.eq([C.changes(t), C.told(t)], [["nordvpn set " + s[1] + " off"], ""], s[0] + ": off")
      if (s[1] === "arp-ignore") t.eq(toggle(t, s[0]).description, "Turn it on unless your network needs ARP", "line")
      if (s[1] === "firewall") t.eq(toggle(t, "Route traffic through the VPN").description, "When off: traffic is not in the VPN", "the line of routing")
      t.until(function() { return !t.vpn.saving(s[1]) }, 2000)
      t.clearCalls(); C.settingCursor(t, s[1]); t.key(Qt.Key_Return)
      t.check(t.until(function() { return toggle(t, s[0]).checked }, 3000), s[0] + ": on did not follow")
      t.eq(C.changes(t), ["nordvpn set " + s[1] + " on"], s[0] + ": on")
    })
    t.fake("set routing off"); t.fake("set arp-ignore off")
    t.check(t.until(function() { return !toggle(t, "Route traffic through the VPN").checked && !toggle(t, "Ignore ARP requests").checked }, 3000), "a terminal: switches")
  } },
  { id: "SET-83", state: "connected", vars: ["KILLSWITCH=enabled"], title: "Firewall off with Kill Switch on is refused with the reason; Kill Switch off and then Firewall off, fast, works", run: function(t) {
    open(t); click(t, "Firewall")
    C.error(t, "Firewall is needed for Kill Switch to work. Turn off Kill Switch first")
    t.eq(toggle(t, "Firewall").checked, true, "switch")
    t.setVar("SET_SECONDS=0.5"); t.clearCalls()
    click(t, "Kill Switch"); click(t, "Firewall")
    t.check(t.until(function() { return !toggle(t, "Firewall").checked }, 4000), "switch did not follow")
    t.eq([C.changes(t), C.told(t)], [["nordvpn set killswitch off", "nordvpn set firewall off"], ""], "commands, error")
  } },
  { id: "SET-84", state: "off", vars: ["SET_FAIL=Routing is currently used by Meshnet. Disable it first."], title: "Routing off with Meshnet on: the panel says how to turn Meshnet off", run: function(t) {
    open(t); click(t, "Route traffic through the VPN")
    C.error(t, "Meshnet uses traffic routing. Turn it off first: nordvpn set meshnet off")
  } },
  { id: "SET-85", state: "connected", title: "The firewall mark by keys: a wrong one says so and runs nothing, Esc puts the saved one back, Enter saves", run: function(t) {
    C.settingCursor(t, "fwmark"); t.clearCalls()
    t.check(!field(t).activeFocus, "the field has the keyboard at once")
    t.key(Qt.Key_Return)
    t.eq([field(t).activeFocus, field(t).text, field(t).selectedText], [true, "0xe1f1", "0xe1f1"], "keyboard, text, selected")
    ;["4660", "0x0", "0xzz", "0x100000000"].forEach(function(wrong) {
      field(t).text = wrong; t.key(Qt.Key_Return)
      t.eq([markLine(t).text, C.sameColor(markLine(t).color, t.panel.urgent), field(t).activeFocus], ["Invalid format. Example: 0x1234", true, true], wrong + ": line, urgent, keyboard")
    })
    t.key(Qt.Key_Escape)
    t.eq([field(t).text, field(t).activeFocus, t.panel.settingsPage, t.panel.opened, markLine(t).text], ["0xe1f1", false, "security", true, "Mark VPN packets for your firewall rules"], "Esc: text, keyboard, page, open, line")
    t.key(Qt.Key_Return); field(t).text = ""; t.key(Qt.Key_Down); t.wait(50)
    t.eq(field(t).text, "0xe1f1", "emptied and left"); t.key(Qt.Key_Up)
    t.wait(300); t.eq(C.changes(t), [], "commands before a good mark")
    t.key(Qt.Key_Return); field(t).text = "0x00AB"; t.key(Qt.Key_Return)
    t.check(t.until(function() { return t.vpn.vpnSettings.firewallMark === "0xab" && field(t).text === "0xab" }, 3000), "not saved: " + field(t).text)
    t.eq([C.changes(t), field(t).activeFocus, C.told(t)], [["nordvpn set fwmark 0xab"], false, RESTART], "commands, keyboard, over the map")
    t.wait(1200); t.eq(C.told(t), RESTART, "after a poll")
    t.key(Qt.Key_Down)
    t.eq(t.panel.settingIds[t.panel.settingIndex], "arp-ignore", "the arrow after the save")
    t.fake("restart 2")
    t.check(t.until(function() { return t.vpn.problem !== "" }, 3000), "no restart seen")
    t.check(t.until(function() { return t.vpn.problem === "" }, 5000), "not back")
    t.check(C.told(t) !== RESTART, "still asks for a restart")
  } },
  { id: "SET-86", state: "off", title: "The firewall mark by mouse: Save takes only another good mark, and a mark from a terminal leaves a typed one alone", run: function(t) {
    open(t); show(t, at(t, "fwmark")); t.clearCalls()
    function save() { return C.named(t, "markButton") }
    t.eq([save().enabled, save().opacity], [false, t.panel.metrics.offOpacity], "Save at the start")
    t.fake("set fwmark 0x77"); t.clearCalls()
    t.check(t.until(function() { return field(t).text === "0x77" }, 3000), "the terminal's mark does not show")
    t.click(field(t))
    t.check(field(t).activeFocus, "a click gives no keyboard")
    field(t).text = "0x1234"
    t.fake("set fwmark 0x78"); t.clearCalls()
    t.check(t.until(function() { return t.vpn.vpnSettings.firewallMark === "0x78" }, 3000), "not read")
    t.eq([field(t).text, save().enabled], ["0x1234", true], "the typed one, Save")
    t.click(save())
    t.check(t.until(function() { return C.told(t) === RESTART }, 3000), "over the map: " + C.told(t))
    t.eq([C.changes(t), setting(t, "Firewall Mark")], [["nordvpn set fwmark 0x1234"], "0x1234"], "commands, mark")
    C.reopen(t)
    t.check(C.told(t) !== RESTART, "the note outlived the panel")
  } },
  { id: "SET-87", state: "off", vars: ["FIREWALL=disabled"], title: "With the firewall off its mark is dimmed, says why and gets no keyboard, until the firewall is on again", run: function(t) {
    C.settingCursor(t, "fwmark"); t.key(Qt.Key_Return)
    t.eq([field(t).enabled, field(t).activeFocus, field(t).parent.opacity, markLine(t).text], [false, false, t.panel.metrics.offOpacity, "Only available with NordVPN's firewall on"], "enabled, keyboard, opacity, line")
    click(t, "Firewall")
    t.check(t.until(function() { return field(t).enabled }, 3000), "still off")
  } },
  { id: "SET-88", state: "connected", vars: ["PQ=disabled"], title: "ECH takes no press with NordLynx and says why; with NordWhisper it works, and a change asks for a reconnect", run: function(t) {
    open(t); show(t, at(t, "ech")); t.clearCalls()
    var row = t.panel.settingsFlick.rowAt(at(t, "ech"))
    t.eq([row.controlItem.text, row.description], ["—", "Only available with the NordWhisper protocol"], "value, line")
    t.click(row); t.key(Qt.Key_Return)
    t.check(C.notCalled(t, "nordvpn set "), "ran " + t.calls())
    t.fake("set protocol nordwhisper"); t.fake("connect")
    t.check(t.until(function() { return toggle(t, "Encrypted Client Hello").checked }, 4000), "no value with NordWhisper")
    t.eq(row.description, "Encrypt the server name as the VPN connects", "line")
    t.clearCalls(); click(t, "Encrypted Client Hello")
    t.check(t.until(function() { return !toggle(t, "Encrypted Client Hello").checked && t.panel.mainCaption === RECONNECT }, 3000), "switch or caption: " + t.panel.mainCaption)
    t.eq(C.changes(t), ["nordvpn set ech off"], "commands")
    t.setVar("ECH_BLOCKED=1"); t.until(function() { return !t.vpn.saving("ech") }, 2000)
    click(t, "Encrypted Client Hello")
    C.error(t, "ECH is currently unavailable for all connections.")
  } },
  { id: "SET-89", state: "connected", title: "Routing off while connected warns in the icon, the map, the tooltip and the caption; not in a pause or while off", run: function(t) {
    var none = "Routing is off: no internet", past = "Routing is off: traffic is not in the VPN"
    function warns(text, what) {
      t.check(t.until(function() { return C.icon(t).active === (text !== "") && (text === "" || t.panel.mainCaption === text) }, 3000), what + ": icon " + C.icon(t).active + ", " + t.panel.mainCaption)
      var map = C.map(t)
      t.eq(C.sameColor(C.named(t, "mainCaption").color, t.panel.urgent), text !== "", what + ": the line over the buttons is urgent")
      t.eq([C.icon(t).tooltipText.split("\n").filter(function(line) { return line.indexOf("Routing") === 0 }).join(), C.sameColor(map.accent, text ? t.panel.urgent : t.vpn.connected ? t.panel.accent : t.panel.foreground), t.panel.mainCaption.indexOf("Routing") === 0], [text, true, text !== ""], what + ": tooltip, map, caption")
    }
    warns("", "at first")
    t.fake("set routing off"); warns(none, "routing off")
    t.fake("set firewall off"); warns(past, "the firewall off too")
    t.fake("pause 5m"); C.state(t, "paused"); warns("", "in a pause")
    t.fake("connect"); C.state(t, "connected"); warns(past, "connected again")
    t.fake("disconnect"); C.state(t, "disconnected"); warns("", "disconnected")
    t.fake("connect"); C.state(t, "connected"); t.fake("set firewall on"); warns(none, "the firewall on")
    t.fake("set routing on"); warns("", "routing on")
    t.panel.close(); t.fake("set routing off"); t.vpn.refresh()
    t.check(t.until(function() { return C.icon(t).active && C.icon(t).tooltipText.split("\n")[1] === none }, 3000), "the closed panel does not warn")
  } },
  { id: "SET-90", state: "off", title: "Security and privacy opens at its first row", run: function(t) {
    open(t); click2(t, "security"); t.wait(200)
    t.eq([t.panel.settingsPage, Math.round(t.panel.settingsFlick.contentY)], ["security", 0], "page, scrolled")
  } },
  { id: "SET-139", state: "off", title: "Settings and a page of it start at their first row, also when the keys are faster than the first picture of the tab", run: function(t) {
    function scrolled(what) { t.wait(100); t.eq(Math.round(t.panel.settingsFlick.contentY), 0, what + ": scrolled") }
    t.panel.setView("settings"); t.panel.moveCursor(0, 1); t.panel.moveCursor(0, 1); scrolled("the tab, down to the second row")
    t.rebuild(); t.panel.setView("settings"); t.panel.settingsPage = "account-details"; scrolled("a page")
  } },
  { id: "SET-131", state: "off", vars: PLACE_ON, title: "Back from a page of Settings the list is scrolled as it was; the tab opened by its keys starts at the top", run: function(t) {
    open(t)
    var list = t.panel.settingsFlick
    function y(id) { return Math.round(list.rowAt(t.panel.settingIds.indexOf(id)).mapToItem(list, 0, 0).y) }
    function into(id) { t.until(function() { return !t.panel.gate.swapped }, 1500); t.click(list.rowAt(t.panel.settingIds.indexOf(id))); t.wait(100); t.eq(t.panel.settingsPage, id, "page") }
    var end = list.contentHeight - list.height
    list.contentY = end; t.wait(50)
    var general = y("general")
    into("general"); t.eq(list.contentY, 0, "a page starts at its top")
    t.key(Qt.Key_Escape); t.wait(100); t.eq([cursorId(t), y("general")], ["general", general], "back on the tab: cursor, place of the row")
    list.contentY = 60; t.wait(50)
    var place = y("autoconnect-place")
    into("autoconnect-place"); t.key(Qt.Key_Escape); t.wait(100); t.eq([cursorId(t), y("autoconnect-place")], ["autoconnect-place", place], "back from the places: cursor, place of the row")
    var security = y("security")
    into("security"); list.contentY = 80; t.wait(50)
    var dns = y("dns")
    into("dns"); t.key(Qt.Key_Escape); t.wait(100); t.eq([cursorId(t), y("dns")], ["dns", dns], "back on the page: cursor, place of the row")
    t.key(Qt.Key_Escape); t.wait(100); t.eq([cursorId(t), y("security")], ["security", security], "back from two levels: cursor, place of the row")
    into("security"); t.key(Qt.Key_4, Qt.AltModifier); t.wait(100)
    t.check(t.panel.settingsPage === "" && list.contentY < end, "the tab by its keys: page " + t.panel.settingsPage + ", scrolled " + list.contentY)
  } },

  // Custom DNS
  { id: "SET-91", state: "off", title: "Custom DNS by keys: Enter adds a server and stays for the next; a wrong or a double address says so and runs nothing", run: function(t) {
    C.settingCursor(t, "security"); t.key(Qt.Key_Return)
    t.key(Qt.Key_Down); t.key(Qt.Key_Down); t.key(Qt.Key_Down); t.key(Qt.Key_Return)
    t.eq([t.panel.settingsPage, C.pageHead(t).text, t.panel.cursorActive, dns(t).enabled], ["dns", "Custom DNS", false, false], "page, head, cursor, field")
    t.clearCalls(); t.key(Qt.Key_Down); t.key(Qt.Key_Return); t.wait(100)
    t.eq([dns(t).activeFocus, toggle(t, "Use custom DNS").checked, C.changes(t)], [true, true, []], "keyboard, switch, commands")
    t.type("1.1.1"); t.key(Qt.Key_Return)
    t.eq([dnsLine(t), dns(t).activeFocus], ["Invalid format. Example: 1.1.1.1", true], "a wrong address: line, keyboard")
    t.type(".1"); t.eq(dnsLine(t), "Enter its IPv4 address", "a good one")
    t.key(Qt.Key_Return); hasDns(t, "1.1.1.1")
    t.eq([dns(t).text, dns(t).activeFocus], ["", true], "after Add: text, keyboard")
    t.type("1.1.1.1"); t.key(Qt.Key_Return)
    t.eq(dnsLine(t), "This server is already on the list", "a double address")
    dns(t).text = "  9.9.9.9 "; dns(t).selectAll(); dns(t).cut(); t.key(Qt.Key_V, Qt.ControlModifier); t.key(Qt.Key_Return)
    hasDns(t, "1.1.1.1, 9.9.9.9")
    t.type("8.8.8.8"); t.key(Qt.Key_Return); hasDns(t, "1.1.1.1, 9.9.9.9, 8.8.8.8")
    t.eq(C.changes(t), ["nordvpn set dns 1.1.1.1", "nordvpn set dns 1.1.1.1 9.9.9.9", "nordvpn set dns 1.1.1.1 9.9.9.9 8.8.8.8"], "commands")
    t.check(t.until(function() { return !dns(t).enabled }, 1000), "a fourth can be typed")
    t.key(Qt.Key_Down); t.eq(cursorId(t), "dns:1.1.1.1", "the arrow after the last one")
    t.key(Qt.Key_Escape); t.eq([t.panel.settingsPage, t.panel.opened, cursorId(t)], ["security", true, "dns"], "Esc")
    t.eq(t.panel.settingsFlick.rowAt(at(t, "dns")).description, "1.1.1.1, 9.9.9.9, 8.8.8.8", "the row that opens the page")
  } },
  { id: "SET-92", state: "off", vars: ["DNS=1.1.1.1, 9.9.9.9, 8.8.8.8"], title: "A double click or a second Enter deletes one DNS server, not two; without the last one custom DNS is off", run: function(t) {
    C.openPage(t, "dns"); show(t, 3); t.clearCalls()
    var b = bin(t, "9.9.9.9"); t.clickAt(b, 5, 5); t.clickAt(b, 5, 5)
    hasDns(t, "1.1.1.1, 8.8.8.8"); t.wait(300)
    t.eq([C.changes(t), t.panel.cursorActive], [["nordvpn set dns 1.1.1.1 8.8.8.8"], false], "a double click: commands, cursor")
    t.clearCalls(); t.key(Qt.Key_Return); t.key(Qt.Key_Delete); t.check(C.notCalled(t, "nordvpn set "), "a key with no cursor ran " + t.calls())
    t.panel.gate.hover("content", { settingIndex: 2 }); t.key(Qt.Key_Return); hasDns(t, "8.8.8.8"); t.key(Qt.Key_Return); t.wait(300)
    t.eq(C.changes(t), ["nordvpn set dns 8.8.8.8"], "Enter, Enter")
    t.clearCalls(); t.panel.gate.hover("content", { settingIndex: 2 }); t.key(Qt.Key_Delete); hasDns(t, "disabled")
    t.eq([C.changes(t), C.told(t), dns(t).enabled], [["nordvpn set dns off"], "", false], "the last one: commands, error, field")
    t.check(!toggle(t, "Use custom DNS").checked, "the switch is on with no server")
  } },
  { id: "SET-93", state: "off", vars: ["DNS=1.1.1.1"], title: "DNS servers set in a terminal between two polls stay when the panel adds or deletes one", run: function(t) {
    C.openPage(t, "dns")
    C.pollSlowly(t); t.wait(1200)
    t.fake("set dns 1.1.1.1 8.8.8.8"); t.clearCalls()
    dns(t).text = "9.9.9.9"; t.click(dnsAdd(t)); hasDns(t, "1.1.1.1, 8.8.8.8, 9.9.9.9")
    t.fake("set dns 1.1.1.1 8.8.4.4"); t.clearCalls()
    t.click(bin(t, "1.1.1.1")); hasDns(t, "8.8.4.4")
    t.until(function() { return !t.panel.gate.swapped }, 1500); t.setVar("SET_SECONDS=0.5"); t.clearCalls()
    dns(t).text = "9.9.9.9"; t.click(dnsAdd(t))
    t.eq([t.vpn.saving("dns"), t.panel.settingOff("protection"), bin(t, "8.8.4.4").enabled], [true, true, false], "while it is saved: saving, Real-time protection off, button")
    t.panel.activateSetting("dns:8.8.4.4"); t.panel.activateSetting("protection")
    hasDns(t, "8.8.4.4, 9.9.9.9"); t.wait(700)
    t.eq([C.changes(t), setting(t, "DNS")], [["nordvpn set dns 8.8.4.4 9.9.9.9"], "8.8.4.4, 9.9.9.9"], "commands, DNS")
  } },
  { id: "SET-94", state: "off", vars: ["DNS=1.1.1.1, 8.8.8.8"], title: "Custom DNS off with servers asks first: Cancel changes nothing, Turn off deletes them; Restore says that they go too", run: function(t) {
    C.openPage(t, "dns"); t.clearCalls()
    t.click(toggle(t, "Use custom DNS"))
    t.check(C.asks(t) && t.shows("Turn off custom DNS? This will remove all your previously added DNS servers"), "no question")
    t.eq(C.dialog(t).selectedIndex, 0, "Cancel is not first")
    t.key(Qt.Key_Return); t.wait(200)
    t.eq([C.changes(t), toggle(t, "Use custom DNS").checked], [[], true], "Cancel: commands, switch")
    t.panel.activateSetting("defaults"); t.check(t.shows("Your own DNS servers will be removed"), "Restore says nothing of the servers"); t.key(Qt.Key_Escape)
    t.click(toggle(t, "Use custom DNS")); C.answer(t, "Turn off"); hasDns(t, "disabled")
    t.eq([C.changes(t), toggle(t, "Use custom DNS").checked], [["nordvpn set dns off"], false], "Turn off: commands, switch")
    t.panel.activateSetting("defaults"); t.check(!t.shows("Your own DNS servers"), "Restore speaks of servers with none")
  } },
  { id: "SET-95", state: "off", vars: ["PROTECTION=enabled"], title: "Custom DNS on with Real-time protection on asks first: Cancel changes nothing, the yes turns that off", run: function(t) {
    var ask = "Real-time protection will be turned off. It works only with the default DNS. Set a custom DNS server anyway?"
    C.openPage(t, "dns"); t.clearCalls()
    t.click(toggle(t, "Use custom DNS")); t.check(C.asks(t) && t.shows(ask), "no question")
    t.key(Qt.Key_Return); t.wait(200)
    t.eq([C.changes(t), toggle(t, "Use custom DNS").checked, setting(t, "Real-time protection")], [[], false, "enabled"], "Cancel: commands, switch, protection")
    t.click(toggle(t, "Use custom DNS")); C.answer(t, "Continue")
    t.check(t.until(function() { return dns(t).activeFocus && toggle(t, "Use custom DNS").checked }, 3000), "the field did not open")
    t.eq(C.changes(t), ["nordvpn set protection off"], "commands")
    C.pollSlowly(t); t.wait(1200); t.fake("set protection on"); t.clearCalls()
    dns(t).text = "9.9.9.9"; t.key(Qt.Key_Return); t.wait(600)
    t.eq([C.changes(t), setting(t, "Real-time protection"), dns(t).enabled, dns(t).activeFocus], [[], "enabled", false, false], "protection on in a terminal: commands, protection, field, keyboard")
    t.fake("set protection off"); t.clearCalls(); t.vpn.refresh(); t.wait(300)
    t.check(!toggle(t, "Use custom DNS").checked, "the switch came back by itself")
    t.click(toggle(t, "Use custom DNS")); t.check(toggle(t, "Use custom DNS").checked, "not on")
    // Out of the field, then what stands over the map, then the page.
    t.wait(100); t.key(Qt.Key_Escape); t.key(Qt.Key_Escape); t.eq([C.told(t), t.panel.settingsPage], ["", "dns"], "Esc, Esc: over the map, page")
    t.key(Qt.Key_Escape); t.eq(t.panel.settingsPage, "security", "a third Esc")
    C.openPage(t, "dns")
    t.eq([toggle(t, "Use custom DNS").checked, C.changes(t)], [false, []], "the page again: switch, commands")
  } },
  { id: "SET-127", state: "off", vars: ["AUTOCONNECT=disabled"], title: "The row under auto-connect: nothing while it is off, and on, that NordVPN does not name the saved place", run: function(t) {
    C.setView(t, "settings")
    function line() { return C.placeSaid(t)[1] }
    t.eq(line(), "", "off")
    t.fake("set autoconnect on"); t.vpn.refresh()
    t.check(t.until(function() { return line() === C.NO_PLACE[1] }, 3000), "on: " + line())
  } },
  { id: "SET-126", state: "connected", vars: ["DNS=8.8.8.8"], title: "A DNS server that comes under a resting pointer takes no cursor, so Enter deletes no server", run: function(t) {
    C.openPage(t, "dns")
    var row = t.panel.settingsFlick.rowAt(2)
    t.key(Qt.Key_Down); t.key(Qt.Key_Up)
    t.eq([t.panel.settingIds[2], cursorId(t)], ["dns:8.8.8.8", "dns-use"], "row, cursor")
    t.move(row, 100, row.height + 14); t.wait(50); t.move(row, 103, row.height + 18); t.wait(100)
    t.fake("set dns 8.8.8.8 1.1.1.1")
    t.check(t.until(function() { return t.panel.settingIds.length === 4 }, 3000), "not read"); t.wait(150)
    t.eq(cursorId(t), "dns-use", "cursor")
  } },
  { id: "SET-96", state: "connected", vars: ["DNS=8.8.8.8"], title: "DNS servers changed in a terminal leave a half-typed address, its keyboard and the cursor's server alone", run: function(t) {
    C.openPage(t, "dns")
    t.click(dns(t)); t.type("9.9.9"); t.fake("set dns 1.1.1.1 8.8.8.8")
    t.check(t.until(function() { return t.panel.settingIds.length === 4 }, 3000), "not read")
    t.eq([dns(t).text, dns(t).activeFocus], ["9.9.9", true], "text, keyboard")
    t.key(Qt.Key_Escape); C.settingCursor(t, "dns:1.1.1.1"); t.eq(cursorId(t), "dns:1.1.1.1", "cursor")
    t.fake("set dns 8.8.4.4 1.1.1.1 8.8.8.8")
    t.check(t.until(function() { return t.panel.settingIds.length === 5 }, 3000), "not read")
    t.eq([cursorId(t), t.panel.cursorActive], ["dns:1.1.1.1", true], "the cursor moves with its row")
    t.fake("set dns 8.8.8.8")
    t.check(t.until(function() { return t.panel.settingIds.length === 3 }, 3000), "not read")
    t.eq(t.panel.cursorActive, false, "the cursor stays without its row")
    t.setVar("SET_FAIL=Something went wrong."); show(t, 1)
    t.click(dns(t)); t.type("9.9.9.9"); t.key(Qt.Key_Return)
    C.error(t, "Something went wrong.")
    t.eq([dns(t).text, dns(t).activeFocus], ["9.9.9.9", true], "refused: text, keyboard")
  } },

  // The allowlist
  { id: "SET-97", state: "off", title: "The allowlist by keys: a port, a range and a subnet are added; wrong and double ones say so and run nothing", run: function(t) {
    C.settingCursor(t, "security"); t.key(Qt.Key_Return)
    t.key(Qt.Key_Down); t.key(Qt.Key_Down); t.eq(cursorId(t), "allowlist", "cursor"); t.key(Qt.Key_Return)
    t.eq([t.panel.settingsPage, C.pageHead(t).text, t.panel.cursorActive, C.named(t, "portField").enabled, C.named(t, "subnetField").enabled], ["allowlist", "Allowlist", false, false, false], "page, head, cursor, fields")
    C.settingCursor(t, "allowlist-port"); t.key(Qt.Key_Right)
    t.eq(t.panel.portProtocols, "UDP|TCP", "→ on the row of a port that is off")
    C.settingCursor(t, "allowlist-use"); t.clearCalls(); t.key(Qt.Key_Return); t.wait(100)
    t.eq([C.named(t, "portField").activeFocus, toggle(t, "Use allowlist").checked, C.changes(t)], [true, true, []], "keyboard, switch, commands")
    ;[["0", BAD_PORT], ["70000", BAD_PORT], ["abc", BAD_PORT], ["5000-4000", "Start port can't be greater than end port"]].forEach(function(wrong) {
      C.named(t, "portField").text = wrong[0]; t.key(Qt.Key_Return)
      t.eq([line(t, "allowlist-port"), C.named(t, "portButton").enabled], [wrong[1], false], wrong[0])
    })
    C.named(t, "portField").text = ""; t.type("53"); t.key(Qt.Key_Return); onList(t, ["port:53/UDP|TCP"])
    t.eq([C.named(t, "portField").text, C.named(t, "portField").activeFocus], ["", true], "after Add: text, keyboard")
    t.type("53"); t.eq(line(t, "allowlist-port"), DOUBLE, "a double port")
    t.key(Qt.Key_Escape); t.eq([t.panel.settingsPage, cursorId(t)], ["allowlist", "allowlist-port"], "Esc in the field")
    t.key(Qt.Key_Right); t.key(Qt.Key_Return); t.type("3000-3010"); t.key(Qt.Key_Return)
    onList(t, ["port:53/UDP|TCP", "port:3000-3010/TCP"])
    t.eq(t.panel.portProtocols, "UDP|TCP", "the protocols for the next one")
    t.key(Qt.Key_Down); t.eq(cursorId(t), "allowlist-subnet", "Down"); t.key(Qt.Key_Return)
    t.type("192.0.2.1"); t.key(Qt.Key_Return); t.eq(line(t, "allowlist-subnet"), "Invalid format. Example: 192.168.1.0/24", "no prefix")
    t.type("/24"); t.key(Qt.Key_Return); onList(t, ["port:53/UDP|TCP", "port:3000-3010/TCP", "subnet:192.0.2.1/24"])
    t.type("192.0.2.128/25"); t.key(Qt.Key_Return); t.eq(line(t, "allowlist-subnet"), DOUBLE, "a subnet inside another")
    t.eq(C.changes(t), ["nordvpn allowlist add port 53", "nordvpn allowlist add ports 3000 3010 protocol TCP", "nordvpn allowlist add subnet 192.0.2.1/24"], "commands")
    t.click(t.button("UDP")); t.key(Qt.Key_Escape); t.key(Qt.Key_Escape)
    t.eq([cursorId(t), line(t, "allowlist")], ["allowlist", "53, 3000-3010, 192.0.2.1/24"], "the row that opens the page")
    t.key(Qt.Key_Return); t.eq(t.panel.portProtocols, "UDP|TCP", "the protocols at the next opening of the page")
  } },
  { id: "SET-98", state: "off", vars: ["PORTS=53/UDP 80 3000-3010/TCP", "SUBNETS=192.0.2.77/24 198.51.100.0/24"], title: "A double click or a second Enter deletes one entry of the allowlist; without the last one it is off", run: function(t) {
    C.openPage(t, "allowlist")
    t.eq([Math.round(t.panel.settingsFlick.contentY), t.panel.settingIds.slice(3).map(function(id, i) { var r = t.panel.settingsFlick.rowAt(i + 3); return r.title + " " + r.description })],
      [0, ["53 UDP", "80 TCP+UDP", "3000-3010 TCP", "192.0.2.77/24 ", "198.51.100.0/24 "]], "scrolled, rows")
    show(t, 5); t.clearCalls()
    var b = t.panel.settingsFlick.rowAt(5).controlItem; t.clickAt(b, 5, 5); t.clickAt(b, 5, 5)
    onList(t, ["port:53/UDP", "port:80/UDP|TCP", "subnet:192.0.2.77/24", "subnet:198.51.100.0/24"]); t.wait(300)
    t.eq([C.changes(t), t.panel.cursorActive], [["nordvpn allowlist remove ports 3000 3010 protocol TCP"], false], "a double click: commands, cursor")
    t.clearCalls()
    ;[["port:53/UDP", Qt.Key_Return], ["port:80/UDP|TCP", Qt.Key_Delete], ["subnet:192.0.2.77/24", Qt.Key_Return]].forEach(function(one) {
      C.settingCursor(t, one[0]); t.key(one[1]); t.key(one[1])
      t.check(t.until(function() { return t.panel.settingIds.indexOf(one[0]) === -1 && !t.vpn.saving("allowlist") }, 3000), one[0] + " stays"); t.key(one[1])
    })
    t.wait(300)
    t.eq(C.changes(t), ["nordvpn allowlist remove port 53 protocol UDP", "nordvpn allowlist remove port 80", "nordvpn allowlist remove subnet 192.0.2.77/24"], "keys")
    t.panel.gate.hover("content", { settingIndex: 3 }); t.key(Qt.Key_Delete); onList(t, [])
    t.eq([toggle(t, "Use allowlist").checked, C.named(t, "portField").enabled, C.told(t)], [false, false, ""], "the last one: switch, field, error")
  } },
  { id: "SET-99", state: "off", vars: ["SUBNETS=192.0.2.0/26 198.51.100.0/24 192.0.2.64/26"], title: "A subnet that covers others asks and names them; one that came from a terminal is never deleted unasked", run: function(t) {
    C.openPage(t, "allowlist"); t.clearCalls()
    var add = function(value) { show(t, 2); t.click(C.named(t, "subnetField")); C.named(t, "subnetField").text = value; t.click(C.named(t, "subnetButton")) }
    add("192.0.2.0/24")
    t.check(C.asks(t) && t.shows("Remove overlapping subnets?") && t.shows("192.0.2.0/26, 192.0.2.64/26") && !t.shows("198.51.100.0/24, "), "no question that names the two")
    t.eq(C.dialog(t).selectedIndex, 0, "Cancel is not first")
    t.key(Qt.Key_Return); t.wait(300)
    t.eq([C.changes(t), subnets(t).length, C.named(t, "subnetField").text], [[], 3, "192.0.2.0/24"], "Cancel: commands, subnets, text")
    t.click(C.named(t, "subnetButton")); C.answer(t, "Remove")
    onList(t, ["subnet:198.51.100.0/24", "subnet:192.0.2.0/24"])
    t.eq([C.changes(t), C.named(t, "subnetField").text, C.named(t, "subnetField").activeFocus], [["nordvpn allowlist add subnet 192.0.2.0/24"], "", true], "Remove: commands, text, keyboard")
    C.pollSlowly(t); t.wait(1200); t.fake("allowlist add subnet 203.0.113.0/26"); t.clearCalls()
    add("203.0.113.0/24"); t.wait(700)
    t.eq([C.changes(t), subnets(t).indexOf("203.0.113.0/26") !== -1, C.asks(t)], [[], true, false], "one from a terminal: commands, still there, question")
    t.click(C.named(t, "subnetButton")); t.check(C.asks(t) && t.shows("203.0.113.0/26"), "the next press does not ask")
  } },
  { id: "SET-100", state: "off", vars: ["LAN=enabled"], title: "A private subnet with LAN discovery on asks to turn that off; the yes does it and keeps the text for Add", run: function(t) {
    C.openPage(t, "allowlist"); t.click(toggle(t, "Use allowlist")); t.wait(100); t.clearCalls()
    show(t, 2); t.click(C.named(t, "subnetField")); t.type("192.168.1.0/24"); t.key(Qt.Key_Return)
    t.check(C.asks(t) && t.shows("Private subnet can't be added while LAN discovery is on. Turn off LAN discovery?"), "no question")
    t.key(Qt.Key_Return); t.wait(200); t.eq([C.changes(t), setting(t, "LAN Discovery")], [[], "enabled"], "Cancel: commands, LAN discovery")
    t.click(C.named(t, "subnetButton")); C.answer(t, "Turn off")
    t.check(t.until(function() { return setting(t, "LAN Discovery") === "disabled" && C.named(t, "subnetButton").enabled }, 3000), "LAN discovery stays")
    t.eq([C.changes(t), C.named(t, "subnetField").text, C.named(t, "subnetField").activeFocus], [["nordvpn set lan-discovery off"], "192.168.1.0/24", true], "Turn off: commands, text, keyboard")
    t.key(Qt.Key_Return); onList(t, ["subnet:192.168.1.0/24"])
    C.openPage(t, "security"); click(t, "LAN discovery"); t.check(C.asks(t) && t.shows(ASK_LAN), "LAN discovery on asks nothing")
  } },
  { id: "SET-101", state: "off", vars: ["PORTS=22"], title: "A very large subnet asks first and names its addresses, and the panel warns until the next command", run: function(t) {
    var large = LARGE
    C.openPage(t, "allowlist"); show(t, 2); t.click(C.named(t, "subnetField")); t.type("11.0.0.0/8"); t.clearCalls()
    ;[Qt.Key_Return, Qt.Key_Escape].forEach(function(key) {
      t.key(Qt.Key_Return); t.wait(100)
      t.check(C.asks(t) && C.dialog(t).message === ASK_LARGE, "asks " + (C.asks(t) ? C.dialog(t).message : "nothing"))
      t.eq(C.dialog(t).selectedIndex, 0, "Cancel is not first")
      t.key(key); t.wait(200)
      t.eq([C.asks(t), C.changes(t), C.named(t, "subnetField").text, C.named(t, "subnetField").activeFocus], [false, [], "11.0.0.0/8", true], "no: question, commands, text, keyboard")
    })
    t.key(Qt.Key_Return); C.answer(t, "Add")
    onList(t, ["port:22/UDP|TCP", "subnet:11.0.0.0/8"]); t.check(t.shows(large), "no warning")
    t.eq(C.changes(t), ["nordvpn allowlist add subnet 11.0.0.0/8"], "yes: commands")
    t.type("203.0.113.0/24"); t.key(Qt.Key_Return); onList(t, ["port:22/UDP|TCP", "subnet:11.0.0.0/8", "subnet:203.0.113.0/24"]); t.check(!t.shows(large), "the warning stays")
    t.panel.activateSetting("defaults"); t.check(t.shows("Everything on your allowlist will be removed"), "Restore says nothing"); t.key(Qt.Key_Escape)
    show(t, 0); t.clearCalls(); t.click(toggle(t, "Use allowlist"))
    t.check(C.asks(t) && t.shows("Turn off allowlist? This will delete all your previously added ports, port ranges, and subnets"), "no question")
    t.key(Qt.Key_Return); t.wait(200); t.eq([C.changes(t), toggle(t, "Use allowlist").checked], [[], true], "Cancel: commands, switch")
    t.click(toggle(t, "Use allowlist")); C.answer(t, "Turn off"); onList(t, [])
    t.eq([C.changes(t), toggle(t, "Use allowlist").checked], [["nordvpn allowlist remove all"], false], "Turn off: commands, switch")
    t.panel.activateSetting("defaults"); t.check(!t.shows("Everything on your allowlist"), "Restore speaks of an empty allowlist")
  } },
  { id: "SET-119", state: "off", vars: ["SUBNETS=192.0.2.0/26 198.51.100.0/24 203.0.113.1/32 203.0.113.2/32 203.0.113.3/32 203.0.113.4/32 203.0.113.5/32"], title: "The whole internet over subnets of the list: one question names its addresses and what it deletes", run: function(t) {
    C.openPage(t, "allowlist"); show(t, 2); t.click(C.named(t, "subnetField")); t.type("192.0.2.1/0"); t.clearCalls(); t.key(Qt.Key_Return); t.wait(100)
    var text = C.asks(t) ? C.dialog(t).message : ""
    t.check(/^\u2066?0\.0\.0\.0 - 255\.255\.255\.255/.test(text) && text.indexOf("bypass the VPN and Kill Switch") !== -1 && text.indexOf("192.0.2.0/26, 198.51.100.0/24") !== -1 && / …\u00a0\(7\)$/.test(text), "question " + text)
    ;["Add", "Cancel"].forEach(function(name) {
      var b = C.answerButton(t, name), at = b.mapToItem(C.dialog(t), 0, 0)
      t.check(at.y >= 0 && at.y + b.height <= C.dialog(t).height && b.width > 0, name + " is outside: " + at.y + " + " + b.height + " of " + C.dialog(t).height)
    })
    var words = t.find(function(i) { return i.text === text && i.visible })
    t.check(words && !words.truncated && words.mapToItem(C.dialog(t), 0, 0).y >= 0, "the text is cut")
    C.answer(t, "Add"); onList(t, ["subnet:192.0.2.1/0"])
    t.eq(C.changes(t), ["nordvpn allowlist add subnet 192.0.2.1/0"], "commands")
  } },
  { id: "SET-102", state: "connected", vars: ["PORTS=53/TCP"], title: "Changes of the allowlist run one at a time; one from a terminal leaves a half-typed port alone", run: function(t) {
    C.openPage(t, "allowlist"); t.setVar("SET_SECONDS=0.5"); t.clearCalls()
    t.click(C.named(t, "portField")); t.type("53"); t.key(Qt.Key_Return)
    t.eq([t.vpn.saving("allowlist"), t.panel.settingOff("lan-discovery"), t.panel.settingOff("allowlist-subnet")], [true, true, true], "while it is saved")
    t.panel.activateSetting("port:53/TCP"); t.panel.activateSetting("lan-discovery")
    onList(t, ["port:53/UDP|TCP"]); t.wait(700); t.eq(C.changes(t), ["nordvpn allowlist add port 53 protocol UDP"], "commands")
    t.setVar("SET_SECONDS="); t.type("30"); t.fake("allowlist add port 22"); onList(t, ["port:22/UDP|TCP", "port:53/UDP|TCP"])
    t.eq([C.named(t, "portField").text, C.named(t, "portField").activeFocus], ["30", true], "text, keyboard")
    t.setVar("SET_FAIL=Something went wrong."); t.key(Qt.Key_Return); C.error(t, "Something went wrong.")
    t.eq([C.named(t, "portField").text, C.named(t, "portField").activeFocus], ["30", true], "refused: text, keyboard")
  } },
  { id: "SET-103", state: "off", title: "The protocols of a port by mouse; a list of 300 entries opens and scrolls to its last one", run: function(t) {
    C.openPage(t, "allowlist"); t.click(toggle(t, "Use allowlist")); t.wait(100); t.clearCalls()
    t.click(t.button("UDP")); C.named(t, "portField").text = "500"; t.click(C.named(t, "portButton")); onList(t, ["port:500/UDP"])
    t.eq(C.changes(t), ["nordvpn allowlist add port 500 protocol UDP"], "commands")
    var ports = []; for (var i = 1; i <= 300; i++) ports.push(String(i * 3))
    var before = Date.now(); t.setVar("PORTS=" + ports.join(" "))
    t.check(t.until(function() { return t.panel.settingIds.length === 303 }, 6000), "not read")
    t.check(Date.now() - before < 5000, "slow: " + (Date.now() - before) + " ms")
    show(t, 302); t.eq(t.panel.settingsFlick.rowAt(302).title, "900", "the last one")
  } },

  // What the reviews of #256 found: keys meant for a field, lists after a
  // failed read, and what the panel says of a change.
  { id: "SET-104", state: "connected", title: "Letters and digits on the row of a field that cannot be used are lost, and start no search", run: function(t) {
    function typed(what) {
      t.type("0xd1c2/f"); t.wait(300)
      t.eq([C.changes(t), t.panel.view, t.panel.settingsPage], [[], "settings", "security"], what + ": commands, tab, page")
    }
    C.settingCursor(t, "fwmark"); t.clearCalls()
    typed("with no Enter first")
    t.key(Qt.Key_Return); t.type("0xd"); C.silentOnce(t); t.clearCalls()
    t.eq([field(t).text, field(t).activeFocus, cursorId(t)], ["0xd", true, "fwmark"], "after no answer: text, keyboard, cursor")
    t.panel.keyCatcher.forceActiveFocus(); t.panel.cursorActive = false; typed("with a text that is not saved")
    t.key(Qt.Key_Escape); C.openPage(t, "security")
    C.settingCursor(t, "fwmark"); t.key(Qt.Key_Return); t.type("0xd")
    t.fake("set firewall off"); t.clearCalls()
    t.check(t.until(function() { return !field(t).enabled }, 3000), "still on"); t.wait(100); typed("with the firewall off")
    t.fake("set firewall on"); t.clearCalls()
    t.check(t.until(function() { return field(t).activeFocus }, 3000), "the keyboard is not back")
    t.type("1"); t.eq(field(t).text, "0xd1", "text")
    t.key(Qt.Key_Escape)
    t.fake("set firewall off"); t.until(function() { return !field(t).enabled }, 3000); t.fake("set firewall on"); t.until(function() { return field(t).enabled }, 3000); t.wait(100)
    t.check(!field(t).activeFocus, "a field that the user has left takes the keyboard")
  } },
  { id: "SET-105", state: "off", vars: ["SUBNETS=198.51.100.0/24"], title: "While an entry is saved the next one can be typed, and no digit leaves the page", run: function(t) {
    C.openPage(t, "allowlist"); t.setVar("SET_SECONDS=1.5"); t.clearCalls()
    t.panel.editSetting("allowlist-port"); t.type("53"); t.key(Qt.Key_Return); t.key(Qt.Key_Down); t.key(Qt.Key_Return)
    t.eq([cursorId(t), t.vpn.saving("allowlist"), C.named(t, "subnetField").activeFocus], ["allowlist-subnet", true, true], "cursor, saving, keyboard")
    t.type("192.0.2.0/24"); t.wait(100)
    t.eq([C.named(t, "subnetField").text, t.panel.view, t.panel.query], ["192.0.2.0/24", "settings", ""], "text, tab, search")
    t.until(function() { return !t.vpn.saving("allowlist") }, 5000); t.setVar("SET_SECONDS="); t.key(Qt.Key_Return)
    onList(t, ["port:53/UDP|TCP", "subnet:198.51.100.0/24", "subnet:192.0.2.0/24"])
  } },
  { id: "SET-106", state: "off", title: "Settings that are unread after a change: what depends on them takes no press until they are read, and then asks", run: function(t) {
    ;[["dns", "dns-add", "dns", "9.9.9.9", "protection", "nordvpn set dns 9.9.9.9", ASK_DNS], ["allowlist", "allowlist-subnet", "subnet", "192.168.1.0/24", "lan-discovery", "nordvpn allowlist add subnet 192.168.1.0/24", ASK_LAN]].forEach(function(one) {
      t.start("off", { vars: ["LAN=disabled"] })
      C.openPage(t, one[0]); t.key(Qt.Key_Down); t.key(Qt.Key_Return); t.wait(100)
      t.panel.editSetting(one[1]); t.type(one[3]); t.setVar("SET_SECONDS=0.6"); t.clearCalls(); t.key(Qt.Key_Return)
      t.check(C.called(t, one[5]), one[0] + ": not sent " + t.calls()); t.setVar("SETTINGS_FAIL=1"); t.wait(1500)
      at(t, one[4]); t.panel.activateSetting(one[4]); t.panel.activateSetting("defaults"); t.wait(300)
      t.eq([C.changes(t), t.panel.settingOff(one[4]), t.panel.settingOff("defaults"), C.asks(t)], [[one[5]], true, true, false], one[0] + " not read: commands, switch off, Restore off, question")
      t.setVar("SETTINGS_FAIL=")
      t.check(t.until(function() { return !t.panel.settingOff(one[4]) }, 3000), one[0] + ": still off")
      t.panel.activateSetting(one[4]); t.check(C.asks(t) && t.shows(one[6]), one[0] + ": asks nothing")
      t.key(Qt.Key_Escape)
    })
  } },
  { id: "SET-118", state: "connected", vars: ["ROUTING=disabled", "FIREWALL=disabled", "SETTINGS_FAIL=1"], title: "Settings that cannot be read: no switch shows a value or takes a press, and the caption and the tooltip say so", run: function(t) {
    var unread = "NordVPN settings could not be read"
    function noValue(what) {
      C.openPage(t, "")
      C.settingsPages().forEach(function(page) {
        C.openPage(t, page); t.clearCalls()
        t.panel.settingIds.forEach(function(id, index) {
          var row = t.panel.settingsFlick.rowAt(index)
          if (row.kind === "switch") t.eq([row.unknown, row.controlItem.text], [true, "—"], what + ", " + id + ": control")
          if (id === "protocol") t.eq(selected(t), "", what + ": the protocol that is lit")
          if (id === "notify") t.eq(row.description, "NordVPN alerts on connect and disconnect", what + ": the line of Notifications")
          if (["button", "entry", "opens"].indexOf(row.kind) !== -1) t.eq(row.controlItem.enabled, !t.panel.settingOff(id), what + ", " + id + ": can be pressed")
          if (["switch", "field", "protocol", "entry"].indexOf(row.kind) === -1) return
          t.check(t.panel.settingOff(id), what + ", " + id + " is not off")
          t.panel.activateSetting(id)
        })
        t.wait(100); t.eq([C.changes(t), C.asks(t)], [[], false], what + ", " + page + ": commands, question")
      })
    }
    open(t); t.check(t.until(function() { return t.panel.mainCaption === unread }, 3000), "over the buttons: " + t.panel.mainCaption)
    t.check(t.panel.tooltip.indexOf("\n" + unread) !== -1, "tooltip " + t.panel.tooltip)
    var EMPTY = "\u{F0499}", LOCKED = "\u{F099D}"
    t.eq([t.panel.barGlyph, t.panel.urgentState, t.vpn.protectionUnknown], [EMPTY, false, true], "never read: shield, urgent, unknown")
    noValue("never read")
    t.setVar("SETTINGS_FAIL=")
    t.check(t.until(function() { return t.panel.mainCaption === "Routing is off: traffic is not in the VPN" }, 3000), "read: " + t.panel.mainCaption)
    C.openPage(t, "security")
    t.eq([toggle(t, "Firewall").checked, toggle(t, "Route traffic through the VPN").checked, t.panel.settingOff("firewall")], [false, false, false], "read: switches, off")
    t.setVar("SETTINGS_FAIL=1"); t.check(t.until(function() { return t.vpn.settingsUnread }, 3000), "the read did not fail")
    t.eq([t.panel.mainCaption, t.panel.urgentState], ["Routing is off: traffic is not in the VPN", true], "failed later: over the buttons, urgent")
    noValue("failed later")
    t.setVar("SETTINGS_FAIL="); t.setVar("ROUTING=enabled"); t.setVar("FIREWALL=enabled")
    t.check(t.until(function() { return t.panel.barGlyph === LOCKED && !t.panel.urgentState }, 3000), "all on and read: shield " + t.panel.barGlyph)
    t.setVar("SETTINGS_FAIL=1")
    t.check(t.until(function() { return t.panel.barGlyph === EMPTY }, 3000), "on at the last read, now unread: shield " + t.panel.barGlyph)
    // NordVPN stops and comes back: what it said before is no proof.
    t.setVar("SETTINGS_FAIL="); t.check(t.until(function() { return t.panel.barGlyph === LOCKED }, 3000), "read again")
    var claims = 0, seen = false
    function watch() { if (!t.vpn.problem && t.vpn.settingsOld && t.panel.barGlyph === LOCKED) claims += 1; if (t.vpn.problem) seen = true }
    t.panel.barGlyphChanged.connect(watch); t.vpn.problemChanged.connect(watch)
    t.vpn.answerLimitMs = 300; t.setVar("FROZEN=1"); t.check(t.until(function() { return seen }, 4000), "it still answers")
    t.eq(t.vpn.settingsOld, true, "the settings of before count"); t.vpn.answerLimitMs = 5000; t.setVar("FROZEN=")
    t.check(t.until(function() { return t.panel.barGlyph === LOCKED }, 6000), "back: shield " + t.panel.barGlyph)
    t.panel.barGlyphChanged.disconnect(watch); t.vpn.problemChanged.disconnect(watch)
    t.eq(claims, 0, "claimed protection before the settings were read")
  } },
  { id: "SET-108", state: "off", vars: ["LAN=enabled"], title: "The field keeps the keyboard while the command of the question runs, and digits typed then change nothing else", run: function(t) {
    C.openPage(t, "allowlist"); t.click(toggle(t, "Use allowlist")); t.wait(100); t.setVar("SET_SECONDS=1"); t.clearCalls()
    t.panel.editSetting("allowlist-subnet"); t.type("192.168.1.0/2"); t.key(Qt.Key_Return); t.key(Qt.Key_Right); t.key(Qt.Key_Return)
    t.eq([C.asks(t), C.named(t, "subnetField").activeFocus], [false, true], "question, keyboard")
    t.type("4"); t.wait(100)
    t.eq([t.panel.view, C.named(t, "subnetField").text], ["settings", "192.168.1.0/24"], "tab, text")
    t.until(function() { return !t.vpn.saving("lan-discovery") && !t.vpn.vpnSettings.lanDiscovery }, 4000); t.key(Qt.Key_Return)
    onList(t, ["subnet:192.168.1.0/24"])
  } },
  { id: "SET-109", state: "off", vars: ["SUBNETS=192.0.2.0/26"], title: "The question about covered subnets has Remove; Cancel and Esc give the field its keyboard and its text back", run: function(t) {
    C.openPage(t, "allowlist"); t.panel.editSetting("allowlist-subnet"); t.type("192.0.2.0/2"); t.type("4"); t.clearCalls()
    ;[Qt.Key_Return, Qt.Key_Escape].forEach(function(key) {
      t.key(Qt.Key_Return); t.check(C.asks(t) && C.dialog(t).confirmText === "Remove", "no question with Remove")
      t.key(key); t.wait(50)
      t.eq([C.named(t, "subnetField").activeFocus, C.named(t, "subnetField").text, C.named(t, "subnetField").selectedText, C.changes(t)], [true, "192.0.2.0/24", "", []], "keyboard, text, selected, commands")
    })
  } },
  { id: "SET-135", state: "off", vars: ["SUBNETS=10.0.0.0/8", "LAN=disabled"], title: "A field that goes off under a question does not get the keyboard back: the keys work on the page", run: function(t) {
    open(t); at(t, "fwmark"); t.panel.editSetting("fwmark"); t.type("0x7")
    t.panel.activateSetting("lan-discovery"); t.wait(50); t.check(C.asks(t), "no question")
    t.fake("set firewall off"); t.vpn.refresh()
    t.check(t.until(function() { return !field(t).enabled }, 3000), "the field is on")
    t.key(Qt.Key_Escape); t.wait(50)
    t.eq([C.asks(t), C.dialog(t).activeFocus], [false, false], "question, its keyboard")
    var before = cursorId(t); t.key(Qt.Key_Up)
    t.check(cursorId(t) !== before, "an arrow does nothing on " + before)
    t.key(Qt.Key_Escape); t.eq(t.panel.settingsPage, "", "page after Esc")
    t.key(Qt.Key_Escape); t.eq(t.panel.opened, false, "open after another Esc")
  } },
  { id: "SET-136", state: "off", vars: ["SUBNETS=10.0.0.0/8", "LAN=disabled", "DNS=1.1.1.1"], title: "The question before a switch deletes something ends when that is deleted in a terminal, and nothing runs", run: function(t) {
    open(t)
    ;[["lan-discovery", ASK_LAN, "allowlist remove all"], ["protection", ASK_DNS, "set dns off"]].forEach(function(one) {
      at(t, one[0]); t.panel.activateSetting(one[0]); t.wait(50)
      t.check(C.asks(t) && t.shows(one[1]), one[0] + ": no question"); t.wait(1200)
      t.check(C.asks(t), one[0] + ": the question went by itself")
      t.fake(one[2]); t.vpn.refresh(); t.clearCalls()
      t.check(t.until(function() { return !C.asks(t) }, 3000), one[0] + ": still asks")
      t.eq(C.changes(t), [], one[0] + ": commands")
    })
  } },
  { id: "SET-137", state: "off", title: "A field that went off under the typing does not take the keyboard from the search when it is on again", run: function(t) {
    open(t); at(t, "fwmark"); t.panel.editSetting("fwmark"); t.type("0x7")
    t.fake("set firewall off"); t.vpn.refresh()
    t.check(t.until(function() { return !field(t).enabled }, 3000), "the field is on")
    t.click(t.panel.searchField); t.type("ger"); t.key(Qt.Key_Escape); t.wait(100)
    t.eq([t.panel.query, t.panel.settingsPage], ["", "security"], "query, page")
    t.fake("set firewall on"); t.vpn.refresh()
    t.check(t.until(function() { return field(t).enabled }, 3000), "the field is off"); t.wait(100)
    t.check(!field(t).activeFocus, "the field took the keyboard")
  } },
  { id: "SET-110", state: "off", vars: ["DNS=1.1.1.1", "PORTS=22"], title: "Deleting the only entry keeps a half-typed one: the field is off with its text, and the switch opens it again", run: function(t) {
    ;[["dns", "dns-add", "dnsField", "9.9.9", "dns:1.1.1.1", "Use custom DNS"], ["allowlist", "allowlist-port", "portField", "300", "port:22/UDP|TCP", "Use allowlist"]].forEach(function(one) {
      C.openPage(t, one[0]); t.panel.editSetting(one[1]); t.type(one[3])
      t.until(function() { return !t.panel.gate.swapped }, 1500); show(t, t.panel.settingIds.indexOf(one[4]))
      t.click(t.panel.settingsFlick.rowAt(t.panel.settingIds.indexOf(one[4])).controlItem)
      t.check(t.until(function() { return t.panel.entryIds.length === 0 && !C.named(t, one[2]).enabled }, 3000), one[0] + ": not deleted")
      t.eq(C.named(t, one[2]).text, one[3], one[0] + ": text")
      t.until(function() { return !t.panel.gate.swapped }, 1500); show(t, 0); t.click(toggle(t, one[5])); t.wait(150); t.type("1")
      t.eq([C.named(t, one[2]).activeFocus, C.named(t, one[2]).text], [true, one[3] + "1"], one[0] + ": on again, keyboard, text")
    })
  } },
  { id: "SET-113", state: "off", title: "An entry that the panel does not add, since a terminal was faster, is told of and its text stays", run: function(t) {
    var not = "Not added: NordVPN's settings have just been changed elsewhere. Check them and try again"
    ;[["dns", "dns-add", "9.9.9.9", "dnsField", ["DNS=1.1.1.1"], "set protection on", not], ["dns", "dns-add", "9.9.9.9", "dnsField", ["DNS=1.1.1.1"], "set dns 1.1.1.1 8.8.8.8 8.8.4.4", not],
      ["allowlist", "allowlist-subnet", "192.0.2.0/24", "subnetField", ["PORTS=22"], "allowlist add subnet 192.0.2.0/26", not], ["dns", "dns-add", "9.9.9.9", "dnsField", ["DNS=1.1.1.1"], "set dns 1.1.1.1 9.9.9.9", ""]].forEach(function(one) {
      t.start("off", { vars: one[4] }); C.openPage(t, one[0]); t.panel.editSetting(one[1]); t.type(one[2])
      C.pollSlowly(t); t.wait(1200); t.fake(one[5]); t.clearCalls(); t.key(Qt.Key_Return); t.wait(700)
      t.eq([C.changes(t), C.told(t), C.named(t, one[3]).text], [[], one[6], one[6] === "" ? "" : one[2]], one[5] + ": commands, over the map, text")
    })
    ;[["dns", "dns:1.1.1.1", "set dns off"], ["allowlist", "port:53/UDP|TCP", "allowlist remove all"], ["allowlist", "subnet:192.0.2.0/24", "allowlist remove all"]].forEach(function(one) {
      t.start("off", { vars: ["DNS=1.1.1.1", "PORTS=53", "SUBNETS=192.0.2.0/24"] }); C.openPage(t, one[0])
      C.pollSlowly(t); t.wait(1200); t.fake(one[2]); t.clearCalls()
      C.settingCursor(t, one[1]); t.key(Qt.Key_Delete)
      t.check(t.until(function() { return t.panel.settingIds.indexOf(one[1]) === -1 }, 3000), one[1] + " stays"); t.wait(300)
      t.eq([C.changes(t), C.told(t)], [[], ""], one[1] + " deleted: commands, over the map")
    })
  } },
  { id: "SET-114", state: "off", vars: ["PORTS=22", "DNS=9.9.9.9"], title: "The hints on an entry name Delete, and the protocol buttons are as high as the field and Add", run: function(t) {
    C.openPage(t, "allowlist")
    t.eq(C.hint(t), "↑↓ move · Enter toggle · ←→ protocol · Esc back", "at first")
    t.panel.gate.hover("content", { settingIndex: 3 }); t.eq(C.hint(t), "↑↓ move · Enter/Delete remove · Esc back", "on an entry")
    var high = C.named(t, "portField").height
    t.eq(["TCP+UDP", "TCP", "UDP"].map(function(p) { return t.button(p).height }).concat(C.named(t, "portButton").height), [high, high, high, high], "heights")
    C.openPage(t, "dns")
    t.panel.gate.hover("content", { settingIndex: 0 }); t.eq(C.hint(t), "↑↓ move · Enter toggle · Esc back", "on the switch of DNS")
    t.panel.gate.hover("content", { settingIndex: t.panel.settingRowIds.length }); t.eq(C.hint(t), "↑↓ move · Enter/Delete remove · Esc back", "on a server")
  } },
  { id: "SET-116", state: "off", vars: ["PORTS=22"], title: "A port typed while the one before is saved is a port of its own; a refused one stays", run: function(t) {
    C.openPage(t, "allowlist"); t.setVar("SET_SECONDS=1"); t.clearCalls()
    t.panel.editSetting("allowlist-port"); t.type("53"); t.key(Qt.Key_Return); t.wait(400); t.type("80")
    t.eq(C.named(t, "portField").text, "80", "text while saving")
    onList(t, ["port:22/UDP|TCP", "port:53/UDP|TCP"]); t.eq(C.named(t, "portField").text, "80", "text after it")
    t.key(Qt.Key_Return); onList(t, ["port:22/UDP|TCP", "port:53/UDP|TCP", "port:80/UDP|TCP"])
    t.type("90"); t.setVar("SETTINGS_FAIL=1"); t.key(Qt.Key_Return); t.wait(500); t.setVar("SETTINGS_FAIL=")
    t.until(function() { return !t.vpn.saving("allowlist") }, 4000)
    t.eq([C.named(t, "portField").text, C.named(t, "portField").selectedText], ["90", ""], "not sent: text, selected")
  } },
  { id: "SET-117", state: "connected", vars: ["DNS=192.168.1.1, 1.1.1.1"], title: "A private DNS address says that NordVPN blocks it, until the firewall is off or port 53 is on the allowlist", run: function(t) {
    var blocked = "NordVPN blocks home DNS with the VPN on"
    C.openPage(t, "dns")
    function wrong(server) { return t.panel.settingsFlick.rowAt(t.panel.settingIds.indexOf("dns:" + server)).wrong }
    function lines(want, what) {
      t.check(t.until(function() { return line(t, "dns:192.168.1.1") === want }, 3000), what + ": " + line(t, "dns:192.168.1.1"))
      t.eq([wrong("192.168.1.1"), line(t, "dns:1.1.1.1"), wrong("1.1.1.1")], [want !== "", "", false], what + ": color, the public server")
    }
    lines(blocked, "at first")
    t.fake("set firewall off"); lines("", "firewall off")
    t.fake("set firewall on"); lines(blocked, "firewall on")
    t.fake("allowlist add port 53"); lines("", "port 53")
    t.check(t.shows("Using third-party DNS may limit website availability. NordVPN's own DNS may answer in place of some servers, and then their filters do not work"), "note")
  } },
  { id: "SET-115", state: "connected", title: "The firewall goes off under the field of the mark: what is typed next does nothing", run: function(t) {
    C.settingCursor(t, "fwmark"); t.key(Qt.Key_Return)
    C.settingCursor(t, "arp-ignore"); t.fake("set firewall off"); t.clearCalls()
    t.check(t.until(function() { return !field(t).enabled }, 3000), "still on"); t.wait(100)
    t.type("0d1"); t.wait(300)
    t.eq([C.changes(t), t.panel.view, cursorId(t)], [[], "settings", "arp-ignore"], "commands, tab, cursor")
  } },

  // Auto-connect. The switch sends no place, as in NordVPN's app, and the
  // client never prints the one it has, so the line names none.
  { id: "SET-20", state: "off", settings: { favorites: [], recent: ["c:PL"], lastTarget: "c:PL" }, title: "Auto-connect on after Poland was used: no place is sent, and the line names none, off or on", run: function(t) {
    open(t); t.eq(autoLine(t), AUTO, "line, off")
    t.clearCalls(); click(t, "Auto-connect")
    t.check(t.until(function() { return toggle(t, "Auto-connect").checked }, 3000), "switch did not follow")
    t.eq([C.changes(t), autoLine(t)], [["nordvpn set autoconnect on"], AUTO], "commands, line")
  } },
  { id: "SET-21", state: "off", vars: ["AUTOCONNECT=enabled", "AUTOCONNECT_PLACE=de"], settings: { favorites: [], recent: ["c:PL"], lastTarget: "c:PL", autoConnectTarget: "c:PL" }, title: "A place of auto-connect set elsewhere is not named; off and then on again sends no place", run: function(t) {
    open(t); t.eq([toggle(t, "Auto-connect").checked, autoLine(t)], [true, AUTO], "switch, line")
    t.clearCalls(); click(t, "Auto-connect")
    t.check(t.until(function() { return !toggle(t, "Auto-connect").checked }, 3000), "off: switch did not follow")
    click(t, "Auto-connect")
    t.check(t.until(function() { return toggle(t, "Auto-connect").checked }, 3000), "on: switch did not follow")
    t.eq([C.changes(t), autoLine(t)], [["nordvpn set autoconnect off", "nordvpn set autoconnect on"], AUTO], "commands, line")
  } },
  { id: "SET-73", state: "connected", vars: ["AUTOCONNECT_PLACE=de"], title: "Auto-connect to is dimmed and opens nothing while the switch is off; with it on, it opens the list and runs nothing", run: function(t) {
    open(t)
    var row = C.placeRow(t)
    function looks() { return t.findAll(function(i) { return i.objectName === "rowTitle" && i.text === "Auto-connect to" && i.visible })[0].parent.parent.parent.opacity }
    t.clearCalls()
    t.click(row); C.settingCursor(t, "autoconnect-place"); t.key(Qt.Key_Return)
    t.eq([t.panel.picking, looks(), row.controlItem.enabled, row.description], [false, t.panel.metrics.offOpacity, false, ""], "off: open, opacity, arrow, line")
    t.fake("set autoconnect on de")
    t.check(t.until(function() { return looks() === 1 && row.controlItem.enabled }, 3000), "still dimmed")
    t.clearCalls()
    t.click(row)
    t.check(t.panel.picking, "did not open")
    t.eq(C.rowTitles(t).slice(0, 8), ["Fastest server", "# specialty", "Dedicated IP", "Double VPN", "Onion Over VPN", "Standard VPN Servers", "Dedicated Server", "# countries"], "rows")
    t.eq(C.placeSaid(t), C.NO_PLACE, "what it says")
    t.check(t.shows("Auto-connect to") && !t.shows("Favorites") && t.shows("Esc back"), "head, tabs, hints: " + t.texts())
    t.wait(300)
    t.eq(C.changes(t), [], "commands")
  } },
  { id: "SET-74", state: "connected", vars: PLACE_ON, title: "A press on a place for auto-connect sets that place and never connects; the list stays and says what was set", run: function(t) {
    C.openPlaces(t)
    ;[["Germany", "de", "Germany"], ["Onion Over VPN", "Onion_Over_VPN", "Onion Over VPN"], ["Berlin", "Germany Berlin", "Berlin, Germany"], ["Fastest server", "", "Fastest server"]].forEach(function(p) {
      if (p[0] === "Berlin") { C.cursorTo(t, "Germany"); t.key(Qt.Key_Right) }
      t.clearCalls(); C.clickRow(t, p[0])
      t.check(t.until(function() { return C.placeSaid(t)[0] !== "" }, 3000), p[0] + ": says nothing")
      t.eq([C.changes(t), C.placeSaid(t), t.panel.picking], [["nordvpn set autoconnect on" + (p[1] ? " " + p[1] : "")], [p[2], "Set to " + p[2], [p[0]]], true], p[0] + ": commands, what it says, open")
    })
    t.eq([t.vpn.connectionState, t.vpn.status.country, C.told(t), t.settings.lastTarget], ["connected", "Poland", "", undefined], "state, place, error, the last place")
  } },
  { id: "SET-75", state: "connected", vars: PLACE_ON, title: "The place that was set is named until the panel closes, and not at the next opening", run: function(t) {
    C.openPlaces(t); C.clickRow(t, "Sweden")
    t.check(t.until(function() { return C.placeSaid(t)[0] === "Sweden" }, 3000), "says " + C.placeSaid(t))
    t.key(Qt.Key_Escape)
    t.eq([t.panel.picking, C.placeRow(t).description], [false, "Set to Sweden"], "back in Settings")
    C.reopen(t)
    C.openPlaces(t)
    t.eq(C.placeSaid(t), C.NO_PLACE, "at the next opening")
    t.setVar("SET_SECONDS=1")
    C.clickRow(t, "France"); t.panel.close()
    t.check(t.vpn.busy && t.until(function() { return !t.vpn.busy }, 3000), "saved before the panel closed, or never")
    t.panel.open(); t.wait(150)
    t.eq([C.placeRow(t).description, t.panel.picking], [C.NO_PLACE[1], false], "saved after the panel closed: line, open")
  } },
  { id: "SET-76", state: "connected", vars: PLACE_ON, title: "The place that was set is no longer named once auto-connect goes off, gets another place or is restored elsewhere", run: function(t) {
    function sweden() {
      C.openPlaces(t); C.clickRow(t, "Sweden")
      t.check(t.until(function() { return C.placeSaid(t)[0] === "Sweden" }, 3000), "says " + C.placeSaid(t))
      t.wait(1200)
      t.eq(C.placeSaid(t)[0], "Sweden", "after the next poll")
    }
    sweden()
    t.fake("set autoconnect off")
    t.check(t.until(function() { return C.placeSaid(t)[0] === "" }, 3000), "off elsewhere: " + C.placeSaid(t))
    t.key(Qt.Key_Escape)
    click(t, "Auto-connect")
    t.check(t.until(function() { return C.placeRow(t).description === "Set to Fastest server" }, 3000), "the switch on: " + C.placeRow(t).description)
    sweden()
    t.setVar("SET_SECONDS=1")
    C.clickRow(t, "France")
    t.eq(C.placeSaid(t), C.NO_PLACE, "while the next one is saved")
    t.setVar("SET_SECONDS=")
    t.check(t.until(function() { return C.placeSaid(t)[0] === "France" }, 3000), "the next one: " + C.placeSaid(t))
    t.key(Qt.Key_Escape)
    t.panel.activateSetting("defaults"); C.answer(t, "Restore")
    t.check(t.until(function() { return !t.vpn.vpnSettings.autoConnect }, 3000), "defaults not back")
    t.eq(C.placeRow(t).description, "", "after the defaults, which turn auto-connect off")
  } },
  { id: "SET-77", state: "connected", vars: PLACE_ON, title: "A place that NordVPN refuses: its words over the map, no place named, and the list stays for another one", run: function(t) {
    C.openPlaces(t); C.clickRow(t, "Sweden")
    t.check(t.until(function() { return C.placeSaid(t)[0] === "Sweden" }, 3000), "says " + C.placeSaid(t))
    t.clearCalls(); C.clickRow(t, "Dedicated IP")
    C.error(t, "You don’t have a dedicated IP subscription. To get a personal IP address, continue in the browser.")
    t.eq([C.changes(t), C.placeSaid(t), t.panel.picking], [["nordvpn set autoconnect on Dedicated_IP"], C.NO_PLACE, true], "commands, what it says, open")
    C.clickRow(t, "Netherlands")
    t.check(t.until(function() { return C.placeSaid(t)[0] === "Netherlands" }, 3000), "says " + C.placeSaid(t))
    t.eq(C.told(t), "", "error")
  } },
  { id: "SET-78", state: "off", vars: PLACE_ON.concat(["CONNECT_SECONDS=4"]), title: "A place for auto-connect can be set while NordVPN connects, but not while another one is saved", run: function(t) {
    C.elsewhere(t, "connect se")
    C.connectStarted(t)
    C.openPlaces(t)
    function dim(title) { return t.row(title).placeOpacity }
    t.eq(dim("Double VPN"), 1, "opacity while it connects")
    t.setVar("SET_SECONDS=1"); t.clearCalls()
    C.clickRow(t, "Double VPN")
    t.eq(dim("Double VPN"), t.panel.metrics.offOpacity, "opacity while it is saved")
    C.clickRow(t, "Onion Over VPN")
    t.check(t.until(function() { return C.placeSaid(t)[0] === "Double VPN" && dim("Double VPN") === 1 }, 3000), "says " + C.placeSaid(t) + ", opacity after it " + dim("Double VPN"))
    t.eq([C.changes(t), t.vpn.connecting], [["nordvpn set autoconnect on Double_VPN"], true], "commands, connecting")
  } },
  { id: "SET-79", state: "connected", vars: PLACE_ON, title: "A search among the places for auto-connect: Enter sets the first result, Esc empties the search, then goes back", run: function(t) {
    C.openPlaces(t)
    t.type("ger"); t.clearCalls(); t.key(Qt.Key_Return)
    t.check(t.until(function() { return C.placeSaid(t)[0] === "Germany" }, 3000), "says " + C.placeSaid(t))
    t.eq([C.changes(t), t.panel.query, t.shows("Auto-connect to")], [["nordvpn set autoconnect on de"], "ger", true], "commands, query, head")
    t.key(Qt.Key_Escape)
    t.eq([t.panel.query, t.panel.picking], ["", true], "after Esc: query, open")
    t.key(Qt.Key_Escape)
    t.eq([t.panel.picking, t.panel.view, t.panel.opened], [false, "settings", true], "after a second Esc: open, tab, panel")
    ;[["the head", function() { t.click(C.named(t, "pageTitle")) }, "settings"],
      ["another tab", function() { C.ipc(t, "openView").openView("locations") }, "locations"],
      ["the same tab", function() { C.ipc(t, "openView").openView("settings") }, "settings"]].forEach(function(way) {
      C.openPlaces(t); t.type("ger"); t.clearCalls()
      way[1](); t.wait(150)
      t.eq([t.panel.picking, t.panel.query, t.panel.searchField.text, t.panel.view], [false, "", "", way[2]], way[0] + ": open, query, field, tab")
      t.key(Qt.Key_Return); t.wait(150)
      t.check(C.switches(t).length === 0, way[0] + ": Enter ran " + t.calls())
      if (t.panel.picking) t.key(Qt.Key_Escape)
    })
  } },
  { id: "SET-80", state: "connected", vars: PLACE_ON, title: "The place that was set is no longer named once another window has the keyboard, where it can be changed unseen", run: function(t) {
    C.openPlaces(t); C.clickRow(t, "Sweden")
    t.check(t.until(function() { return C.placeSaid(t)[0] === "Sweden" }, 3000), "says " + C.placeSaid(t))
    t.openWindow()
    t.eq(C.placeSaid(t), C.NO_PLACE, "after another window")
    t.setVar("SET_SECONDS=1"); C.clickRow(t, "Germany"); t.clearCalls()
    t.openWindow(function() { t.check(t.vpn.busy && t.until(function() { return !t.vpn.busy }, 3000), "saved before the window came, or never") })
    t.eq(C.placeSaid(t), C.NO_PLACE, "saved while another window had the keyboard")
    t.setVar("SET_SECONDS=")
    C.clickRow(t, "France")
    t.check(t.until(function() { return C.placeSaid(t)[0] === "France" }, 3000), "says " + C.placeSaid(t))
    t.type("po")
    t.eq(t.panel.query, "po", "query")
  } },
  // A server group opens there as on the Specialty tab.
  { id: "SET-122", state: "connected", vars: PLACE_ON, title: "A place in Double VPN for auto-connect, by mouse: the city, the country and the group are set and named in full", run: function(t) {
    C.openPlaces(t)
    function open(path) {
      t.click(C.chevronAt(t, path))
      t.until(function() { return !t.panel.gate.swapped }, 1500)
    }
    function press(title, args, said, line) {
      t.clearCalls(); C.clickRow(t, title)
      t.check(t.until(function() { return C.placeSaid(t)[0] !== "" }, 3000), title + ": says nothing")
      t.eq([C.changes(t), C.placeSaid(t)], [["nordvpn set autoconnect on " + args], [said, "Set to " + (line || said), [title]]], title + ": commands, what it says")
    }
    open("g:Double_VPN")
    press("Netherlands", "--group Double_VPN nl", C.DOUBLE + " Any country › Netherlands", "Double VPN · Any country › Netherlands")
    open("g:Double_VPN/g:Double_VPN:CA")
    press("Montreal", "--group Double_VPN Canada Montreal", C.DOUBLE + " United States › Montreal", "Double VPN · United States › Montreal, Canada")
    open("g:Double_VPN/g:Double_VPN:US")
    // Over the list there is no room for the country of this city.
    press("New York", "--group Double_VPN United_States New_York", C.DOUBLE + " Canada › New York", "Double VPN · Canada › New York, United States")
    t.key(Qt.Key_Escape); t.wait(100)
    t.eq([t.panel.picking, C.settingLine(t, C.placeRow(t))], [false, "Set to " + C.DOUBLE + " Canada › New York"], "back in Settings: open, line")
    C.openPlaces(t)
    press("Double VPN", "Double_VPN", "Double VPN")
    t.eq([t.vpn.connectionState, t.vpn.status.country, C.told(t), t.settings.lastTarget, t.panel.picking], ["connected", "Poland", "", undefined, true], "state, place, error, the last place, open")
  } },
  { id: "SET-123", state: "off", vars: PLACE_ON.concat(["PQ=disabled"]), title: "NordWhisper with auto-connect to Double VPN: NordVPN's sentence over the map, and both settings stay", run: function(t) {
    C.openPlaces(t); C.toggleRow(t, "Double VPN"); t.wait(100); C.clickRow(t, "Netherlands")
    t.check(t.until(function() { return C.placeSaid(t)[0] !== "" }, 3000), "says nothing")
    t.key(Qt.Key_Escape); t.clearCalls(); C.pickProtocol(t, "Whisper")
    C.error(t, "NordWhisper is not available with your current auto-connect settings. Set auto-connect to a different location or turn it off, then try again.")
    t.eq([C.changes(t), selected(t), C.placeRow(t).description], [["nordvpn set protocol nordwhisper"], "nordlynx", "Set to Double VPN · Any country › Netherlands"], "commands, protocol, line")
  } },
  { id: "SET-124", state: "off", vars: PLACE_ON.concat(["PROTOCOL=nordwhisper"]), title: "The places for auto-connect with NordWhisper: Obfuscated and not Double VPN, and no single server", run: function(t) {
    C.openPlaces(t)
    t.eq(t.panel.searchField.placeholderText, "Search places", "the empty search field")
    t.eq(t.panel.rows.filter(function(r) { return r.type === "group" }).map(function(r) { return [r.key, r.expandable] }), [["g:Obfuscated", true], ["g:Standard_VPN_Servers", false], ["g:Dedicated_Server", false]], "groups, those that open")
    t.type("germany")
    t.eq(C.rowPaths(t).slice(0, 3), ["c:DE", "# specialty", "g:Obfuscated:DE"], "germany")
    t.clearCalls(); C.clickRow(t, "Obfuscated › Germany")
    t.check(t.until(function() { return C.placeSaid(t)[0] === "Obfuscated › Germany" }, 3000), "says " + C.placeSaid(t))
    t.eq(C.changes(t), ["nordvpn set autoconnect on --group Obfuscated de"], "commands")
    ;["#318", "pl318", "Poland 318", "se-nl18"].forEach(function(name) {
      t.key(Qt.Key_Escape); t.type(name); t.clearCalls()
      t.check(t.shows("No place by that name"), name + " found " + C.rowPaths(t))
      t.key(Qt.Key_Return); t.wait(100)
      t.eq(C.changes(t), [], name + ": commands")
    })
  } },

  // Protocol
  { id: "SET-30", state: "off", title: "The protocol buttons have their names and tooltips, and the one in use is selected", run: function(t) {
    open(t)
    var group = C.protocols(t)
    t.eq(group ? group.options.map(function(o) { return o.label + ": " + o.tooltip }) : [], ["NordLynx: NordLynx: WireGuard, the fastest", "UDP: OpenVPN over UDP", "TCP: OpenVPN over TCP, for networks that block UDP", "Whisper: NordWhisper, for networks that block VPNs"], "buttons")
    t.eq(group ? group.value : "", "nordlynx", "selected")
  } },
  { id: "SET-34", state: "off", title: "Post-quantum on, click UDP, TCP or Whisper: refused, the panel says why, NordLynx and post-quantum stay", run: function(t) {
    open(t)
    ;[["UDP", "openvpn_udp"], ["TCP", "openvpn_tcp"], ["Whisper", "nordwhisper"]].forEach(function(p) {
      C.say(t, { error: "" }); t.clearCalls(); C.pickProtocol(t, p[0])
      C.error(t, PQ_ON)
      t.until(function() { return !t.vpn.busy }, 2000); t.wait(300)
      t.eq(C.changes(t), ["nordvpn set protocol " + p[1]], p[0] + ": commands")
      t.eq([selected(t), toggle(t, PQ).checked], ["nordlynx", true], p[0] + ": protocol, post-quantum")
    })
  } },
  { id: "SET-32", state: "connected", vars: ["PQ=disabled"], title: "Another protocol while connected asks first: Cancel and Esc change nothing, the yes reconnects to the same place", run: function(t) {
    open(t); t.clearCalls(); C.pickProtocol(t, "TCP")
    t.check(C.asks(t) && t.shows(ASK), "no dialog")
    t.eq([C.dialog(t).selectedIndex, C.dialog(t).confirmText, selected(t)], [0, "Reconnect now", "nordlynx"], "Cancel selected, the confirm button, the protocol")
    C.answer(t, "Cancel")
    C.pickProtocol(t, "TCP"); t.key(Qt.Key_Escape)
    t.check(!C.asks(t) && t.panel.opened, "dialog or panel")
    t.wait(500); t.eq(C.changes(t), [], "ran before the yes")
    C.pickProtocol(t, "TCP"); C.answer(t, "Reconnect now")
    t.check(!C.asks(t), "dialog still open")
    t.check(C.called(t, "nordvpn connect"), "no reconnect: " + t.calls())
    C.state(t, "connected")
    t.eq(C.changes(t), ["nordvpn set protocol openvpn_tcp", "nordvpn connect Poland Warsaw"], "commands")
    t.check(t.until(function() { return selected(t) === "openvpn_tcp" }, 3000), "protocol " + selected(t))
    t.eq([C.told(t), t.shows(RECONNECT)], ["", false], "error, note")
  } },
  { id: "SET-35", state: "off", vars: ["PQ=disabled"], title: "The reconnect for a new protocol goes to the same city, group, specialty server or fastest server", run: function(t) {
    open(t)
    ;[["t:US:New York", "connect United_States New_York", "TCP"], ["g:Double_VPN", "connect Double_VPN", "UDP"], ["g:Onion_Over_VPN", "connect Onion_Over_VPN", "TCP"], ["r", "connect", "UDP"]].forEach(function(p) {
      C.ipc(t, "connect").connect(p[0])
      t.check(C.called(t, "nordvpn " + p[1]) && C.state(t, "connected"), p[0] + ": not connected")
      t.clearCalls(); C.pickProtocol(t, p[2]); C.answer(t, "Reconnect now")
      t.check(C.called(t, "nordvpn connect") && C.state(t, "connected"), p[0] + ": no reconnect")
      t.eq(C.changes(t).slice(1), ["nordvpn " + p[1]], p[0] + ": reconnect")
      t.vpn.disconnect(); C.state(t, "disconnected")
    })
  } },
  { id: "SET-61", state: "double", vars: ["PQ=disabled"], settings: { favorites: [], recent: [], lastTarget: "c:DE" }, title: "A protocol without the group: the question says so, and the yes goes to the same place without it", run: function(t) {
    var without = "Reconnect to change protocol? Double VPN is not available with NordWhisper, so we'll reconnect you without it"
    open(t); t.clearCalls(); C.pickProtocol(t, "Whisper")
    t.check(t.shows(without), "question: " + JSON.stringify(t.texts().slice(0, 8)))
    C.answer(t, "Cancel"); t.wait(300)
    t.eq([C.changes(t), t.vpn.status.group], [[], "Double VPN"], "after Cancel")
    C.pickProtocol(t, "Whisper"); C.answer(t, "Reconnect now")
    t.check(C.called(t, "nordvpn connect") && C.state(t, "connected"), "no reconnect")
    t.eq(C.changes(t), ["nordvpn set protocol nordwhisper", "nordvpn connect Netherlands Amsterdam"], "commands")
    t.eq([C.told(t), t.vpn.status.city], ["", "Amsterdam"], "error, city")
    // The panel's own connect to a group is asked about in the same way.
    C.ipc(t, "connect").connect("g:Obfuscated")
    t.check(t.until(function() { return t.vpn.status.group === "Obfuscated" }, 4000), "not Obfuscated")
    C.pickProtocol(t, "NordLynx")
    t.check(t.shows("Reconnect to change protocol? Obfuscated is not available with NordLynx, so we'll reconnect you without it"), "Obfuscated: " + JSON.stringify(t.texts().slice(0, 8)))
  } },
  { id: "SET-125", state: "off", vars: ["PQ=disabled"], title: "A new protocol while connected to one server: back to it, or to its city when the server does not have it", run: function(t) {
    t.eq(C.ipc(t, "connect").connect("s:au1101"), "ok", "answer"); C.state(t, "connected")
    open(t); t.clearCalls(); C.pickProtocol(t, "TCP")
    t.check(t.shows(ASK), "question: " + JSON.stringify(t.texts().slice(0, 8)))
    C.answer(t, "Reconnect now")
    t.check(C.called(t, "nordvpn connect au1101") && C.state(t, "connected"), "no reconnect: " + t.calls())
    t.clearCalls(); C.pickProtocol(t, "Whisper")
    t.check(t.until(function() { return t.texts().map(C.plain).indexOf("Reconnect to change protocol? Australia #1101 is not available with NordWhisper, so we'll reconnect you to another server in the same city") !== -1 }, 1000), "question: " + JSON.stringify(t.texts().slice(0, 8)))
    C.answer(t, "Cancel"); t.wait(300)
    t.eq([C.changes(t), t.vpn.connectionState], [[], "connected"], "after Cancel")
    C.pickProtocol(t, "Whisper"); C.answer(t, "Reconnect now")
    t.check(C.called(t, "nordvpn connect") && C.state(t, "connected"), "no reconnect")
    t.eq([C.changes(t), C.told(t)], [["nordvpn set protocol nordwhisper", "nordvpn connect Australia Brisbane"], ""], "commands, error")
  } },
  { id: "SET-62", state: "off", vars: ["PQ=disabled"], title: "A protocol without the group, in a pause: Cancel leaves the pause, the yes ends it at the same place", run: function(t) {
    C.ipc(t, "connect").connect("g:Double_VPN"); C.state(t, "connected")
    t.vpn.pause("5m"); C.state(t, "paused")
    open(t); t.clearCalls(); C.pickProtocol(t, "Whisper")
    t.check(t.shows("Reconnect to change protocol? Double VPN is not available with NordWhisper, so we'll reconnect you without it"), "question: " + JSON.stringify(t.texts().slice(0, 8)))
    C.answer(t, "Cancel"); t.wait(300)
    t.eq([t.vpn.connectionState, C.changes(t)], ["paused", []], "after Cancel")
    C.pickProtocol(t, "Whisper"); C.answer(t, "Reconnect now")
    t.check(C.called(t, "nordvpn connect"), "no reconnect: " + t.calls())
    t.until(function() { return !t.vpn.busy }, 3000)
    C.state(t, "connected")
    t.eq([C.changes(t), C.told(t)], [["nordvpn set protocol nordwhisper", "nordvpn connect Netherlands Amsterdam"], ""], "commands, error")
  } },
  { id: "SET-36", state: "connected", title: "Connected or paused with post-quantum on, click UDP: refused with no question before, no reconnect, the VPN stays", run: function(t) {
    open(t)
    ;[["connected", "Reconnect"], ["paused", "Resume now"]].forEach(function(s) {
      if (s[0] === "paused") { t.vpn.pause("5m"); C.state(t, "paused") }
      t.clearCalls(); C.pickProtocol(t, "UDP")
      t.check(!C.asks(t), s[0] + ": a question")
      C.error(t, PQ_ON)
      t.wait(800)
      t.eq(C.changes(t), ["nordvpn set protocol openvpn_udp"], s[0] + ": commands")
      t.eq([t.vpn.connectionState, C.mainTexts(t)[0], selected(t), toggle(t, PQ).checked], [s[0], s[1], "nordlynx", true], "state, button, protocol, post-quantum")
    })
  } },
  { id: "SET-138", state: "connected", vars: ["SET_SECONDS=1"], title: "A protocol pressed while post-quantum off is being saved asks: NordVPN will take it", run: function(t) {
    open(t); click(t, PQ)
    t.check(t.vpn.saving("post-quantum") && t.vpn.vpnSettings.postQuantum, "saved already")
    C.pickProtocol(t, "UDP")
    t.check(C.asks(t) && t.shows(ASK), "no question")
  } },
  { id: "SET-37", state: "connected", vars: ["PQ=disabled", "AUTOCONNECT=enabled", "AUTOCONNECT_PLACE=Onion_Over_VPN"], title: "Auto-connect refuses the protocol: NordVPN's sentence whole over the map, no reconnect", run: function(t) {
    open(t); t.clearCalls(); C.pickProtocol(t, "Whisper"); C.answer(t, "Reconnect now")
    C.error(t, "NordWhisper is not available with your current auto-connect settings. Set auto-connect to a different location or turn it off, then try again.")
    t.wait(800)
    t.eq(C.changes(t), ["nordvpn set protocol nordwhisper"], "commands")
    t.eq([t.vpn.connectionState, selected(t)], ["connected", "nordlynx"], "state, protocol")
  } },
  { id: "SET-38", state: "off", vars: ["PQ=disabled"], title: "Paused, click TCP: asks too; Cancel leaves the pause, Reconnect now ends it at the same place", run: function(t) {
    C.ipc(t, "connect").connect("g:Double_VPN"); C.state(t, "connected")
    t.vpn.pause("5m"); C.state(t, "paused")
    open(t); t.clearCalls(); C.pickProtocol(t, "TCP")
    t.check(t.shows(ASK), "no dialog")
    t.key(Qt.Key_Return); t.wait(500)
    t.eq([t.vpn.connectionState, C.changes(t)], ["paused", []], "after Cancel")
    C.pickProtocol(t, "TCP"); t.key(Qt.Key_Right); t.key(Qt.Key_Return)
    t.check(C.called(t, "nordvpn connect") && C.state(t, "connected"), "not connected")
    t.eq(C.changes(t), ["nordvpn set protocol openvpn_tcp", "nordvpn connect Double_VPN"], "commands")
  } },
  { id: "SET-39", state: "connected", title: "Post-quantum off while connected or paused: the caption says to reconnect, until the reconnect", run: function(t) {
    function note() { return C.textItem(t, RECONNECT) }
    open(t); click(t, PQ)
    t.check(t.until(function() { return note() !== null }, 3000), "no note: " + C.hero(t))
    t.check(C.sameColor(note().color, t.panel.foreground) && !note().truncated, "color, or cut")
    t.until(function() { return !toggle(t, PQ).checked }, 3000)
    t.eq([t.vpn.connectionState, C.told(t), toggle(t, PQ).checked], ["connected", "", false], "state, error, switch")
    t.click(t.button("Reconnect"))
    t.check(C.called(t, "nordvpn connect"), "no reconnect")
    C.state(t, "connected")
    t.check(note() === null && C.hero(t).indexOf("Warsaw") !== -1, "still there: " + C.hero(t))
    t.vpn.pause("5m"); C.state(t, "paused"); click(t, PQ)
    t.check(t.until(function() { return note() !== null }, 3000), "paused, no note: " + C.hero(t))
  } },
  { id: "SET-55", state: "connected", vars: ["PQ=disabled"], title: "The protocol question does not survive the panel", run: function(t) {
    open(t); C.pickProtocol(t, "TCP")
    C.reopen(t)
    t.check(!C.asks(t), "dialog")
  } },
  { id: "SET-33", state: "off", title: "Click the protocol in use, off and connected: nothing runs, nothing asks", run: function(t) {
    ;["off", "connected"].forEach(function(s) {
      if (s !== "off") t.start(s)
      open(t); t.clearCalls(); C.pickProtocol(t, "NordLynx")
      t.wait(500)
      t.eq([C.changes(t), C.asks(t), C.told(t), selected(t)], [[], false, "", "nordlynx"], s + ": commands, dialog, error, protocol")
    })
  } },

  // Account
  { id: "SET-40", state: "off", title: "Account row: the email and Log out; Plan row: the subscription and Manage", run: function(t) {
    open(t); show(t, at(t, "plan"))
    var list = t.panel.settingsFlick
    t.eq([list.rowAt(at(t, "account")).description, list.rowAt(at(t, "plan")).description], ["someone@example.com", "Active until Aug 14, 2027"], "lines")
    t.check(t.button("Log out") && t.button("Manage"), "buttons")
    t.check(JSON.stringify(t.settings).indexOf("@") === -1, "the email was saved")
  } },
  { id: "SET-44", state: "off", vars: ["SUBSCRIPTION=Active %1 until %2"], title: "A subscription with %1 in its text shows as it is", run: function(t) {
    open(t); t.check(t.shows("Active %1 until %2"), "text " + t.vpn.subscription)
  } },
  { id: "SET-45", state: "off", title: "Settings uses the same slots and text inset as Locations", run: function(t) {
    C.setView(t, "locations")
    var title = t.find(function(i) { return i.objectName === "rowTitle" && i.text === "Fastest server" && i.visible })
    var titleX = title.mapToItem(null, 0, 0).x
    open(t)
    var list = t.panel.settingsFlick
    var metrics = t.panel.metrics
    C.settingsPages().forEach(function(page) {
      C.openPage(t, page)
      t.panel.settingIds.forEach(function(id, index) {
        var row = list.rowAt(index)
        t.check(row.glyph !== "" && row.glyph !== undefined, id + ": glyph")
        // A side between two pixels is blurred with rounded corners.
        if (row.kind === "button" || row.kind === "field") t.eq(row.controlItem.width % 1, 0, id + ": width of its control")
        // A field has a line of its own, and so has the note under two of them.
        var slots = { fwmark: 2, "dns-add": 3, "allowlist-port": 3, "allowlist-subnet": 2 }[id] || 1
        t.eq(row.height, slots * metrics.rowHeight + (slots - 1) * metrics.row, id + ": row height")
        t.eq(row.y, index === 0 ? 0 : list.rowAt(index - 1).y + list.rowAt(index - 1).height + metrics.row, id + ": row position")
      })
    })
    open(t)
    var firstTitle = t.find(function(i) { return i.objectName === "rowTitle" && i.text === "Kill Switch" && i.visible })
    t.eq(firstTitle.mapToItem(null, 0, 0).x, titleX, "title inset")
    t.eq([t.button("Log out").height, t.button("Manage").height], [t.button("UDP").height, t.button("UDP").height], "buttons at the end of a row: height")
    show(t, t.panel.settingIds.length - 1)
    for (var index = at(t, "general"); index <= at(t, "account-details"); index++) {
      var row = list.rowAt(index)
      var y = row.mapToItem(list, 0, 0).y
      t.check(y >= -0.01 && y + row.height <= list.height + 0.01, row.title + " is cut")
    }
    t.findAll(function(i) { return i.objectName === "rowDescription" && i.visible }).forEach(function(i) {
      t.check(i.lineCount === 1 && i.contentWidth <= i.width + 0.01, "description does not fit: " + i.text)
    })
  } },
  { id: "SET-46", state: "off", vars: ["SUBSCRIPTION=Active until Saturday, August 14, 2027 at noon"], title: "A long subscription gives Plan two whole slots", run: function(t) {
    open(t)
    var list = t.panel.settingsFlick
    show(t, t.panel.settingIds.length - 1)
    var row = list.rowAt(at(t, "plan"))
    t.eq(row.height, 2 * t.panel.metrics.rowHeight + t.panel.metrics.row, "row height")
    var y = row.mapToItem(list, 0, 0).y
    t.check(y >= -0.01 && y + row.height <= list.height + 0.01, "row is cut")
    var line = t.find(function(i) { return i.objectName === "rowDescription" && i.text === row.description })
    t.check(line && line.lineCount === 1 && line.contentWidth <= line.width + 0.01, "subscription does not fit")
    t.clearCalls(); t.click(t.button("Manage"))
    t.check(C.called(t, "open https://my.nordaccount.com/billing/my-subscriptions/"), "no subscriptions page: " + t.calls())
  } },
  { id: "SET-53", state: "off", vars: ["EMAIL=a.very.long.name.for.an.account@subdomain.example.com"], title: "A long email gives Account two whole slots, on one line", run: function(t) {
    open(t)
    var list = t.panel.settingsFlick
    show(t, at(t, "plan"))
    var row = list.rowAt(at(t, "account"))
    t.eq(row.height, 2 * t.panel.metrics.rowHeight + t.panel.metrics.row, "row height")
    var line = t.find(function(i) { return i.objectName === "rowDescription" && i.text === row.description })
    t.check(line && line.lineCount === 1 && line.contentWidth <= line.width + 0.01, "email does not fit")
    t.click(t.button("Log out"))
    t.check(C.asks(t), "no dialog")
  } },

  { id: "SET-128", state: "off", vars: ["DEDICATED_IP=Active until Aug 14, 2027"], title: "Account details has every other line of nordvpn account as NordVPN says it, and none of it is saved", run: function(t) {
    open(t); t.eq(t.panel.settingIds[t.panel.settingIds.length - 1], "account-details", "last row")
    click2(t, "account-details"); t.wait(100)
    t.eq([t.panel.settingsPage, C.pageHead(t).text, Math.round(t.panel.settingsFlick.contentY)], ["account-details", "Account details", 0], "page, head, scroll")
    t.eq(details(t), [["Account created", "Jan 3, 2020"], ["Dedicated IP", "Active until Aug 14, 2027"], ["Dedicated Server", "Inactive"], ["Multi-factor authentication (MFA)", "Turned on"],
      ["Terms of Service", "my.nordaccount.com"], ["Auto-renewal terms", "my.nordaccount.com"], ["Privacy Policy", "my.nordaccount.com"]], "rows")
    t.check(!/2020|2027|Turned on/.test(JSON.stringify(t.settings)), "saved: " + JSON.stringify(t.settings))
  } },
  { id: "SET-129", state: "off", vars: ["CREATED=", "DEDICATED_IP=", "DEDICATED_SERVER=", "MFA=unknown"], title: "Account details: a line that NordVPN leaves out is a dash; a change shows with the next read, and a logout forgets all", run: function(t) {
    at(t, "mfa")
    t.eq(details(t).slice(0, 4).map(function(row) { return row[1] }), ["—", "—", "—", "unknown"], "lines")
    t.setVar("MFA=Turned off")
    t.check(t.until(function() { return details(t)[3][1] === "Turned off" }, 4000), "MFA " + details(t)[3])
    t.fake("logout")
    t.check(t.until(function() { return t.vpn.loggedIn === false }, 4000), "still logged in")
    t.eq(t.vpn.accountDetails, {}, "after the logout")
  } },
  { id: "SET-130", state: "connected", vars: ["SETTINGS_FAIL=1"], title: "The legal documents open in the browser and close the panel, also while the settings cannot be read", run: function(t) {
    ;[["terms", "terms-of-service/"], ["renewal", "terms-of-service/subscription/"], ["privacy", "privacy-policy/"]].forEach(function(link) {
      if (!t.panel.opened) { t.panel.open(); t.wait(150) }
      show(t, at(t, link[0])); t.clearCalls()
      t.click(t.find(function(i) { return i.text === "Open" && i.iconText !== undefined && i.visible && i.parent.parent === t.panel.settingsFlick.rowAt(at(t, link[0])) }))
      t.check(C.called(t, "open https://my.nordaccount.com/legal/" + link[1]), link[0] + ": " + t.calls())
      t.check(t.until(function() { return !t.panel.opened }, 2000), link[0] + ": the panel stayed open over the browser")
    })
    t.eq(C.changes(t), [], "commands")
  } },

  // Restore defaults
  { id: "SET-47", state: "off", title: "Restore defaults row: its line and Restore, which asks first", run: function(t) {
    open(t); t.clearCalls(); show(t, at(t, "defaults"))
    t.check(t.shows("Default settings") && t.shows("Kill Switch and your login do not change"), "row texts")
    t.click(t.button("Restore"))
    t.check(C.asks(t) && t.shows("Restore NordVPN's default settings? Kill Switch stays as it is, and you stay logged in"), "no dialog")
    t.eq([C.dialog(t).selectedIndex, C.dialog(t).confirmText], [0, "Restore"], "Cancel selected, the confirm button")
    t.check(C.notCalled(t, "nordvpn set defaults"), "it ran")
  } },
  { id: "SET-48", state: "connected", vars: ["KILLSWITCH=enabled", "PROTOCOL=openvpn_tcp", "AUTOCONNECT=enabled", "LAN=enabled", "PROTECTION=enabled", "PQ=disabled", "ROUTING=disabled", "ARP_IGNORE=disabled"],
    title: "Restore by keys: Enter at once cancels; → and Enter run set defaults, the switches show the defaults, Kill Switch stays", run: function(t) {
    C.settingCursor(t, "defaults"); t.clearCalls()
    t.key(Qt.Key_Return); t.key(Qt.Key_Return)
    t.check(!C.asks(t) && C.notCalled(t, "nordvpn set defaults"), "Enter at once ran it, or the dialog stayed")
    t.key(Qt.Key_Return); t.key(Qt.Key_Right); t.key(Qt.Key_Return)
    t.check(C.called(t, "nordvpn set defaults") && t.calls().indexOf("nordvpn set defaults") !== -1, "not the plain command: " + t.calls())
    t.check(!C.asks(t), "dialog still open")
    t.check(t.until(function() { return t.vpn.vpnSettings.protocol === "nordlynx" && !toggle(t, "LAN discovery").checked }, 3000), "switches did not follow")
    t.eq(LABELS.map(function(l) { return toggle(t, l).checked }), [true, false, false, false, true, true, true, false, true, true, true, false], "values")
    C.state(t, "disconnected")
    t.eq(C.told(t), "", "error")
  } },
  { id: "SET-49", state: "off", vars: ["NOTIFY=disabled"], title: "Restore by mouse: the dialog's Restore runs it; its Cancel and Esc do not", run: function(t) {
    open(t); show(t, at(t, "defaults")); t.clearCalls()
    t.click(t.button("Restore")); C.answer(t, "Cancel")
    t.click(t.button("Restore")); t.key(Qt.Key_Escape)
    t.check(!C.asks(t) && t.panel.opened && C.notCalled(t, "nordvpn set defaults"), "dialog, panel, or it ran")
    t.click(t.button("Restore")); C.answer(t, "Restore")
    t.check(C.called(t, "nordvpn set defaults"), "calls " + t.calls())
    t.check(t.until(function() { return toggle(t, "Notifications").checked }, 3000), "Notifications did not follow")
  } },
  { id: "SET-50", state: "off", vars: ["SET_FAIL=Something went wrong."], title: "A failed restore shows the client's error, urgent", run: function(t) {
    C.settingCursor(t, "defaults")
    t.key(Qt.Key_Return); t.key(Qt.Key_Right); t.key(Qt.Key_Return)
    C.warned(t, "Something went wrong.")
  } },
  { id: "SET-63", state: "off", title: "A question that opens under a resting pointer keeps Cancel selected, so two Enters change nothing", run: function(t) {
    C.settingCursor(t, "defaults")
    t.key(Qt.Key_Return)
    var restore = C.answerButton(t, "Restore")
    t.hover(restore)
    t.eq(C.dialog(t).selectedIndex, 1, "under a moved pointer")
    t.key(Qt.Key_Escape)
    t.clearCalls()
    t.key(Qt.Key_Return); t.wait(200)
    t.eq([C.asks(t), C.dialog(t).selectedIndex], [true, 0], "the question, its button")
    t.key(Qt.Key_Right)
    t.eq(C.dialog(t).selectedIndex, 1, "the arrow under a resting pointer")
    t.key(Qt.Key_Left); t.key(Qt.Key_Return)
    t.check(!C.asks(t) && C.notCalled(t, "nordvpn set defaults"), "the question stayed, or it ran")
  } },
  { id: "SET-132", state: "off", title: "A question covers the whole card: a press on the Support box in the padding, or on the list's scrollbar, only cancels it", run: function(t) {
    open(t); t.clearCalls()
    var card = C.named(t, "lookPanelCard"), list = t.panel.settingsFlick
    var bar = t.find(function(i) { return i.parent === list && i.minimumSize !== undefined && i.policy !== undefined })
    ;[["Support", card, card.width - 40, 10], ["the scrollbar", bar, bar.width - 2, bar.height - 4]].forEach(function(press) {
      t.panel.activateSetting("account"); t.until(function() { return !t.panel.gate.swapped }, 1500)
      t.clickAt(press[1], press[2], press[3]); t.wait(100)
      t.eq([C.asks(t), t.panel.opened, list.contentY], [false, true, 0], press[0] + ": question, panel, scrolled")
    })
    t.check(C.notCalled(t, "open ") && C.changes(t).length === 0, "calls " + t.calls())
  } },
  { id: "SET-133", state: "off", vars: ["PROTOCOL=openvpn_tcp", "PQ=disabled"], title: "The pointer on the title of Protocol is on the protocol in use, so Enter there changes nothing", run: function(t) {
    open(t); show(t, at(t, "protocol")); t.clearCalls()
    var title = C.textItem(t, "Protocol")
    t.hover(title); t.eq([cursorId(t), t.panel.protocolIndex], ["protocol", 2], "on the title")
    t.key(Qt.Key_Return); t.check(C.notCalled(t, "nordvpn set protocol"), "Enter ran " + t.calls())
    t.hover(t.button("UDP")); t.eq([cursorId(t), t.panel.protocolIndex], ["protocol", 1], "on a button")
    t.hover(title); t.eq(t.panel.protocolIndex, 2, "on the title again")
    show(t, at(t, "account-details"))
    ;["Manage", "Log out"].forEach(function(name, n) { t.hover(t.button(name)); t.eq(cursorId(t), ["plan", "account"][n], name) })
    t.hover(t.panel.settingsFlick.rowAt(at(t, "general")).controlItem); t.eq(cursorId(t), "general", "an arrow")
  } },
  { id: "SET-64", state: "off", vars: ["GROUP_LIST=Dedicated_IP Double_VPN Onion_Over_VPN Standard_VPN_Servers Dedicated_Server Extra_Group Last_Group"], title: "Settings and Specialty open at their first row, however far they were scrolled", run: function(t) {
    open(t); show(t, at(t, "plan"))
    C.setView(t, "specialty"); t.panel.locationList.positionViewAtEnd(); t.wait(100)
    t.check(t.panel.settingsFlick.contentY > 50 && t.panel.locationList.contentY > 20, "not scrolled")
    C.reopen(t)
    t.eq([Math.round(t.panel.settingsFlick.contentY), Math.round(t.panel.locationList.contentY)], [0, 0], "at the open")
  } },
  { id: "SET-68", state: "connected", vars: ["ROUTING=disabled", "FWMARK=0x77", "SET_SECONDS=1", "CONNECT_SECONDS=0"], title: "What a setting still needs is said at the next opening when it was saved after the close, and not again after that", run: function(t) {
    var again = "If the internet does not come back, reconnect"
    function elsewhere(place, flag) {
      t.fake("connect " + place)
      t.check(t.until(function() { return C.hero(t).indexOf(flag) === 0 }, 3000), "the connect to " + place + " was not seen: " + C.hero(t))
    }
    open(t); click(t, "Route traffic through the VPN"); t.panel.close()
    t.check(t.vpn.busy && t.until(function() { return !t.vpn.busy }, 3000), "saved before the panel closed, or never")
    t.setVar("SET_SECONDS=0"); t.wait(300); t.panel.open(); t.wait(1300)
    t.eq(C.told(t), again, "at the next opening")
    C.reopen(t)
    t.eq(C.told(t), "", "at the one after it")
    open(t); click(t, PQ)
    t.check(t.until(function() { return t.panel.mainCaption === RECONNECT }, 3000), "over the buttons: " + t.panel.mainCaption)
    t.wait(1300); t.eq(t.panel.mainCaption, RECONNECT, "over the buttons, a poll later")
    elsewhere("de", "🇩🇪 "); t.check(t.panel.mainCaption !== RECONNECT, "over the buttons after another connect")
    t.setVar("CONNECT_FAIL=No."); t.vpn.connectTo({ kind: "recommended" }); C.error(t, "No."); t.wait(1300)
    t.setVar("CONNECT_FAIL="); elsewhere("se", "🇸🇪 "); t.eq(C.told(t), "No.", "the error after another connect")
    t.panel.activateSetting("defaults"); C.answer(t, "Restore")
    t.check(t.until(function() { return C.told(t) === RESTART }, 3000), "after Restore: " + C.told(t))
    t.clearCalls(); t.panel.activateSetting("defaults"); C.answer(t, "Restore"); t.check(C.called(t, "nordvpn set defaults"), "not run again")
    t.wait(1200); t.eq(C.told(t), "", "after Restore with the same mark")
  } },
  { id: "SET-69", state: "connected", vars: ["PQ=disabled", "CONNECT_SECONDS=2"], title: "A connect elsewhere during the question about a protocol: no yes until it has ended, then to the new place", run: function(t) {
    open(t); C.pickProtocol(t, "TCP")
    t.eq(C.dialog(t).message, ASK, "question")
    C.elsewhere(t, "connect se")
    C.connectStarted(t)
    t.eq(C.dialog(t).message, "Connecting…", "question while it connects")
    t.clearCalls()
    C.answer(t, "Reconnect now")
    t.eq([C.asks(t), C.changes(t), t.vpn.connecting], [true, [], true], "question open, commands, connecting")
    t.check(t.until(function() { return t.vpn.connected }, 5000), "not connected")
    t.eq(C.dialog(t).message, ASK, "question after it")
    C.answer(t, "Reconnect now")
    t.check(t.until(function() { return C.changes(t).length === 2 }, 3000), "commands " + C.changes(t))
    t.eq([C.asks(t), C.changes(t)], [false, ["nordvpn set protocol openvpn_tcp", "nordvpn connect Sweden Stockholm"]], "question open, commands")
  } },
  { id: "SET-71", state: "connected", vars: ["PQ=disabled"], title: "The question about a protocol goes when the VPN goes off or the protocol changes elsewhere; nothing runs", run: function(t) {
    function goes(what, change) {
      open(t); C.pickProtocol(t, "TCP")
      t.eq(C.dialog(t).message, ASK, what + ": question")
      t.clearCalls()
      change()
      t.check(t.until(function() { return !C.asks(t) }, 9000), what + ": the question stayed")
      t.wait(300)
    }
    goes("disconnect", function() { t.fake("disconnect") })
    t.eq([t.vpn.connectionState, C.changes(t)], ["disconnected", ["nordvpn disconnect"]], "disconnect: state, commands")
    ;["openvpn_tcp", "openvpn_udp"].forEach(function(protocol) {
      t.start("connected", { vars: ["PQ=disabled"] })
      goes(protocol, function() { t.fake("set protocol " + protocol) })
      t.eq([selected(t), C.changes(t)], [protocol, ["nordvpn set protocol " + protocol]], protocol + ": the setting, commands")
    })
    t.start("paused", { vars: ["PQ=disabled", "PAUSE_LEFT=4", "CONNECT_FAIL_LATE=no"] })
    goes("pause", function() {})
    t.eq([t.vpn.connectionState, C.told(t), C.changes(t)], ["disconnected", C.NOT_BACK, []], "the end of the pause: state, over the map, commands")
  } },

  // In the real bar, by hand (`bar`: the steps; tests/README.md)
  { id: "SET-120", p: 1, bar: "Connected, the firewall on. On Security and privacy turn Route traffic through the VPN off, ask a site for your address (`curl https://1.1.1.1/cdn-cgi/trace`), close the panel and look at the shield and its tooltip. Turn the firewall off and do the same. Pause, then resume. Turn both on again",
    expected: "With the firewall on no site opens, and the line over the buttons and the tooltip say `Routing is off: no internet`. With it off sites see the real address, and both say `Routing is off: traffic is not in the VPN`. The shield is urgent both times, on every monitor, and not in the pause. With both on the traffic goes through the VPN again",
    why: "where the traffic goes is decided by the real client's routes and firewall rules" },
  { id: "SET-121", p: 2, bar: "The VPN off and NordVPN's servers out of reach (the `nft` lines of MON-15). Connect to the United Kingdom and, while it connects, add a port on the page of the allowlist or a server on the page of custom DNS. Then make the servers reachable again (`sudo nft delete table inet t`). Do it once more and press `Cancel` in the place of that",
    expected: "The fields are dimmed until the connect ends. Then the entry is in the panel and in `nordvpn settings`, once, and the VPN is connected (after `Cancel` it is off)",
    why: "how long the real daemon holds a change of a list behind a connect" },
  { id: "SET-26", p: 1, bar: "In Settings, Auto-connect on and Auto-connect to Poland; reboot",
    why: "it needs a reboot and the real client's daemon connecting at startup",
    expected: "The client connects to Poland at startup; the bar icon shows it" }
]
