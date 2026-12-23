.pragma library
.import "common.js" as C

// The buttons under the map: what each does to the connection, what the
// client is asked (`nordvpn ...`), and what the panel shows while and after.

function press(t, text) { t.click(t.button(text)) }
function lengths(t, text) { t.click(t.find(function(i) { return i.text === text && i.selected !== undefined && i.visible && i.width > 0 })) }

var cases = [
  { id: "ACT-01", state: "off", vars: ["CONNECT_SECONDS=2"], title: "Quick connect", run: function(t) {
    t.clearCalls()
    press(t, "Quick connect")
    t.check(C.called(t, "nordvpn connect", 1500) && t.calls().indexOf("nordvpn connect") !== -1, "no plain connect: " + t.calls())
    t.until(function() { return t.vpn.connecting }, 1500)
    t.eq(C.hero(t), C.QUICK + " Connecting to Fastest server…", "head while connecting")
    t.eq(C.mainTexts(t), ["Cancel"], "button while connecting")
    C.state(t, "connected")
    t.check(C.hero(t).indexOf("🇵🇱 Warsaw · ") !== -1, "head after: " + C.hero(t))
  } },
  { id: "ACT-02", state: "off", title: "Quick connect is the last place, not a recent one", run: function(t) {
    press(t, "Quick connect")
    C.state(t, "connected")
    t.wait(200)
    t.eq(t.settings.lastTarget, "r", "lastTarget")
    t.check(t.settings.recent.indexOf("r") === -1, "recent lists r")
  } },
  { id: "ACT-03", state: "off", vars: ["CONNECT_SECONDS=3"], title: "Cancel stops a connect at once", run: function(t) {
    t.clearCalls()
    press(t, "Quick connect")
    t.check(C.connectStarted(t), "the connect did not start")
    press(t, "Cancel")
    t.check(t.until(function() { return t.vpn.connectionState === "disconnected" && !t.vpn.connecting }, 2500), "still " + t.vpn.connectionState + (t.vpn.connecting ? " connecting" : ""))
    t.wait(3200)
    t.eq(t.vpn.connectionState, "disconnected", "state once the connect would have ended")
    t.eq(t.calls().filter(function(c) { return /^nordvpn connect( |$)/.test(c) }), ["nordvpn connect"], "connect calls")
  } },
  { id: "ACT-04", state: "off", vars: ["CONNECT_SECONDS=6"], title: "No red error after a cancel", run: function(t) {
    press(t, "Quick connect")
    C.connectStarted(t)
    press(t, "Cancel")
    t.wait(800)
    t.eq(t.vpn.lastError, "", "error")
  } },
  { id: "ACT-05", state: "connected", title: "Disconnect", run: function(t) {

    t.clearCalls()
    press(t, "Disconnect")
    t.check(C.called(t, "nordvpn disconnect"), "no disconnect")
    C.state(t, "disconnected")
    t.eq(t.panel.stats.map(function(x) { return x.value }), ["—", "—", "—", "—"], "numbers")
  } },
  { id: "ACT-07", state: "off", vars: ["CONNECT_SECONDS=60"], title: "A connect that hangs is stopped after the time limit; the buttons work again", run: function(t) {
    // 90 s in the plugin; shortened here.
    t.vpn.actionTimeoutMs = 1500
    press(t, "Quick connect")
    C.connectStarted(t)
    t.check(t.until(function() { return t.vpn.action === "" }, 4000), "the connect still runs")
    t.setVar("STATUS=disconnected", "CONNECT_SECONDS=0.2")
    C.state(t, "disconnected")
    t.clearCalls()
    press(t, "Quick connect")
    t.check(C.called(t, "nordvpn connect"), "no second connect: " + t.calls())
    C.state(t, "connected")
  } },

  // Reconnect
  { id: "ACT-10", state: "off", vars: ["CONNECT_SECONDS=2"], title: "Reconnect to Germany", run: function(t) {
    C.clickRow(t, "Germany")
    C.state(t, "connected")
    t.clearCalls()
    press(t, "Reconnect")
    t.check(C.called(t, "nordvpn connect de"), "calls " + t.calls())
    t.until(function() { return t.vpn.connecting }, 1500)
    t.eq(C.hero(t), "🇩🇪 Connecting to Germany…", "head")
    C.state(t, "connected")
    t.check(C.hero(t).indexOf("🇩🇪 Frankfurt · ") !== -1, "head after " + C.hero(t))
  } },
  { id: "ACT-11", state: "off", title: "Reconnect to New York", run: function(t) {
    C.clickRow(t, "New York")
    C.state(t, "connected")
    t.clearCalls()
    press(t, "Reconnect")
    t.check(C.called(t, "nordvpn connect United_States New_York"), "calls " + t.calls())
    C.state(t, "connected")
    t.check(C.hero(t).indexOf("New York") !== -1, "head " + C.hero(t))
  } },
  { id: "ACT-12", state: "off", title: "Reconnect after Quick connect asks for the fastest server", run: function(t) {
    press(t, "Quick connect")
    C.state(t, "connected")
    t.clearCalls()
    press(t, "Reconnect")
    t.check(C.called(t, "nordvpn connect") && t.calls().indexOf("nordvpn connect") !== -1, "calls " + t.calls())
  } },
  { id: "ACT-13", state: "off", title: "Reconnect keeps Double VPN", run: function(t) {
    C.clickRow(t, "Double VPN")
    C.state(t, "connected")
    t.clearCalls()
    press(t, "Reconnect")
    t.check(C.called(t, "nordvpn connect Double_VPN"), "calls " + t.calls())
  } },
  { id: "ACT-14", state: "off", title: "Reconnect keeps Onion Over VPN", run: function(t) {
    C.setView(t, "specialty")
    t.click(C.groupItem(t, "Onion Over VPN"))
    C.state(t, "connected")
    t.clearCalls()
    press(t, "Reconnect")
    t.check(C.called(t, "nordvpn connect Onion_Over_VPN"), "calls " + t.calls())
  } },
  { id: "ACT-15", state: "connected", settings: { favorites: [], recent: ["c:DE"], lastTarget: "c:DE" }, title: "Reconnect after a connect from a terminal goes where status says", run: function(t) {
    t.clearCalls()
    press(t, "Reconnect")
    t.check(C.called(t, "nordvpn connect Poland Warsaw"), "calls " + t.calls())
  } },
  { id: "ACT-16", state: "connected", vars: ["SERVER=Poland #318"], settings: { favorites: [], recent: [], lastTarget: "c:DE" }, title: "Reconnect after a connect by server name goes to its city", run: function(t) {
    t.clearCalls()
    press(t, "Reconnect")
    t.check(C.called(t, "nordvpn connect Poland Warsaw"), "calls " + t.calls())
  } },
  { id: "ACT-45", state: "connected", vars: ["AUTOCONNECT=enabled", "CITY="], settings: { lastTarget: "r" }, title: "Reconnect after auto-connect uses the status country", run: function(t) {
    t.clearCalls()
    press(t, "Reconnect")
    t.check(t.until(function() { return t.calls().indexOf("nordvpn connect pl") !== -1 }), "calls " + t.calls())
    t.check(t.until(function() { return t.vpn.connected && t.vpn.status.city === "Warsaw" }, 5000), "head " + C.hero(t))
    t.check(C.hero(t).indexOf("🇵🇱 Warsaw · ") !== -1, "head " + C.hero(t))
    t.eq(t.panel.heroLine.via, "", "head prefix")
  } },

  // Pause and Resume
  { id: "ACT-20", state: "connected", title: "Pause opens the lengths; nothing runs", run: function(t) {
    t.clearCalls()
    press(t, "Pause")
    t.eq(t.panel.mainActions, ["5m", "15m", "30m", "1h"], "lengths")
    t.check(t.panel.hot("main") && t.panel.mainIndex === 0, "cursor not on 5m")
    t.check(C.notCalled(t, "nordvpn pause"), "pause ran")
  } },
  { id: "ACT-21", state: "connected", title: "Pause for 15m", run: function(t) {
    t.clearCalls()
    press(t, "Pause")
    lengths(t, "15m")
    t.check(C.called(t, "nordvpn pause 15m"), "calls " + t.calls())
    C.state(t, "paused")
    t.wait(1200)
    t.check(/^Paused · (14:5\d|15:00) left$/.test(C.hero(t)), "head " + C.hero(t))
    t.eq(C.mainTexts(t), ["Resume now", "Disconnect"], "buttons")
  } },
  { id: "ACT-44", state: "connected", title: "Every length runs its own pause", run: function(t) {
    ;["5m", "30m", "1h"].forEach(function(length) {
      t.clearCalls()
      press(t, "Pause")
      lengths(t, length)
      t.check(C.called(t, "nordvpn pause " + length), length + ": calls " + t.calls())
      t.check(C.state(t, "paused"), length + ": not paused")
      press(t, "Resume now")
      t.check(C.state(t, "connected"), length + ": not resumed")
    })
  } },
  { id: "ACT-22", state: "connected", title: "The length picked last is lit next time, and saved", run: function(t) {
    press(t, "Pause")
    lengths(t, "15m")
    C.state(t, "paused")
    press(t, "Disconnect")
    C.state(t, "disconnected")
    press(t, "Quick connect")
    C.state(t, "connected")
    press(t, "Pause")
    var lit = t.find(function(i) { return i.text === "15m" && i.selected === true && i.visible })
    t.check(!!lit, "15m not lit")
    t.eq(t.settings.pauseLast, "15m", "pauseLast")
  } },
  { id: "ACT-24", state: "connected", title: "A click on the numbers, the head or the list closes the lengths and does nothing else", run: function(t) {
    function card(type) { return t.find(function(i) { return String(i).indexOf(type) === 0 }) }
    var clicks = {
      numbers: function() { t.click(card("StatsCard")) },
      head: function() { t.click(card("HeroBar")) },
      list: function() { C.clickRow(t, "Germany") }
    }
    for (var name in clicks) {
      press(t, "Pause")
      t.check(t.panel.pauseOpen, name + ": lengths not open")
      t.clearCalls()
      clicks[name]()
      t.check(!t.panel.pauseOpen, name + ": lengths still open")
      t.wait(600)
      var ran = t.calls().filter(function(c) { return /^nordvpn (connect|c|pause|disconnect|d)( |$)/.test(c) })
      t.eq(ran, [], name + ": commands")
    }
  } },
  { id: "ACT-25", state: "connected", title: "A click on the map keeps the lengths open", run: function(t) {
    press(t, "Pause")
    t.click(t.find(function(i) { return String(i).indexOf("WorldMap") === 0 }))
    t.wait(200)
    t.check(t.panel.pauseOpen, "lengths closed")
    t.eq(t.panel.mainActions, ["5m", "15m", "30m", "1h"], "lengths")
  } },
  { id: "ACT-26", state: "connected", title: "The lengths close when the connection drops", run: function(t) {
    press(t, "Pause")
    t.fake("disconnect")
    t.until(function() { return !t.vpn.connected }, 3000)
    t.wait(200)
    t.check(!t.panel.pauseOpen, "lengths open")
    t.eq(C.mainTexts(t), ["Quick connect"], "buttons")
  } },
  { id: "ACT-27", state: "connected", title: "The lengths do not survive closing the panel", run: function(t) {
    press(t, "Pause")
    t.panel.close()
    t.wait(100)
    t.panel.open()
    t.wait(200)
    t.eq(C.mainTexts(t), ["Reconnect", "Pause", "Disconnect"], "buttons")
  } },
  { id: "ACT-28", state: "connected", title: "The pause ends by itself: the same place, another server", run: function(t) {
    press(t, "Pause")
    lengths(t, "5m")
    C.state(t, "paused")
    t.setVar("PAUSE_END=" + Math.floor(Date.now() / 1000))
    t.check(t.until(function() { return t.vpn.connected }, 3000), "not back")
    t.check(C.hero(t).indexOf("Warsaw · " + C.LTR("#283")) !== -1, "head " + C.hero(t))
  } },
  { id: "ACT-29", state: "off", title: "Resume now goes back to the place paused", run: function(t) {
    C.clickRow(t, "Germany")
    C.state(t, "connected")
    press(t, "Pause")
    lengths(t, "5m")
    C.state(t, "paused")
    t.clearCalls()
    press(t, "Resume now")
    t.check(C.called(t, "nordvpn connect de"), "calls " + t.calls())
    C.state(t, "connected")
  } },
  { id: "ACT-30", state: "connected", vars: ["SERVER=Sweden #400", "COUNTRY=Sweden", "CITY=Stockholm"], settings: { favorites: [], recent: ["c:DE"], lastTarget: "c:DE" }, title: "Resume after a pause from a terminal goes to the place paused", run: function(t) {
    t.wait(1200)
    t.fake("pause 5m")
    C.state(t, "paused")
    t.clearCalls()
    press(t, "Resume now")
    t.check(C.called(t, "nordvpn connect Sweden Stockholm") || C.called(t, "nordvpn connect se", 300), "calls " + t.calls())
  } },
  { id: "ACT-46", state: "connected", settings: { lastTarget: "r" }, title: "Resume uses the paused city after a connect outside the panel", run: function(t) {
    press(t, "Pause")
    lengths(t, "5m")
    t.check(C.state(t, "paused"), "not paused")
    t.clearCalls()
    press(t, "Resume now")
    t.check(C.called(t, "nordvpn connect Poland Warsaw"), "calls " + t.calls())
    t.check(C.state(t, "connected"), "not resumed")
  } },
  { id: "ACT-31", state: "paused", title: "Disconnect while paused", run: function(t) {
    t.clearCalls()
    press(t, "Disconnect")
    t.check(C.called(t, "nordvpn disconnect"), "no disconnect")
    C.state(t, "disconnected")
    t.eq(t.vpn.lastError, "", "error")
    t.setVar("PAUSE_END=1")
    t.wait(1300)
    t.eq(t.vpn.connectionState, "disconnected", "came back after the pause")
  } },

  { id: "ACT-32", state: "connected", settings: { favorites: [], recent: [], refreshIntervalSec: 3 }, title: "With the panel closed, the bar icon turns from paused to connected when the pause ends", run: function(t) {
    function glyph() { return t.find(function(i) { return i.active !== undefined && i.tooltipText !== undefined }).text }
    press(t, "Pause")
    lengths(t, "5m")
    C.state(t, "paused")
    t.panel.close()
    t.check(t.until(function() { return glyph() === "\u{F199B}" }, 2000), "icon not paused: " + glyph())
    t.setVar("PAUSE_END=" + Math.floor(Date.now() / 1000))
    t.check(t.until(function() { return glyph() === "\u{F099D}" }, 4500), "icon not connected: " + glyph())
  } },

  // Connecting to another place
  { id: "ACT-40", state: "connected", title: "Connected to Poland, click Germany", run: function(t) {
    t.clearCalls()
    C.setView(t, "locations")
    C.clickRow(t, "Germany")
    t.check(C.called(t, "nordvpn connect de"), "calls " + t.calls())
    // The panel is connected before the switch too, so wait for Germany, not for the state.
    t.check(t.until(function() { return t.vpn.connectionState === "connected" && C.hero(t).indexOf("🇩🇪 ") !== -1 }, 6000), "head " + C.hero(t))
    t.check(t.until(function() { return t.settings.recent[0] === "c:DE" }, 2000), "first recent " + t.settings.recent[0])
  } },
  { id: "ACT-41", state: "off", vars: ["CONNECT_SECONDS=3"], settings: { favorites: [], recent: [] }, title: "A click on Sweden while Germany connects", run: function(t) {
    C.setView(t, "locations")
    C.clickRow(t, "Germany")
    C.connectStarted(t)
    C.clickRow(t, "Sweden")
    t.check(t.until(function() { return t.vpn.connected && t.vpn.status.country === "Sweden" }, 4500), "ended on " + t.vpn.status.country + " " + t.vpn.connectionState)
    t.wait(300)
    t.eq(t.settings.recent, ["c:SE"], "recent")
  } },
  { id: "ACT-42", state: "off", vars: ["CONNECT_FAIL=The specified server is not available at the moment or does not support your connection settings."], title: "A failed connect", run: function(t) {
    var before = t.settings.recent.slice()
    C.clickRow(t, "Germany")
    t.until(function() { return t.vpn.lastError !== "" }, 4000)
    t.eq(C.hero(t), "The specified server is not available at the moment or does not support your connection settings.", "head")
    t.eq(t.settings.recent, before, "recent")
  } },
  { id: "ACT-43", state: "off", vars: ["CONNECT_SECONDS=0"], settings: { favorites: [], recent: [] }, title: "Seven places: the last six, newest first", run: function(t) {
    C.setView(t, "locations")
    ;["Poland", "Germany", "Netherlands", "Sweden", "France", "Japan", "Germany"].forEach(function(name) {
      C.clickRow(t, name)
      t.until(function() { return t.vpn.action === "" && t.vpn.connected && t.vpn.status.country === name }, 4000)
      t.wait(150)
    })
    t.eq(t.settings.recent, ["c:DE", "c:JP", "c:FR", "c:SE", "c:NL", "c:PL"], "recent")
  } },
]
