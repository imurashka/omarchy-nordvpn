.pragma library
.import "common.js" as C

// The bar icon, its clicks and tooltip, and the IPC calls
// (`omarchy-shell imurashka.nordvpn <call> [argument]`; a call that answers
// prints its answer). The glyphs are in Labels.barGlyph. The bar cases run
// with the panel closed, as the icon is used.

var ON = "\u{F099D}", OFF = "\u{F099C}", CONNECTING = "\u{F11A2}", PAUSED = "\u{F199B}"
var BLOCKING = "\u{F0ECC}", DAEMON = "\u{F0ADD}", NO_ACCESS = "\u{F0BC5}", SILENT = "\u{F0ECD}"
var QUICK_POLL = { favorites: [], recent: [], refreshIntervalSec: 3 }
var CLOSED = { settings: { favorites: [], recent: ["c:PL"], lastTarget: "c:PL" }, closed: true }

function icon(t) { return t.find(function(i) { return i.active !== undefined && i.tooltipText !== undefined }) }

// The glyph the icon paints, and whether it paints it in the bar's
// foreground or in the urgent color.
function glyph(t) {
  var out = null
  ;(function walk(item) {
    for (var i = 0; !out && i < item.children.length; i++) {
      var k = item.children[i]
      if (k.paintedSize !== undefined && k.debugBounds !== undefined && k.visible) out = k
      else walk(k)
    }
  })(icon(t))
  return out
}
function look(t) {
  var g = glyph(t), bar = t.panel.bar
  return [g.text, C.sameColor(g.color, bar.urgent) ? "urgent" : C.sameColor(g.color, bar.foreground) ? "foreground" : String(g.color)]
}

function hoverText(t) {
  // The pointer may rest on the icon since before the state was read: hover anew.
  t.move(icon(t), -20, -20)
  t.until(function() { return t.tooltip === "" }, 1000)
  t.hover(icon(t))
  t.until(function() { return t.tooltip !== "" }, 1000)
  return t.tooltip
}

function glyphIs(t, text, ms) { return t.until(function() { return icon(t).text === text }, ms || 5000) }

// The panel opens and closes as the shell's Panel does; a wait for it to settle.
function opened(t, want) { return t.until(function() { return t.panel.opened === want }, 2000) }

function ipcOut(t, name, arg) { var ipc = C.ipc(t, name); return arg === undefined ? ipc[name]() : ipc[name](arg) }

