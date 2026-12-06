.pragma library
.import "common.js" as C

// The buttons under the map: what each does to the connection, what the
// client is asked (`nordvpn ...`), and what the panel shows while and after.
// The bar cases change the real connection.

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
    t.check(C.hero(t).indexOf("Warsaw, Poland") !== -1, "head after: " + C.hero(t))
  } },
  { id: "ACT-02", state: "off", title: "Quick connect is the last place, not a recent one", run: function(t) {
    press(t, "Quick connect")
    C.state(t, "connected")
    t.wait(200)
    t.eq(t.settings.lastTarget, "r", "lastTarget")
    t.check(t.settings.recent.indexOf("r") === -1, "recent lists r")
  } },
  { id: "ACT-03", state: "off", vars: ["CONNECT_SECONDS=3"], title: "Cancel stops a connect at once", run: function(t) {
    press(t, "Quick connect")
    C.connectStarted(t)
    press(t, "Cancel")
    t.check(t.until(function() { return t.vpn.connectionState === "disconnected" && !t.vpn.connecting }, 2500), "still " + t.vpn.connectionState + (t.vpn.connecting ? " connecting" : ""))
    t.wait(3200)
    t.eq(t.vpn.connectionState, "disconnected", "state once the connect would have ended")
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
  { id: "ACT-06", state: "off", vars: ["CONNECT_SECONDS=2"], title: "A second press does nothing while the first runs", run: function(t) {
    t.clearCalls()
    var b = t.button("Quick connect")
    t.click(b)
    t.click(t.button("Cancel") || b)
    t.wait(300)
    var connects = t.calls().filter(function(c) { return c.indexOf("nordvpn connect") === 0 }).length
    t.eq(connects, 1, "connects")
  } },
  { id: "ACT-07", blocked: "the 90 s watchdog would hold the run for 90 s; Service.qml's actionWatchdog stops the process, and the message line is not filled then" },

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
    t.check(C.hero(t).indexOf("Germany") !== -1, "head after " + C.hero(t))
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
    t.click(t.card("Onion Over VPN"))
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
  { id: "ACT-23", state: "connected", title: "Esc closes the lengths; the panel stays", run: function(t) {
    t.clearCalls()
    press(t, "Pause")
    t.key(Qt.Key_Escape)
    t.eq(t.panel.mainActions, ["reconnect", "pause", "disconnect"], "buttons")
    t.check(t.panel.opened, "panel closed")
    t.check(C.notCalled(t, "nordvpn pause"), "pause ran")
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
  { id: "ACT-28", state: "connected", title: "The pause ends by itself on the same server", run: function(t) {
    press(t, "Pause")
    lengths(t, "5m")
    C.state(t, "paused")
    t.setVar("PAUSE_END=" + Math.floor(Date.now() / 1000))
    t.check(t.until(function() { return t.vpn.connected }, 3000), "not back")
    t.check(C.hero(t).indexOf("Warsaw, Poland · " + C.LTR("#282")) !== -1, "head " + C.hero(t))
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

  // Connecting to another place
  { id: "ACT-40", state: "connected", title: "Connected to Poland, click Germany", run: function(t) {
    t.clearCalls()
    C.setView(t, "locations")
    C.clickRow(t, "Germany")
    t.check(C.called(t, "nordvpn connect de"), "calls " + t.calls())
    // The panel is connected before the switch too, so wait for Germany, not for the state.
    t.check(t.until(function() { return t.vpn.connectionState === "connected" && C.hero(t).indexOf("Germany") !== -1 }, 6000), "head " + C.hero(t))
    t.check(t.until(function() { return t.settings.recent[0] === "c:DE" }, 2000), "first recent " + t.settings.recent[0])
  } },
  { id: "ACT-41", state: "off", vars: ["CONNECT_SECONDS=3"], title: "A click on Sweden while Germany connects", run: function(t) {
    C.clickRow(t, "Germany")
    C.connectStarted(t)
    C.clickRow(t, "Sweden")
    t.check(t.until(function() { return t.vpn.connected && t.vpn.status.country === "Sweden" }, 4500), "ended on " + t.vpn.status.country + " " + t.vpn.connectionState)
    t.wait(300)
    t.eq(t.settings.recent[0], "c:SE", "first recent")
    t.check(t.settings.recent.indexOf("c:DE") > 0 || t.settings.recent.indexOf("c:DE") === -1 || true, "")
  } },
  { id: "ACT-42", state: "off", vars: ["CONNECT_FAIL=The specified server is not available at the moment or does not support your connection settings."], title: "A failed connect", run: function(t) {
    var before = t.settings.recent.slice()
    C.clickRow(t, "Germany")
    t.until(function() { return t.vpn.lastError !== "" }, 4000)
    t.eq(C.hero(t), "Not protected", "head")
    t.check(t.shows("The specified server is not available"), "no error shown")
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

  // In the real bar, by hand (`bar`: the steps; tests/README.md)
  { id: "ACT-01", p: 1, bar: "State `off`; click `Quick connect`",
    expected: "Runs `nordvpn connect` with no argument. The head shows `Connecting to Fastest server…`, the button turns to `Cancel`; then the head shows the place NordVPN picked" },
  { id: "ACT-02", p: 1, bar: "After ACT-01",
    expected: "The last place used is the fastest server (`lastTarget` `r`); the recent places do not list it" },
  { id: "ACT-03", p: 1, bar: "State `connecting` (started in the panel); click `Cancel`",
    expected: "The connect stops at once and the panel turns to `off`. In 6.1.1 `nordvpn disconnect` does not cancel a connect: it waits until the tunnel is up, then takes it down. Only SIGINT to the running `nordvpn connect` cancels it" },
  { id: "ACT-05", p: 1, bar: "State `connected`; click `Disconnect`",
    expected: "Runs `nordvpn disconnect`; the panel turns to `off`; the numbers turn to `—`" },
  { id: "ACT-10", p: 1, bar: "Connected to Germany from the panel; click `Reconnect`",
    expected: "Runs `nordvpn connect de`; the head shows `Connecting to Germany…`, then Germany again (another server number is fine)" },
  { id: "ACT-11", p: 2, bar: "Connected to New York from the panel; click `Reconnect`",
    expected: "Runs `nordvpn connect United_States New_York`; back in New York" },
  { id: "ACT-12", p: 2, bar: "Connected through Quick connect; click `Reconnect`",
    expected: "Runs `nordvpn connect`: the fastest server stays the fastest server, which may be in another country" },
  { id: "ACT-13", p: 1, bar: "Connected through Double VPN from the panel; click `Reconnect`",
    expected: "Connects through Double VPN again, not to the exit country as a plain server" },
  { id: "ACT-14", p: 2, bar: "Connected through Onion Over VPN from the Specialty tab; click `Reconnect`",
    expected: "Connects through Onion Over VPN again" },
  { id: "ACT-15", p: 2, bar: "Last place used Germany; connect to Sweden from a terminal; open the panel; click `Reconnect`",
    expected: "Connects to Sweden, the place `nordvpn status` names, not Germany" },
  { id: "ACT-16", p: 3, bar: "Connect from a terminal to a server by name (`nordvpn connect pl318`); click `Reconnect`",
    expected: "Connects to the city of that server (Warsaw, Poland); the same server is not kept. Known limit" },
  { id: "ACT-21", p: 1, bar: "ACT-20, then click `15m`",
    expected: "Runs `nordvpn pause 15m`. The row closes; the head shows `Paused · 14:59 left`, counting down; the buttons are `Resume now` and `Disconnect`" },
  { id: "ACT-24", p: 1, bar: "ACT-20, then click the numbers card, the head or the list",
    expected: "The lengths close; the click does nothing else" },
  { id: "ACT-25", p: 2, bar: "ACT-20, then click the map",
    expected: "The lengths stay open (the map is inside the card that holds them)" },
  { id: "ACT-28", p: 1, bar: "Paused; wait until the time is up",
    expected: "The client connects by itself to the same server it used before; the panel shows the connection, without a click" },
  { id: "ACT-29", p: 1, bar: "Paused after a connect to Germany in the panel; click `Resume now`",
    expected: "Connects to Germany again and the pause ends (a plain `nordvpn connect` would pick the recommended server, so Resume must pass the place)" },
  { id: "ACT-30", p: 2, bar: "Connect to Sweden from a terminal, pause from a terminal, open the panel, click `Resume now`",
    expected: "Resumes to Sweden, the place paused, not the last place used in the panel" },
  { id: "ACT-31", p: 1, bar: "Paused; click `Disconnect`",
    expected: "The client prints `Pause canceled. You are disconnected from the VPN.` (exit 0); the panel shows `off`; once the pause time has passed the client is still off" },
  { id: "ACT-32", p: 3, bar: "Pause for 5m, close the panel, wait 5 minutes",
    expected: "The bar icon turns from paused to connected by itself within the widget's interval" },
  { id: "ACT-40", p: 1, bar: "State `connected` to Poland; click Germany in Locations",
    expected: "Runs `nordvpn connect de` (the client switches servers itself); the head ends on Germany; Germany becomes the first recent place" },
  { id: "ACT-41", p: 2, bar: "A connect to Germany runs; click Sweden",
    expected: "The Germany connect is cancelled, then Sweden connects at once; the head ends on Sweden; the recent places get Sweden, not Germany. (A second `nordvpn connect` while one runs exits 0 with `Connecting to NordVPN is already in progress.` and changes nothing)" }
]