var cases = [
  // The bar icon
  { id: "BAR-01", state: "connected", closed: true, title: "Connected icon, in the bar's foreground", run: function(t) { t.eq(look(t), [ON, "foreground"], "glyph, color"); t.eq(icon(t).active, false, "urgent") } },
  { id: "BAR-02", state: "off", closed: true, title: "Off icon", run: function(t) { t.eq(look(t), [OFF, "foreground"], "glyph, color"); t.eq(icon(t).active, false, "urgent") } },
  { id: "BAR-03", state: "connecting", closed: true, title: "Connecting icon", run: function(t) { t.eq(look(t), [CONNECTING, "foreground"], "glyph, color") } },
  { id: "BAR-04", state: "paused", closed: true, title: "Paused icon", run: function(t) { t.eq(look(t), [PAUSED, "foreground"], "glyph, color") } },
  { id: "BAR-05", state: "blocked", closed: true, title: "Blocked icon, urgent", run: function(t) { t.eq(look(t), [BLOCKING, "urgent"], "glyph, color"); t.eq(icon(t).active, true, "urgent") } },
  { id: "BAR-06", state: "daemon-down", closed: true, title: "Daemon-down icon, urgent", run: function(t) { t.eq(look(t), [DAEMON, "urgent"], "glyph, color"); t.eq(icon(t).active, true, "urgent") } },
  { id: "BAR-07", state: "no-access", closed: true, title: "No-access icon, urgent", run: function(t) { t.eq(look(t), [NO_ACCESS, "urgent"], "glyph, color"); t.eq(icon(t).active, true, "urgent") } },
  { id: "BAR-08", state: "off", installed: false, title: "Not installed: crossed shield, not urgent", run: function(t) { t.eq([icon(t).text, icon(t).active], [OFF, false], "glyph, urgent") } },
  { id: "BAR-09", state: "signed-out", title: "Logged out: crossed shield, not urgent", run: function(t) { t.eq([icon(t).text, icon(t).active], [OFF, false], "glyph, urgent") } },
  { id: "BAR-10", state: "connected", vars: ["KILLSWITCH=enabled"], title: "Connected with Kill Switch: connected shield", run: function(t) { t.eq([icon(t).text, icon(t).active], [ON, false], "glyph, urgent") } },

  // The tooltip
  { id: "BAR-11", state: "connected", closed: true, title: "Tooltip on hover in every state", run: function(t) {
    var seen = {}
    var states = [["connected", {}], ["off", {}], ["connecting", {}], ["paused", {}], ["blocked", {}], ["daemon-down", {}], ["no-access", {}], ["off", { installed: false }], ["signed-out", {}]]
    states.forEach(function(s, i) {
      if (i > 0) t.start(s[0], { closed: true, installed: s[1].installed })
      seen[s[0] + (s[1].installed === false ? " not installed" : "")] = hoverText(t)
    })
    t.check(/^Paused · 4:3\d left$/.test(seen.paused), "paused: " + seen.paused)
    delete seen.paused
    t.eq(seen, {
      connected: "NordVPN: Warsaw, Poland\npl282.nordvpn.com\nPost-quantum encryption", off: "Not secured", connecting: "Connecting…",
      blocked: "Kill Switch is blocking the internet", "daemon-down": "Service not running", "no-access": "No access to the service",
      "off not installed": "Not installed", "signed-out": "Logged out"
    }, "tooltips")
  } },
  { id: "BAR-30", state: "connected", settings: { favorites: [], recent: [], refreshIntervalSec: 3 }, closed: true, title: "NordVPN freezes: an urgent icon and tooltip that say so; a right click asks again and presses nothing", run: function(t) {
    t.vpn.answerLimitMs = 800
    t.setVar("FROZEN=1")
    t.check(glyphIs(t, SILENT), "icon " + icon(t).text)
    t.eq([look(t), hoverText(t)], [[SILENT, "urgent"], "NordVPN does not answer"], "glyph, color, tooltip")
    t.clearCalls()
    t.click(icon(t), Qt.RightButton)
    t.check(C.called(t, "nordvpn status", 1500), "does not ask")
    t.check(C.notCalled(t, "nordvpn connect") && C.notCalled(t, "nordvpn disconnect", 0), "pressed: " + JSON.stringify(t.calls()))
    t.setVar("FROZEN=")
    t.check(glyphIs(t, ON), "icon after: " + icon(t).text)
  } },
  { id: "BAR-31", state: "paused", vars: ["KILLSWITCH=enabled"], closed: true, title: "Paused with Kill Switch on: the paused icon, urgent, and both in the tooltip", run: function(t) {
    t.eq(look(t), [PAUSED, "urgent"], "glyph, color")
    t.check(/^Paused · 4:\d\d left\nKill Switch is blocking the internet$/.test(hoverText(t)), "tooltip " + hoverText(t))
  } },
  { id: "BAR-15", state: "off", title: "Tooltip after a connect through Fastest server", run: function(t) {
    t.click(t.button("Quick connect"))
    t.check(C.state(t, "connected"), "not connected")
    t.panel.close()
    t.check(opened(t, false), "panel still open")
    t.eq(hoverText(t), "NordVPN: Fastest server › Warsaw, Poland\npl318.nordvpn.com\nPost-quantum encryption", "tooltip")
  } },
  { id: "BAR-12", state: "double", closed: true, title: "Tooltip through Double VPN names the exit", run: function(t) {
    t.eq(hoverText(t), "NordVPN: Double VPN · United Kingdom › Amsterdam, Netherlands\nuk-nl10.nordvpn.com\nPost-quantum encryption", "tooltip")
  } },
  { id: "BAR-35", state: "connected", title: "The tooltip has the encryption of the connection, not of the settings: a change shows after the reconnect, and ECH with NordWhisper", run: function(t) {
    function lines() { return t.panel.tooltip.split("\n").slice(2) }
    t.eq(lines(), ["Post-quantum encryption"], "at first")
    t.fake("set post-quantum off"); t.vpn.refresh()
    t.check(t.until(function() { return !t.vpn.vpnSettings.postQuantum }, 3000), "the setting is not seen")
    t.eq(lines(), ["Post-quantum encryption"], "off in the settings, before a reconnect")
    t.fake("connect Poland"); t.vpn.refresh()
    t.check(t.until(function() { return lines().length === 0 }, 3000), "after the reconnect: " + lines())
    t.fake("set protocol nordwhisper"); t.fake("connect Poland"); t.vpn.refresh()
    t.check(t.until(function() { return lines().join() === "Encrypted Client Hello" }, 3000), "with NordWhisper: " + lines())
  } },

  // Polling with the panel closed
  { id: "BAR-13", state: "off", closed: true, title: "The icon follows a terminal connect and disconnect within 10 s", run: function(t) {
    t.fake("connect de")
    t.check(glyphIs(t, ON, 11500), "icon did not turn connected: " + icon(t).text)
    t.fake("disconnect")
    t.check(glyphIs(t, OFF, 11500), "icon did not turn off: " + icon(t).text)
  } },
  { id: "BAR-14", state: "off", settings: { refreshIntervalSec: 3 }, closed: true, title: "An interval of 3 s: the icon follows within 3 s", run: function(t) {
    t.wait(200)
    t.fake("connect de")
    t.check(glyphIs(t, ON, 3500), "icon did not turn connected within 3 s")
  } },
  // What was done without the panel, in a terminal or in NordVPN's app
  { id: "BAR-32", state: "connected", settings: QUICK_POLL, closed: true, title: "Kill Switch turned on in a terminal, then the VPN goes down: the closed shield says that the internet is blocked, and when it is not any more", run: function(t) {
    t.fake("set killswitch on")
    t.check(t.until(function() { return t.vpn.vpnSettings.killSwitch }, 5000), "Kill Switch not seen within one poll")
    t.eq(look(t), [ON, "foreground"], "connected: glyph, color")
    t.fake("disconnect")
    t.check(glyphIs(t, BLOCKING, 5000), "icon " + icon(t).text)
    t.eq([look(t), hoverText(t)], [[BLOCKING, "urgent"], "Kill Switch is blocking the internet"], "glyph, color, tooltip")
    t.fake("set killswitch off")
    t.check(glyphIs(t, OFF, 5000), "icon after: " + icon(t).text)
    t.eq([look(t), hoverText(t)], [[OFF, "foreground"], "Not secured"], "after: glyph, color, tooltip")
  } },
  { id: "BAR-33", state: "connected", settings: QUICK_POLL, closed: true, title: "A logout and a login in a terminal: the tooltip says Logged out, then Not secured", run: function(t) {
    // The VPN goes down first; NordVPN forgets the user about half a second later.
    t.setVar("STATUS=disconnected")
    t.check(t.until(function() { return t.vpn.connectionState === "disconnected" }, 5000), "the VPN still up")
    t.setVar("LOGIN=no")
    t.check(t.until(function() { return t.vpn.loggedIn === false }, 5000), "the logout not seen")
    t.eq(hoverText(t), "Logged out", "tooltip")
    t.setVar("LOGIN=yes")
    t.check(t.until(function() { return t.vpn.loggedIn === true }, 5000), "the login not seen")
    t.eq(hoverText(t), "Not secured", "tooltip after the login")
  } },

  // Clicks
  { id: "BAR-20", state: "connected", closed: true, title: "Left click opens the panel", run: function(t) {
    t.click(icon(t))
    t.check(opened(t, true), "panel not open")
  } },
  { id: "BAR-21", state: "connected", title: "Left click with the panel open closes it", run: function(t) {
    t.check(t.panel.opened, "panel not open at the start")
    t.click(icon(t))
    t.check(opened(t, false), "panel still open")
  } },
  { id: "BAR-22", state: "off", settings: CLOSED.settings, vars: ["CONNECT_SECONDS=1"], closed: true, title: "Right click when off is Quick connect, not the last place", run: function(t) {
    t.click(icon(t), Qt.RightButton)
    t.check(glyphIs(t, CONNECTING, 2000), "no connecting icon")
    t.check(glyphIs(t, ON, 5000), "no connected icon")
    t.eq([C.switches(t), t.panel.opened], [["nordvpn connect"], false], "commands, panel open")
  } },
  { id: "BAR-23", state: "connected", closed: true, title: "Right click when connected disconnects", run: function(t) {
    t.click(icon(t), Qt.RightButton)
    t.check(glyphIs(t, OFF), "icon not off")
    t.check(t.calls().indexOf("nordvpn disconnect") !== -1, "no disconnect")
  } },
  { id: "BAR-24", state: "off", settings: CLOSED.settings, vars: ["CONNECT_SECONDS=4"], closed: true, title: "Right click while connecting cancels the connect", run: function(t) {
    t.click(icon(t), Qt.RightButton)
    t.check(glyphIs(t, CONNECTING, 2000), "no connecting icon")
    t.click(icon(t), Qt.RightButton)
    t.check(glyphIs(t, OFF, 3000), "icon not off")
    t.check(t.sh("grep '^STATUS=' \"$FAKE_NORDVPN_DIR/state\"").trim() === "STATUS=disconnected", "the connect went on")
    t.wait(1500)
    t.eq(icon(t).text, OFF, "icon later")
  } },
  { id: "BAR-25", state: "connected", settings: { favorites: [], recent: ["c:DE"], lastTarget: "c:DE" }, closed: true, title: "Right click in a pause goes back to the paused place, as Resume now, not to the last place", run: function(t) {
    t.fake("pause 5m"); t.vpn.refresh()
    t.check(glyphIs(t, PAUSED), "icon not paused")
    t.clearCalls()
    t.click(icon(t), Qt.RightButton)
    t.check(glyphIs(t, ON), "icon not connected")
    t.eq([C.switches(t), t.panel.opened], [["nordvpn connect Poland Warsaw"], false], "commands, panel open")
  } },
  { id: "BAR-34", state: "double", vars: ["PQ=disabled"], closed: true, title: "Right click in a pause of Double VPN, after the protocol was changed to one without it: the panel opens with the question of Resume now, Enter is Cancel", run: function(t) {
    t.fake("set protocol nordwhisper"); t.fake("pause 5m"); t.vpn.refresh()
    t.check(glyphIs(t, PAUSED), "icon not paused")
    t.check(t.until(function() { return t.vpn.vpnSettings.protocol === "nordwhisper" }, 3000), "the protocol is not seen")
    t.clearCalls()
    t.click(icon(t), Qt.RightButton)
    t.check(opened(t, true), "panel not open")
    t.check(t.until(function() { return t.shows("Reconnect to change protocol? Double VPN is not available with NordWhisper, so we'll reconnect you without it") }, 1000), "no question")
    t.wait(200)
    t.key(Qt.Key_Return); t.wait(300)
    t.eq([t.panel.confirming, t.panel.opened, C.switches(t), t.vpn.connectionState], [false, true, [], "paused"], "after Enter: question, panel, commands, state")
    t.type("denmark"); t.wait(300)
    t.eq([t.panel.query, C.switches(t), t.vpn.connectionState], ["denmark", [], "paused"], "typed after it: query, commands, state")
    t.key(Qt.Key_Escape)
    // The panel is open now: the call asks there.
    t.eq(ipcOut(t, "connect", ""), "ok", "answer")
    t.check(t.until(function() { return t.panel.confirming }, 1000), "connect: no question")
    t.eq(C.switches(t), [], "commands")
  } },
  { id: "BAR-26", state: "blocked", settings: CLOSED.settings, closed: true, title: "Right click when blocked connects; the icon stops being urgent", run: function(t) {
    t.click(icon(t), Qt.RightButton)
    t.check(glyphIs(t, ON), "icon not connected")
    t.eq([look(t), icon(t).active], [[ON, "foreground"], false], "glyph, color, urgent")
    t.eq(C.switches(t), ["nordvpn connect"], "commands")
  } },
  { id: "BAR-28", state: "connected", closed: true, title: "Middle click reads the state, settings, groups and account again", run: function(t) {
    t.wait(300)
    t.clearCalls()
    t.click(icon(t), Qt.MiddleButton)
    t.check(C.called(t, "nordvpn status") && C.called(t, "nordvpn settings") && C.called(t, "nordvpn groups") && C.called(t, "nordvpn account"), "calls: " + JSON.stringify(t.calls()))
    t.check(C.notCalled(t, "nordvpn connect") && C.notCalled(t, "nordvpn disconnect", 0) && C.notCalled(t, "nordvpn set ", 0), "ran more: " + JSON.stringify(t.calls()))
    t.eq([t.panel.opened, icon(t).text], [false, ON], "panel, icon")
  } },

  // IPC
  { id: "IPC-01", state: "connected", closed: true, title: "toggle opens, toggle closes", run: function(t) {
    ipcOut(t, "toggle")
    t.check(opened(t, true), "not opened")
    ipcOut(t, "toggle")
    t.check(opened(t, false), "not closed")
  } },
  { id: "IPC-02", state: "connected", closed: true, title: "open, show, close, hide; twice changes nothing", run: function(t) {
    var seen = []
    ;[["open", true], ["open", true], ["close", false], ["close", false], ["show", true], ["show", true], ["hide", false], ["hide", false]].forEach(function(s) {
      ipcOut(t, s[0])
      t.wait(150)
      opened(t, s[1])
      seen.push(s[0] + " " + t.panel.opened)
    })
    t.eq(seen, ["open true", "open true", "close false", "close false", "show true", "show true", "hide false", "hide false"], "after each call")
  } },
  { id: "IPC-03", state: "off", closed: true, title: "connect c:DE: Germany, the first recent and the last place", run: function(t) {
    t.eq(ipcOut(t, "connect", "c:DE"), "ok", "answer")
    t.check(C.state(t, "connected"), "not connected")
    t.check(t.calls().indexOf("nordvpn connect de") !== -1, "calls: " + JSON.stringify(t.calls()))
    t.check(t.until(function() { return t.settings.lastTarget === "c:DE" }), "lastTarget " + t.settings.lastTarget)
    t.eq(t.settings.recent[0], "c:DE", "first recent")
  } },
  { id: "IPC-04", state: "off", closed: true, title: "connect t:US:New York", run: function(t) {
    t.eq(ipcOut(t, "connect", "t:US:New York"), "ok", "answer")
    t.check(C.called(t, "nordvpn connect United_States New_York"), "calls: " + JSON.stringify(t.calls()))
    t.check(C.state(t, "connected"), "not connected")
    t.eq(t.vpn.status.city, "New York", "city")
  } },
  { id: "IPC-05", state: "off", closed: true, title: "connect g:Double_VPN", run: function(t) {
    t.eq(ipcOut(t, "connect", "g:Double_VPN"), "ok", "answer")
    t.check(C.called(t, "nordvpn connect Double_VPN"), "calls: " + JSON.stringify(t.calls()))
    t.check(C.state(t, "connected"), "not connected")
    t.eq(t.vpn.status.group, "Double VPN", "group")
  } },
  { id: "IPC-06", state: "off", closed: true, title: "connect r: the fastest server", run: function(t) {
    t.eq(ipcOut(t, "connect", "r"), "ok", "answer")
    t.check(C.state(t, "connected"), "not connected")
    t.eq(t.calls().filter(function(c) { return c.indexOf("nordvpn connect") === 0 }), ["nordvpn connect"], "connect calls")
  } },
  { id: "IPC-07", state: "off", settings: { favorites: [], recent: ["c:SE"], lastTarget: "c:SE" }, closed: true, title: "connect with no key: Quick connect, not the last place; in a pause, Resume now", run: function(t) {
    C.connectsAgain(t, "nordvpn connect", function() { t.eq(ipcOut(t, "connect", ""), "ok", "answer") })
    t.fake("connect Germany Berlin"); t.vpn.refresh()
    t.check(t.until(function() { return t.vpn.status.city === "Berlin" }, 3000), "not in Berlin")
    t.fake("pause 5m"); t.vpn.refresh()
    t.check(C.state(t, "paused"), "not paused")
    C.connectsAgain(t, "nordvpn connect Germany Berlin", function() { t.eq(ipcOut(t, "connect", ""), "ok", "answer in a pause") })
  } },
  { id: "IPC-10", state: "connected", closed: true, title: "disconnect", run: function(t) {
    t.eq(ipcOut(t, "disconnect"), "ok", "answer")
    t.check(C.state(t, "disconnected"), "not off")
    t.check(t.calls().indexOf("nordvpn disconnect") !== -1, "no disconnect")
  } },
  { id: "IPC-11", state: "off", settings: CLOSED.settings, closed: true, title: "toggleVpn does what the right click does", run: function(t) {
    // off: Quick connect
    C.connectsAgain(t, "nordvpn connect", function() { t.eq(ipcOut(t, "toggleVpn"), "ok", "answer off") })
    // connected: disconnects
    t.clearCalls()
    t.eq(ipcOut(t, "toggleVpn"), "ok", "answer connected")
    t.check(C.state(t, "disconnected"), "connected: not off")
    // connecting: cancels
    t.setVar("CONNECT_SECONDS=4")
    ipcOut(t, "toggleVpn")
    t.check(C.connectStarted(t), "no connecting")
    t.eq(ipcOut(t, "toggleVpn"), "ok", "answer connecting")
    t.check(C.state(t, "disconnected", 3000), "connecting: not off")
    // paused before the panel started: Resume now, to the last place
    t.start("paused", CLOSED)
    t.eq(ipcOut(t, "toggleVpn"), "ok", "answer paused")
    t.check(C.called(t, "nordvpn connect pl"), "paused: no connect")
    t.check(C.state(t, "connected"), "paused: not connected")
  } },
  { id: "IPC-12", state: "connected", closed: true, title: "openView settings opens on the Settings tab", run: function(t) {
    t.eq(ipcOut(t, "openView", "settings"), "ok", "answer")
    t.check(opened(t, true), "not opened")
    t.check(t.until(function() { return t.panel.view === "settings" }), "view " + t.panel.view)
  } },
  { id: "IPC-13", state: "connected", closed: true, title: "openView specialty, locations, favorites", run: function(t) {
    var seen = []
    ;["specialty", "locations", "favorites"].forEach(function(v) {
      t.panel.close()
      opened(t, false)
      ipcOut(t, "openView", v)
      opened(t, true)
      t.until(function() { return t.panel.view === v })
      seen.push(v + " " + t.panel.opened + " " + t.panel.view)
    })
    t.eq(seen, ["specialty true specialty", "locations true locations", "favorites true favorites"], "after each call")
  } },
  { id: "IPC-14", state: "connected", closed: true, title: "openView foo: unknown view, the panel stays closed", run: function(t) {
    t.eq(ipcOut(t, "openView", "foo"), "unknown view", "answer")
    t.wait(300)
    t.eq(t.panel.opened, false, "opened")
  } },
  { id: "IPC-15", state: "off", closed: true, title: "status in off, connecting, connected, paused", run: function(t) {
    var out = [ipcOut(t, "status")]
    ;["connecting", "connected", "paused"].forEach(function(s) { t.start(s, { closed: true }); out.push(ipcOut(t, "status")) })
    t.eq(out, ["disconnected", "connecting", "connected", "paused"], "answers")
  } },
  { id: "IPC-17", state: "off", closed: true, vars: ["CONNECT_SECONDS=3"], title: "connect while it connects: NordVPN's own answer, and the first connect goes on", run: function(t) {
    ipcOut(t, "connect", "c:DE")
    t.check(C.connectStarted(t), "no connecting")
    t.eq(ipcOut(t, "connect", "c:SE"), "Connecting to NordVPN is already in progress.", "answer")
    t.check(C.state(t, "connected"), "not connected")
    t.eq(t.vpn.status.country, "Germany", "country")
  } },
  { id: "IPC-08", state: "off", title: "Unknown targets", run: function(t) {
    var ipc = C.ipc(t, "connect"); t.clearCalls()
    var out = ["c:XX", "t:DE:Atlantis", "x", "c:de", "s:Poland #318", "s:zz1", "p:XX:NL", "p:SE", "p:se:nl"].map(function(k) { return ipc.connect(k) })
    t.eq(out.filter(function(answer) { return answer !== "unknown target" }), [], "other answers")
    t.check(C.notCalled(t, "nordvpn connect"), "ran")
  } },
  { id: "IPC-09", state: "off", catalog: "none", title: "No catalog: a country key is unknown", run: function(t) {
    t.eq(C.ipc(t, "connect").connect("c:DE"), "unknown target", "answer")
  } },
  { id: "IPC-16", state: "daemon-down", title: "status in daemon-down and not installed", run: function(t) {
    var a = C.ipc(t, "status").status()
    t.start("off", { installed: false })
    t.eq([a, C.ipc(t, "status").status()], ["unknown", "unknown"], "answers")
  } },
  { id: "IPC-18", state: "connected", vars: ["FROZEN_SECONDS=0", "FROZEN=1"], closed: true, title: "NordVPN does not answer: status is unknown, toggleVpn says why and presses nothing", run: function(t) {
    t.check(glyphIs(t, SILENT), "icon " + icon(t).text)
    t.clearCalls()
    t.eq([ipcOut(t, "status"), ipcOut(t, "toggleVpn")], ["unknown", "NordVPN does not answer"], "answers")
    t.check(C.notCalled(t, "nordvpn connect") && C.notCalled(t, "nordvpn disconnect", 0), "pressed: " + JSON.stringify(t.calls()))
  } },
  { id: "IPC-19", state: "double", vars: ["PQ=disabled", "DNS=1.1.1.1"], title: "connect and toggleVpn in a pause over the question about DNS servers: the question about the protocol takes its place, with Cancel selected, and its yes reconnects and leaves the DNS servers", run: function(t) {
    t.fake("set protocol nordwhisper"); t.fake("pause 5m"); t.vpn.refresh()
    t.check(C.state(t, "paused") && t.until(function() { return t.vpn.vpnSettings.protocol === "nordwhisper" }, 3000), "not paused with NordWhisper")
    C.setView(t, "settings"); t.clearCalls()
    ;[["connect", ""], ["toggleVpn"]].forEach(function(call) {
      t.panel.activateSetting("protection"); t.wait(50)
      t.check(t.shows("Turn off custom DNS?"), call[0] + ": no question about DNS servers")
      t.key(Qt.Key_Right)
      t.eq(ipcOut(t, call[0], call[1]), "ok", call[0] + ": answer")
      t.check(t.until(function() { return t.shows("Double VPN is not available with NordWhisper") }, 1000), call[0] + ": no question about the protocol")
      t.eq([C.dialog(t).confirmText, C.dialog(t).selectedIndex], ["Reconnect now", 0], call[0] + ": the yes, the selected button")
      if (call[0] === "connect") t.key(Qt.Key_Return)
    })
    t.eq([t.panel.confirming, C.switches(t)], [true, []], "before the yes: question, commands")
    C.answer(t, "Reconnect now")
    t.check(C.called(t, "nordvpn connect Netherlands Amsterdam"), "no reconnect: " + t.calls())
    t.check(C.notCalled(t, "nordvpn set ") && /^DNS: 1\.1\.1\.1$/m.test(t.fake("settings")), "the DNS servers are gone: " + t.calls())
  } },
  { id: "IPC-20", state: "off", vars: ["DNS=1.1.1.1"], title: "openView over a question: the same tab leaves it and its keyboard alone; another tab ends it, and typing searches there", run: function(t) {
    C.setView(t, "settings"); t.panel.activateSetting("protection"); t.wait(50)
    t.clearCalls()
    t.eq(ipcOut(t, "openView", "settings"), "ok", "answer")
    t.wait(100); t.type("germany")
    t.eq([t.shows("Turn off custom DNS?"), t.panel.query], [true, ""], "the same tab: question, query")
    ipcOut(t, "openView", "locations"); t.wait(100)
    t.eq([t.shows("Turn off custom DNS?"), t.panel.view], [false, "locations"], "another tab: question, tab")
    t.type("germany"); t.eq(t.panel.query, "germany", "query")
    t.key(Qt.Key_Return)
    t.check(C.called(t, "nordvpn connect de") && C.notCalled(t, "nordvpn set "), "calls " + t.calls())
  } },
  { id: "IPC-21", state: "off", title: "openView during a search ends the search and shows the tab, also the one that the search started on; the keyboard is where that tab has it", run: function(t) {
    ;[["locations", "settings"], ["settings", "settings"], ["settings", "locations"], ["locations", "locations"]].forEach(function(way) {
      var said = way.join(" to ") + ": "
      C.setView(t, way[0]); t.type("ger"); t.wait(150)
      t.eq([t.panel.query, C.rowTitles(t)[0]], ["ger", "Germany"], said + "no search")
      t.eq(ipcOut(t, "openView", way[1]), "ok", said + "answer"); t.wait(150)
      t.eq([t.panel.view, t.panel.query, t.panel.searchField.text, t.shows("Kill Switch")], [way[1], "", "", way[1] === "settings"], said + "tab, query, field, the rows of Settings")
      t.eq(t.panel.searchField.activeFocus, way[1] !== "settings", said + "the search has the keyboard")
    })
  } },

  // In the real bar, by hand (`bar`: the steps; tests/README.md)
  { id: "BAR-29", p: 2, bar: "Move the widget to a left or right bar (`omarchy bar move imurashka.nordvpn --section ...` on a vertical bar); left click",
    expected: "The icon fits the bar; the panel opens beside it and fits on the screen",
    why: "Where the panel opens beside a vertical bar and whether it fits the screen is laid out by the real bar's layer-shell windows on a real monitor" }
]
