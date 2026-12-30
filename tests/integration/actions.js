.pragma library
.import "common.js" as C

// The buttons under the map: what each does to the connection, what the
// client is asked (`nordvpn ...`), and what the panel shows while and after.

function press(t, text) { t.click(t.button(text)) }
// A press on what stands where the last button was: the second click of a double
// click would press nothing (Panel.pressMain).
function pressLater(t, text) { t.wait(450); press(t, text) }
// A command from a terminal, which this one does not wait for.
function connects(t) { return t.calls().filter(function(c) { return /^nordvpn connect( |$)/.test(c) }) }
function disconnects(t) { return t.calls().filter(function(c) { return c === "nordvpn disconnect" }).length }
// The text of each place row on show, which dims while it cannot be pressed.
function places(t) { return t.findAll(function(i) { return i.objectName === "rowPlace" && i.visible && i.parent.visible }) }
function lengths(t, text) { t.click(t.find(function(i) { return i.text === text && i.selected !== undefined && i.visible && i.width > 0 })) }

var REFUSED = "The specified server is not available at the moment or does not support your connection settings."

var cases = [
  { id: "ACT-79", state: "connected", vars: ["SETTINGS_FAIL=1", "SERVER=Poland #318", "HOST=pl318.nordvpn.com"], settings: { favorites: [], recent: ["s:pl318"], lastTarget: "s:pl318" }, title: "NordVPN's settings cannot be read: Reconnect and Resume now go back to the server they came from, with no question", run: function(t) {
    C.connectsAgain(t, "nordvpn connect pl318", function() { t.click(t.button("Reconnect")) })
    t.vpn.pause("5m"); t.check(C.state(t, "paused"), "state " + t.vpn.connectionState)
    C.connectsAgain(t, "nordvpn connect pl318", function() { t.click(t.button("Resume now")) })
    t.eq(t.panel.confirming, false, "a question")
  } },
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
  { id: "ACT-02", state: "off", title: "Quick connect is saved as the last place, and is not a recent one", run: function(t) {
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
  { id: "ACT-07", state: "off", vars: ["CONNECT_SECONDS=60"], title: "A connect that hangs is cancelled at the time limit, and says so; the buttons work again", run: function(t) {
    // 40 s in the plugin; shortened here.
    t.vpn.commandLimitMs = 1500
    press(t, "Quick connect")
    C.connectStarted(t)
    t.check(t.until(function() { return !t.vpn.busy }, 4000), "the connect still runs")
    t.eq(C.told(t), "NordVPN did not answer. Try again", "over the map")
    // The fake was cancelled, not killed: nothing goes on connecting.
    t.check(t.until(function() { return t.vpn.connectionState === "disconnected" }, 2000), "still " + t.vpn.connectionState)
    t.check(C.notCalled(t, "nordvpn disconnect"), "a disconnect ran")
    t.setVar("CONNECT_SECONDS=0.2")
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
  { id: "ACT-57", state: "double", settings: { favorites: [], recent: [], lastTarget: "c:DE" }, title: "Reconnect after a Double VPN connect outside the panel keeps the group and the place, each time; the place in the group is the recent one", run: function(t) {
    for (var i = 0; i < 2; i++) {
      t.clearCalls()
      pressLater(t, "Reconnect")
      t.check(C.called(t, "nordvpn connect --group Double_VPN Netherlands Amsterdam"), i + ": calls " + t.calls())
      t.check(C.state(t, "connected") && t.until(function() { return !t.vpn.busy && t.vpn.wayInKey !== "" }, 2000), i + ": not connected")
      t.eq([t.vpn.status.group, t.vpn.status.city], ["Double VPN", "Amsterdam"], i + ": group, city")
    }
    t.eq([t.settings.recent, t.settings.lastTarget], [["g:Double_VPN:NL:Amsterdam"], "g:Double_VPN:NL:Amsterdam"], "recent, last")
    C.setView(t, "specialty")
    t.check(t.until(function() { return C.groupItem(t, "Double VPN").isCurrent }, 2000), "the group's row is not current")
  } },
  { id: "ACT-58", state: "connected", settings: { favorites: [], recent: [], lastTarget: "c:DE" }, title: "Reconnect keeps Onion Over VPN, Obfuscated, Dedicated IP and Dedicated Server of a connection made outside the panel", run: function(t) {
    ;[["SERVER=Switzerland Onion #2", "HOST=ch-onion2.nordvpn.com", "COUNTRY=Switzerland", "CITY=Zurich", "GROUP=Onion Over VPN", "--group Onion_Over_VPN Switzerland Zurich"],
      ["SERVER=Poland #282", "HOST=pl282.nordvpn.com", "COUNTRY=Poland", "CITY=Warsaw", "GROUP=Obfuscated", "--group Obfuscated Poland Warsaw", "nordwhisper"],
      ["SERVER=Germany #1100", "HOST=de1100.nordvpn.com", "COUNTRY=Germany", "CITY=Berlin", "GROUP=Dedicated IP", "Dedicated_IP"],
      ["SERVER=My server", "HOST=", "COUNTRY=Germany", "CITY=Frankfurt", "GROUP=", "Dedicated_Server"]].forEach(function(p) {
      var protocol = p[6] || "nordlynx"
      t.setVar.apply(null, p.slice(0, 5).concat("PROTOCOL=" + protocol))
      t.check(t.until(function() { return "SERVER=" + t.vpn.status.server === p[0] && t.vpn.vpnSettings.protocol === protocol }, 3000), p[0] + ": not seen")
      t.clearCalls()
      t.setVar("CONNECT_FAIL=Something went wrong.")
      press(t, "Reconnect")
      t.check(C.called(t, "nordvpn connect " + p[5]), p[0] + ": calls " + t.calls())
      t.until(function() { return !t.vpn.busy }, 2000)
      t.setVar("CONNECT_FAIL=")
    })
  } },
  { id: "ACT-59", state: "double", vars: ["GROUP="], settings: { favorites: [], recent: [], lastTarget: "c:DE" }, title: "Reconnect after a connect to a Double VPN server by its name, which has no Group line, keeps Double VPN", run: function(t) {
    t.clearCalls()
    press(t, "Reconnect")
    t.check(C.called(t, "nordvpn connect --group Double_VPN Netherlands Amsterdam"), "calls " + t.calls())
  } },
  { id: "ACT-60", state: "connected", load: "7,\"groups\":[{\"id\":9}]", settings: { favorites: [], recent: [], lastTarget: "c:DE" }, title: "Reconnect after a connect to a dedicated IP by its server name keeps Dedicated IP", run: function(t) {
    t.check(t.until(function() { return t.vpn.serverLoad === 7 }, 3000), "no answer of the API")
    t.clearCalls()
    press(t, "Reconnect")
    t.check(C.called(t, "nordvpn connect Dedicated_IP"), "calls " + t.calls())
  } },
  { id: "ACT-61", state: "connected", load: "7,\"groups\":[{\"id\":11}]", settings: { favorites: [], recent: [], lastTarget: "c:DE" }, title: "Reconnect after a refused connect to Dedicated IP goes to the place that is still up", run: function(t) {
    C.setView(t, "specialty")
    t.click(C.groupItem(t, "Dedicated IP"))
    t.check(t.until(function() { return t.vpn.lastError !== "" && t.vpn.status.group === "Dedicated IP" }, 3000), "not refused, or no group: " + t.vpn.status.group)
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
    t.eq(t.panel.heroLine.named, undefined, "head prefix")
  } },

  // Pause and Resume
  { id: "ACT-20", state: "connected", title: "Pause opens the lengths; nothing runs, and the one that comes under the resting pointer takes no cursor until the pointer moves", run: function(t) {
    t.clearCalls()
    var page = t.panel.keyCatcher, button = t.button("Pause"), at = button.mapToItem(page, button.width / 2, button.height / 2)
    t.move(page, at.x, at.y); t.wait(50); t.clickAt(page, at.x, at.y); t.wait(200)
    t.eq(t.panel.mainActions, ["5m", "15m", "30m", "1h", "24h"], "lengths")
    t.eq([t.panel.hot("main"), t.panel.mainIndex], [true, 0], "cursor on 5m")
    t.check(C.notCalled(t, "nordvpn pause"), "pause ran")
    t.move(page, at.x + 2, at.y); t.wait(50)
    t.check(t.panel.mainIndex > 0, "the pointer moved, cursor " + t.panel.mainIndex)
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
    ;["5m", "30m", "1h", "24h"].forEach(function(length) {
      t.clearCalls()
      press(t, "Pause")
      // 30m stands where Pause was.
      t.wait(450)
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
    pressLater(t, "Quick connect")
    C.state(t, "connected")
    pressLater(t, "Pause")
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
    t.eq(t.panel.mainActions, ["5m", "15m", "30m", "1h", "24h"], "lengths")
  } },
  { id: "ACT-84", state: "connected", title: "The frame of the lengths has the border that a theme gives to the buttons, each side of its own width", run: function(t) {
    function sides(item) { return [String(item.borderSpec.color), item.borderTop, item.borderRight, item.borderBottom, item.borderLeft] }
    var theme = t.style.styleOverrides
    t.style.styleOverrides = Object.assign({}, theme, { "normal-border": "#ff0000", "normal-border-width": "0 0 2 0" })
    var button = sides(t.button("Pause"))
    press(t, "Pause")
    var frame = sides(t.find(function(i) { return i.objectName === "pauseFrame" }))
    t.style.styleOverrides = theme
    t.eq([button.slice(1), frame], [[0, 0, 2, 0], button], "the button's sides, the frame")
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
  { id: "ACT-77", state: "off", title: "Connected to one server by its name: Reconnect and Resume now go to it again, not to its city", run: function(t) {
    C.ipc(t, "connect").connect("s:pl277")
    t.check(C.state(t, "connected"), "not connected")
    C.connectsAgain(t, "nordvpn connect pl277", function() { press(t, "Reconnect") })
    press(t, "Pause"); lengths(t, "5m")
    t.check(C.state(t, "paused"), "not paused")
    C.connectsAgain(t, "nordvpn connect pl277", function() { press(t, "Resume now") })
    t.eq(t.vpn.status.host, "pl277.nordvpn.com", "server")
  } },
  { id: "ACT-78", state: "connected", vars: ["SERVER=Sweden - Netherlands #18", "HOST=se-nl18.nordvpn.com", "COUNTRY=Netherlands", "CITY=Amsterdam"], settings: { favorites: [], recent: ["s:se-nl18"], lastTarget: "s:se-nl18" }, title: "After a restart of the shell Reconnect still goes to the server that was chosen, and after a connect elsewhere to that place", run: function(t) {
    t.check(C.state(t, "connected"), "not connected")
    C.connectsAgain(t, "nordvpn connect se-nl18", function() { press(t, "Reconnect") })
    t.fake("connect pl"); t.vpn.refresh()
    t.check(t.until(function() { return t.vpn.status.country === "Poland" && !t.vpn.busy }, 4000), "not in Poland"); t.wait(200)
    C.connectsAgain(t, "nordvpn connect Poland Warsaw", function() { press(t, "Reconnect") })
  } },
  { id: "ACT-62", state: "double", settings: { favorites: [], recent: [], lastTarget: "c:DE" }, title: "Resume now after a pause of a Double VPN connection made outside the panel keeps the group and the place", run: function(t) {
    t.fake("pause 5m")
    t.check(C.state(t, "paused"), "not paused")
    t.check(t.shows("Back on by itself when the time is up"), "caption: " + t.panel.mainCaption)
    t.clearCalls()
    press(t, "Resume now")
    t.check(C.called(t, "nordvpn connect --group Double_VPN Netherlands Amsterdam"), "calls " + t.calls())
    t.check(C.state(t, "connected"), "not resumed")
    t.eq(t.vpn.status.group, "Double VPN", "group")
  } },
  { id: "ACT-80", state: "paused", vars: ["PQ=disabled"], settings: { favorites: [], recent: [], lastTarget: "g:Double_VPN:NL" }, title: "Paused before the panel started, and the protocol was changed to one without the group: Resume now goes to the country that it names, without the group; with a pair to its exit", run: function(t) {
    ;[["g:Double_VPN:NL", "nordvpn connect nl"], ["g:Double_VPN:NL:Amsterdam", "nordvpn connect Netherlands Amsterdam"], ["p:SE:NL", "nordvpn connect nl"], ["g:Double_VPN", "nordvpn connect"]].forEach(function(one, i) {
      if (i > 0) t.start("paused", { vars: ["PQ=disabled"], settings: { favorites: [], recent: [], lastTarget: one[0] } })
      t.fake("set protocol nordwhisper"); t.vpn.refresh()
      t.check(t.until(function() { return t.vpn.vpnSettings.protocol === "nordwhisper" }, 3000), one[0] + ": the protocol is not seen")
      t.wait(200); t.clearCalls()
      press(t, "Resume now"); t.check(t.panel.confirming, one[0] + ": no question")
      C.answer(t, "Reconnect now"); C.state(t, "connected")
      t.eq(connects(t), [one[1]], one[0] + ": connects")
    })
  } },
  { id: "ACT-63", state: "double", vars: ["PQ=disabled"], settings: { favorites: [], recent: [], lastTarget: "c:DE" }, title: "Double VPN, and the protocol was changed in a terminal to one without it: Resume now and Reconnect ask first, Cancel changes nothing, the yes goes to the same place without the group", run: function(t) {
    var question = "Reconnect to change protocol? Double VPN is not available with NordWhisper, so we'll reconnect you without it"
    t.fake("set protocol nordwhisper")
    t.check(t.until(function() { return t.vpn.vpnSettings.protocol === "nordwhisper" }, 3000), "the protocol is not seen")
    t.clearCalls()
    press(t, "Reconnect")
    t.check(t.shows(question), "Reconnect: no question")
    C.answer(t, "Cancel"); t.wait(300)
    t.eq([connects(t), t.vpn.connectionState, t.vpn.status.group], [[], "connected", "Double VPN"], "after Cancel")
    t.fake("pause 5m")
    t.check(C.state(t, "paused"), "not paused")
    press(t, "Resume now")
    t.check(t.shows(question), "Resume now: no question")
    t.eq([connects(t), t.vpn.connectionState], [[], "paused"], "before the yes")
    C.answer(t, "Reconnect now")
    t.check(C.called(t, "nordvpn connect Netherlands Amsterdam"), "calls " + t.calls())
    t.check(C.state(t, "connected"), "the VPN is " + t.vpn.connectionState)
    t.eq([connects(t).length, t.vpn.lastError], [1, ""], "connects, error")
  } },
  { id: "ACT-74", state: "double", vars: ["PQ=disabled", "CONNECT_SECONDS=0"], settings: { favorites: [], recent: [], lastTarget: "c:DE" }, title: "The question of Reconnect goes when its reason does: the protocol set back, another connection or none, all made elsewhere; nothing runs", run: function(t) {
    ;[["set protocol nordlynx", "connected"], ["connect se", "connected"], ["disconnect", "disconnected"]].forEach(function(way, i) {
      if (i > 0) t.start("double", { vars: ["PQ=disabled", "CONNECT_SECONDS=0"], settings: { favorites: [], recent: [], lastTarget: "c:DE" } })
      t.fake("set protocol nordwhisper"); t.vpn.refresh()
      t.check(t.until(function() { return t.vpn.vpnSettings.protocol === "nordwhisper" }, 3000), "the protocol is not seen")
      press(t, "Reconnect")
      t.check(t.shows("Double VPN is not available with NordWhisper"), way[0] + ": no question")
      t.clearCalls()
      t.fake(way[0])
      t.check(t.until(function() { return !t.panel.confirming }, 3000), way[0] + ": the question stayed")
      t.wait(300)
      t.eq([t.vpn.connectionState, t.calls().filter(function(c) { return /^nordvpn (set |connect|disconnect)/.test(c) })], [way[1], ["nordvpn " + way[0]]], way[0] + ": state, commands")
    })
  } },
  { id: "ACT-76", state: "double", vars: ["PQ=disabled"], settings: { favorites: [], recent: [], lastTarget: "c:DE" }, title: "Quick connect again while the connect after the yes of Resume now runs asks nothing, then or later", run: function(t) {
    t.fake("set protocol nordwhisper"); t.fake("pause 5m"); t.vpn.refresh()
    t.check(C.state(t, "paused") && t.until(function() { return t.vpn.vpnSettings.protocol === "nordwhisper" }, 3000), "not paused with NordWhisper")
    t.setVar("CONNECT_SECONDS=2")
    C.setView(t, "settings"); t.clearCalls()
    t.panel.quickConnect(); t.wait(50)
    t.check(t.shows("Double VPN is not available with NordWhisper"), "no question")
    t.key(Qt.Key_Right); t.key(Qt.Key_Return)
    t.eq([t.vpn.connecting, t.panel.confirming], [true, false], "after the yes: connecting, question")
    t.panel.quickConnect(); t.wait(50)
    t.eq(t.panel.confirming, false, "question while it connects")
    t.eq(C.ipc(t, "connect").connect(""), "Connecting to NordVPN is already in progress.", "answer of the call")
    t.check(t.until(function() { return t.vpn.connected }, 5000), "not connected")
    t.wait(200)
    t.eq([t.panel.confirming, connects(t)], [false, ["nordvpn connect Netherlands Amsterdam"]], "at the end: question, connects")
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
  { id: "ACT-67", state: "paused", vars: ["PAUSE_LEFT=2", "CONNECT_SECONDS=99", "CONNECT_TIMEOUT=1"], title: "The pause ends and the VPN does not come back: the panel says so over the map, until the next action", run: function(t) {
    C.error(t, C.NOT_BACK, 9000)
    C.warned(t, C.NOT_BACK)
    t.eq([t.vpn.connectionState, C.mainTexts(t), t.panel.mainCaption], ["disconnected", ["Quick connect"], "Fastest server"], "state, buttons, caption")
    t.wait(1200)
    t.eq([C.told(t), C.hero(t)], [C.NOT_BACK, "Not secured"], "over the map a poll later, head")
    t.setVar("CONNECT_SECONDS=0.2")
    press(t, "Quick connect")
    t.eq(t.vpn.lastError, "", "error after the press")
    t.check(C.state(t, "connected"), "not connected")
    t.eq(t.vpn.lastError, "", "error")
  } },
  { id: "ACT-68", state: "paused", closed: true, vars: ["PAUSE_LEFT=3", "CONNECT_FAIL_LATE=no"], settings: { favorites: [], recent: [], refreshIntervalSec: 600 }, title: "With the panel closed, a pause that ended without the VPN is over the map at the next opening, but not once the VPN is on again", run: function(t) {
    t.check(t.until(function() { return t.vpn.connectionState === "disconnected" }, 9000), "the end of the pause was not seen: " + t.vpn.connectionState)
    t.panel.open()
    t.check(t.until(function() { return C.textItem(t, C.NOT_BACK) !== null }, 2000), "head " + C.hero(t))
    C.error(t, C.NOT_BACK)
    t.panel.close()
    t.panel.open()
    t.eq(C.hero(t), "Not secured", "head at the second opening")

    t.start("paused", { closed: true, vars: ["PAUSE_LEFT=3", "CONNECT_FAIL_LATE=no"] })
    t.check(t.until(function() { return t.vpn.lastError !== "" }, 9000), "no error to go")
    t.setVar("CONNECT_FAIL_LATE=")
    t.fake("connect de")
    t.panel.open()
    t.check(t.until(function() { return t.vpn.connected && t.vpn.lastError === "" }, 3000), "head " + C.hero(t))
  } },
  { id: "ACT-69", state: "paused", vars: ["PAUSE_LEFT=100"], title: "A pause that ends by a disconnect, a logout or a restart elsewhere, or by Cancel in the panel, is no error", run: function(t) {
    ;["disconnect", "logout", "restart"].forEach(function(how) {
      t.start("paused", { vars: ["PAUSE_LEFT=100"] })
      t.fake(how)
      t.check(t.until(function() { return t.vpn.connectionState === "disconnected" }, 4000), how + ": " + t.vpn.connectionState)
      t.wait(300)
      t.eq(t.vpn.lastError, "", how + ": error")
    })
    t.start("paused", { vars: ["PAUSE_LEFT=3", "CONNECT_SECONDS=99", "CONNECT_TIMEOUT=3"] })
    t.check(t.until(function() { return t.vpn.connectionState === "connecting" }, 9000), "NordVPN did not try: " + t.vpn.connectionState)
    press(t, "Cancel")
    t.check(C.state(t, "disconnected", 6000), "after Cancel: " + t.vpn.connectionState)
    t.wait(300)
    t.eq(t.vpn.lastError, "", "Cancel: error")
  } },
  { id: "ACT-70", state: "paused", vars: ["PAUSE_LEFT=3", "CONNECT_FAIL_LATE=no", "KILLSWITCH=enabled"], title: "The VPN does not come back with Kill Switch on: over the map why, and the head says that there is no internet", run: function(t) {
    C.error(t, C.NOT_BACK, 9000)
    t.eq([C.hero(t), C.mainTexts(t)], ["Kill Switch is blocking the internet", ["Quick connect"]], "head, buttons")
    t.check(t.shows("Kill Switch is blocking the internet"), "the head does not show it")
  } },
  { id: "ACT-73", state: "connected", closed: true, vars: ["CONNECT_FAIL=" + REFUSED], settings: { favorites: [], recent: [], refreshIntervalSec: 600 }, title: "A connect that fails with the panel closed: the next opening says why, but not once the VPN has changed; an open panel keeps an error until the next action", run: function(t) {
    function fails() {
      t.setVar("CONNECT_FAIL=" + REFUSED)
      t.vpn.connectTo({ kind: "country", code: "DE", name: "Germany" })
      t.check(t.until(function() { return t.vpn.lastError !== "" }, 3000), "the connect did not fail")
      t.wait(300)
      t.setVar("CONNECT_FAIL=", "CONNECT_SECONDS=0")
    }
    fails()
    t.panel.open()
    C.error(t, REFUSED)
    t.wait(1500)
    t.eq(C.told(t), REFUSED, "some polls later")
    t.fake("connect se")
    t.check(t.until(function() { return t.vpn.status.country === "Sweden" }, 3000), "the other connect was not seen")
    t.eq([C.told(t), C.hero(t).indexOf("🇸🇪 ")], [REFUSED, 0], "the open panel after a connect elsewhere, and Sweden in the head")
    t.panel.close()
    fails()
    t.fake("connect nl")
    t.panel.open()
    t.check(t.until(function() { return C.hero(t).indexOf("🇳🇱 ") === 0 && C.told(t) === "" }, 2000), "an old error over a new connection: " + C.told(t))
  } },
  { id: "ACT-81", state: "connected", title: "A refused connect: a title and NordVPN's reason over the dark map, the head and the height of the panel stay, the buttons work; the x closes it, and Esc does before it closes the panel", run: function(t) {
    function part(name) { return t.find(function(i) { return i.objectName === name && i.visible }) }
    var map = t.find(function(i) { return i.serverPoint !== undefined }), head = t.find(function(i) { return String(i).indexOf("HeroBar") === 0 })
    function look() { return [C.hero(t), head.height, map.height, t.panel.keyCatcher.implicitHeight] }
    var before = look()
    t.setVar("CONNECT_FAIL=" + REFUSED)
    ;["x", "Esc"].forEach(function(way) {
      C.clickRow(t, "Germany"); C.error(t, REFUSED)
      t.eq(part("noticeTitle").text, "Could not connect", way + ": title")
      t.check(t.until(function() { return map.opacity < 0.2 }, 1000), way + ": the map is not dark")
      t.eq(look(), before, way + ": head, its height, the map, the page")
      if (way === "x") t.click(part("noticeClose")); else t.key(Qt.Key_Escape)
      t.eq([C.told(t), t.panel.opened, t.vpn.lastError], ["", true, ""], way + ": over the map, open, error")
      t.check(t.until(function() { return map.opacity === 1 }, 1000), way + ": the map stays dark")
    })
    C.clickRow(t, "Germany"); C.error(t, REFUSED)
    press(t, "Pause"); t.key(Qt.Key_Escape)
    t.eq([t.panel.pauseOpen, C.told(t)], [false, REFUSED], "Esc over the lengths closes only them")
    t.type("ge"); t.key(Qt.Key_Escape)
    t.eq([t.panel.query, C.told(t)], ["", REFUSED], "Esc in a search only empties it")
    // Reconnect: the error goes with the press, not with the end of the connect.
    t.setVar("CONNECT_FAIL=", "CONNECT_SECONDS=1"); press(t, "Reconnect")
    t.eq([C.told(t), t.vpn.connecting, C.mainTexts(t)], ["", true, ["Cancel"]], "right after Reconnect: over the map, connecting, buttons")
    t.check(t.until(function() { return map.opacity === 1 }, 500), "the map is dark while it connects")
    t.check(C.state(t, "connected") && C.told(t) === "", "after Reconnect: " + C.told(t))
    t.setVar("CONNECT_FAIL=" + REFUSED); press(t, "Reconnect"); C.error(t, REFUSED)
    t.setVar("CONNECT_FAIL="); press(t, C.mainTexts(t).indexOf("Disconnect") !== -1 ? "Disconnect" : "Quick connect")
    t.eq(C.told(t), "", "after the next action")
    t.key(Qt.Key_Escape); t.eq(t.panel.opened, false, "Esc with nothing over the map")
  } },
  { id: "ACT-83", state: "off", vars: ["CONNECT_SECONDS=1"], title: "A double click on Quick connect, Pause, a length and Disconnect, and Enter twice, press that one button; later, at another button or after another key the second press counts", run: function(t) {
    function at(text) { return t.button(text) || t.find(function(i) { return i.text === text && i.selected !== undefined && i.visible && i.width > 0 }) }
    function twice(text) {
      var b = at(text), page = t.panel.keyCatcher, p = b.mapToItem(page, b.width / 2, b.height / 2)
      t.move(page, p.x - 1, p.y); t.wait(20); t.move(page, p.x, p.y); t.wait(20)
      t.clickAt(page, p.x, p.y); t.wait(80); t.clickAt(page, p.x, p.y); t.wait(300)
    }
    function ran() { var c = C.switches(t); t.clearCalls(); return c }
    t.clearCalls()
    twice("Quick connect"); t.check(C.state(t, "connected"), "after Quick connect: " + t.vpn.connectionState); t.eq(ran(), ["nordvpn connect"], "Quick connect")
    t.wait(500); twice("Pause"); t.eq([t.panel.pauseOpen, ran()], [true, []], "Pause: the lengths, commands")
    t.wait(500); twice("1h"); t.check(C.state(t, "paused"), "after 1h: " + t.vpn.connectionState); t.eq(ran(), ["nordvpn pause 1h"], "1h")
    t.wait(500); twice("Disconnect"); t.check(C.state(t, "disconnected"), "after Disconnect: " + t.vpn.connectionState); t.eq(ran(), ["nordvpn disconnect"], "Disconnect")
    t.wait(500); t.panel.gate.hover("main", { mainIndex: 0 })
    t.key(Qt.Key_Return); t.key(Qt.Key_Return); t.check(C.state(t, "connected"), "after Enter twice: " + t.vpn.connectionState); t.eq(ran(), ["nordvpn connect"], "Enter twice")
    // Pause, to the right, the next length: three keys as fast as a hand can.
    t.wait(500); t.eq([t.panel.area, t.panel.mainIndex], ["main", 0], "cursor on Reconnect")
    t.key(Qt.Key_Right); t.key(Qt.Key_Return); t.key(Qt.Key_Left); t.key(Qt.Key_Return)
    t.check(C.state(t, "paused"), "after Enter, ←, Enter: " + t.vpn.connectionState); t.eq(ran(), ["nordvpn pause 30m"], "Enter, ←, Enter")
  } },
  { id: "ACT-82", state: "connected", vars: ["PQ=disabled"], title: "The title says what did not work: a connect, a pause, a setting; with no answer in time only that, since the disconnect may still go through; a note has the name of its setting, and what it stands under comes back when it is closed", run: function(t) {
    function title() { var i = t.find(function(i) { return i.objectName === "noticeTitle" && i.visible }); return i ? i.text : "" }
    function failed() { t.until(function() { return t.vpn.lastError !== "" }, 4000); t.wait(50); var s = title(); t.vpn.lastError = ""; return s }
    var seen = []
    t.vpn.commandLimitMs = 1500; t.setVar("DISCONNECT_SECONDS=2"); press(t, "Disconnect")
    t.check(t.until(function() { return t.vpn.lastError !== "" }, 4000) && C.state(t, "disconnected"), "stopped, and the VPN went off all the same")
    seen.push(failed()); t.setVar("DISCONNECT_SECONDS="); t.vpn.commandLimitMs = 40000
    t.vpn.pause("5m"); seen.push(failed())
    t.setVar("SET_FAIL=No."); t.vpn.setOption("tray", false); seen.push(failed()); t.setVar("SET_FAIL=")
    t.setVar("CONNECT_FAIL=No."); t.vpn.connectTo({ kind: "recommended" }); seen.push(failed())
    t.eq(seen, ["NordVPN does not answer", "Could not pause", "Setting not changed", "Could not connect"], "titles")
    t.vpn.restartNote = true; t.vpn.subnetNote = true; t.vpn.lastError = "No."; t.wait(50)
    seen = [title()]; for (var i = 0; i < 3; i++) { t.key(Qt.Key_Escape); t.wait(50); seen.push(title()) }
    t.eq([seen, t.panel.opened], [["Could not connect", "Firewall mark", "Allowlist", ""], true], "one after the other, open")
  } },

  { id: "ACT-75", state: "paused", closed: true, vars: ["PAUSE_LEFT=3", "CONNECT_FAIL_LATE=no"], settings: { favorites: [], recent: [], refreshIntervalSec: 600 }, title: "One status with no answer while the panel is closed does not lose why the pause or the connect failed; a change of the VPN after it still does", run: function(t) {
    t.check(t.until(function() { return t.vpn.lastError !== "" }, 9000), "the pause did not fail")
    t.wait(300)
    C.silentOnce(t)
    t.panel.open()
    C.error(t, C.NOT_BACK)
    function fails() {
      t.start("connected", { closed: true, vars: ["CONNECT_FAIL=" + REFUSED], settings: { favorites: [], recent: [], refreshIntervalSec: 600 } })
      t.vpn.connectTo({ kind: "country", code: "DE", name: "Germany" })
      t.check(t.until(function() { return t.vpn.lastError !== "" }, 3000), "the connect did not fail")
      t.wait(300)
      C.silentOnce(t)
    }
    fails()
    t.panel.open()
    C.error(t, REFUSED)
    fails()
    t.setVar("CONNECT_FAIL=", "CONNECT_SECONDS=0"); t.fake("connect nl")
    t.panel.open()
    t.check(t.until(function() { return C.hero(t).indexOf("🇳🇱 ") === 0 }, 2000), "an old error over a new connection: " + C.hero(t))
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
  { id: "ACT-42", state: "off", vars: ["CONNECT_FAIL=" + REFUSED], title: "A failed connect", run: function(t) {
    var before = t.settings.recent.slice()
    C.clickRow(t, "Germany")
    t.until(function() { return t.vpn.lastError !== "" }, 4000)
    C.warned(t, REFUSED)
    t.eq(t.settings.recent, before, "recent")
  } },
  { id: "ACT-64", state: "off", vars: ["CONNECT_SECONDS=1"], title: "A connect goes from Connecting to the server at once, with no Not secured and no Quick connect between them", run: function(t) {
    // The last status is from before the connect, as with one shorter than a poll.
    C.pollSlowly(t)
    C.clickRow(t, "Germany")
    t.check(t.until(function() { return t.vpn.connecting }, 1500), "the connect did not start")
    var heads = C.seen(t, function() { return C.hero(t).replace(/#.*/, "#") + " " + t.vpn.connecting }, function() { return t.vpn.connected }, 5000)
    t.eq(heads.length, 2, "heads " + JSON.stringify(heads))
    t.check(C.hero(t).indexOf("🇩🇪 ") === 0 && !t.vpn.connecting, "head after: " + C.hero(t))
    press(t, "Disconnect")
    t.check(C.state(t, "disconnected") && C.hero(t) === "Not secured", "head after a disconnect: " + C.hero(t))
  } },
  { id: "ACT-55", state: "off", vars: ["CONNECT_SECONDS=99", "CONNECT_TIMEOUT=1"], title: "A connect that finds no way through: NordVPN's reason, not its line \"Connecting to Germany #1234\"", run: function(t) {
    C.clickRow(t, "Germany")
    C.error(t, "We couldn't connect you to the VPN. Please check your internet connection and try again.")
    t.eq(C.errorPage(t), "Get help", "link")
    C.openErrorPage(t, "https://support.nordvpn.com/")
  } },
  { id: "ACT-71", state: "off", vars: ["CONNECT_LIMIT=0"], title: "The link under an error by keys: Up from the buttons, Enter opens NordVPN's help guide and closes the panel; Down goes back, and the next press takes the link away", run: function(t) {
    t.key(Qt.Key_Return)
    C.error(t, C.TOO_MANY)
    C.state(t, "disconnected")
    t.key(Qt.Key_Up)
    t.check(C.errorLink(t).hasCursor && !t.button("Quick connect").hasCursor, "cursor not on the link")
    t.key(Qt.Key_Left); t.key(Qt.Key_Up)
    t.check(C.errorLink(t).hasCursor, "Left or Up moved the cursor off the link")
    t.key(Qt.Key_Down)
    t.check(!C.errorLink(t).hasCursor && t.button("Quick connect").hasCursor, "Down is not back on the button")
    t.key(Qt.Key_Up); t.clearCalls(); t.key(Qt.Key_Return)
    t.check(C.called(t, "open https://support.nordvpn.com/hc/en-us/articles/47181405478417"), "no help guide: " + t.calls())
    t.check(t.until(function() { return !t.panel.opened }, 2000), "the panel stayed open over the browser")
    t.eq(connects(t), [], "Enter on the link connects")
    t.setVar("CONNECT_LIMIT="); t.setVar("CONNECT_SECONDS=3")
    t.panel.open(); t.wait(200)
    t.eq(C.errorPage(t), "", "a link with no error")
    t.vpn.lastError = C.TOO_MANY; t.wait(50)
    t.key(Qt.Key_Up)
    t.vpn.connectTo({ kind: "recommended" })
    t.check(t.until(function() { return t.vpn.connecting && C.errorPage(t) === "" && t.button("Cancel").hasCursor }, 2000), "the link stays, or the cursor is lost")
  } },
  { id: "ACT-72", state: "off", vars: ["CONNECT_FAIL=Your account has expired. Renew your subscription now to continue enjoying the ultimate privacy and security with NordVPN. https://my.nordaccount.com/plans/?trusted_pass_token=fake-pass&owner_id=nordvpn."], title: "An expired plan: a link to Nord Account's plans, without the pass in the client's own link", run: function(t) {
    C.clickRow(t, "Germany")
    C.error(t, "Your account has expired. Renew your subscription now to continue enjoying the ultimate privacy and security with NordVPN.")
    t.eq(C.errorPage(t), "Renew subscription", "link")
    C.openErrorPage(t, "https://my.nordaccount.com/plans/?product_group=nordvpn&login_target=nordvpn&redirect_uri=nordvpn://claim-online-purchase")
    t.eq(t.calls().filter(function(c) { return /fake-pass|trusted_pass/.test(c) && c.indexOf("nordvpn ") !== 0 }), [], "commands with the pass")
  } },
  { id: "ACT-56", state: "connected", vars: ["CONNECT_LIMIT=0"], release: "99.0.0", title: "Too many connects: the panel says to wait, with a link to the help guide, beside the Update button and What's new, and the panel does not connect again by itself", run: function(t) {
    t.check(t.until(function() { return t.vpn.updateVersion !== "" }, 3000), "no update found")
    var before = t.settings.recent.slice()
    C.clickRow(t, "Germany")
    C.error(t, C.TOO_MANY)
    t.check(C.state(t, "disconnected"), "state " + t.vpn.connectionState)
    t.wait(2500)
    t.eq(connects(t), ["nordvpn connect de"], "connects")
    t.eq(t.settings.recent, before, "recent")
    t.eq([C.errorPage(t), t.shows("What's new in 99.0.0")], ["Open help guide", true], "link, What's new")
    t.vpn.lastError = ""; t.wait(50)
    t.eq([C.errorPage(t), t.shows("What's new in 99.0.0")], ["", true], "with no error: link, What's new")
  } },
  { id: "ACT-43", state: "off", vars: ["CONNECT_SECONDS=0"], settings: { favorites: [], recent: [] }, title: "Seven places: the last six, newest first", run: function(t) {
    C.setView(t, "locations")
    ;["Poland", "Germany", "Netherlands", "Sweden", "France", "Japan", "Germany"].forEach(function(name) {
      C.clickRow(t, name)
      t.until(function() { return !t.vpn.busy && t.vpn.connected && t.vpn.status.country === name }, 4000)
      t.wait(150)
    })
    t.eq(t.settings.recent, ["c:DE", "c:JP", "c:FR", "c:SE", "c:NL", "c:PL"], "recent")
  } },

  // A press while another command runs
  { id: "ACT-47", state: "off", vars: ["CONNECT_SECONDS=3"], settings: { favorites: [], recent: [] }, title: "While Germany connects no place can be pressed, and each looks so; its star can", run: function(t) {
    C.setView(t, "locations")
    t.check(places(t).every(function(p) { return p.opacity === 1 }), "dimmed before the connect")
    C.clickRow(t, "Germany")
    C.connectStarted(t)
    t.check(t.until(function() { return places(t).length > 3 && places(t).every(function(p) { return p.opacity < 0.7 }) }, 1000), "places not dimmed")
    C.clickRow(t, "Sweden")
    t.key(Qt.Key_Return)
    t.panel.quickConnect()
    t.check(t.panel.recents.length === 0 && t.panel.favorites.length === 0, "saved a place")
    t.panel.focusSearch(); t.key(Qt.Key_S, Qt.ControlModifier)
    t.eq(t.panel.favorites, ["c:SE"], "star")
    t.check(t.until(function() { return t.vpn.connected }, 5000), "not connected")
    t.eq(t.vpn.status.country, "Germany", "ended on")
    t.eq(connects(t), ["nordvpn connect de"], "connects")
    t.check(C.notCalled(t, "nordvpn disconnect", 0), "disconnected")
    t.check(t.until(function() { return places(t).every(function(p) { return p.opacity === 1 }) }, 1000), "still dimmed")
  } },
  { id: "ACT-48", state: "off", vars: ["SET_SECONDS=3"], title: "A click on Germany while Kill Switch is being saved connects at once", run: function(t) {
    t.vpn.setOption("killswitch", true)
    C.clickRow(t, "Germany")
    t.check(C.called(t, "nordvpn connect de", 1000), "no connect: " + t.calls())
    t.check(t.until(function() { return t.vpn.connected }, 1500), "not connected before the setting was saved")
    t.check(t.until(function() { return t.vpn.vpnSettings.killSwitch }, 4000), "Kill Switch not saved")
  } },
  { id: "ACT-49", state: "off", vars: ["SET_SECONDS=1.5"], title: "A click on Germany after a new protocol connects once the protocol is saved", run: function(t) {
    t.vpn.setProtocol("openvpn_udp")
    C.clickRow(t, "Germany")
    t.eq(C.hero(t), "🇩🇪 Connecting to Germany…", "head")
    t.eq(C.mainTexts(t), ["Cancel"], "buttons")
    t.wait(800)
    t.eq(connects(t), [], "connected before the protocol was saved")
    t.check(C.called(t, "nordvpn connect de", 2000), "no connect: " + t.calls())
    t.check(C.state(t, "connected"), "not connected")
  } },
  { id: "ACT-50", state: "off", vars: ["CONNECT_SECONDS=4"], title: "Cancel on a connect from a terminal disconnects when it has ended, says so, and can be pressed again", run: function(t) {
    C.elsewhere(t, "connect se")
    t.check(C.connectStarted(t), "no connecting")
    t.check(places(t).every(function(p) { return p.opacity < 1 }) || t.until(function() { return places(t).every(function(p) { return p.opacity < 0.7 }) }, 500), "places not dimmed")
    t.check(t.shows("Finding the server"), "caption before")
    t.clearCalls()
    press(t, "Cancel")
    t.check(C.called(t, "nordvpn disconnect", 1000), "no disconnect")
    t.check(t.shows("The VPN disconnects when this attempt ends"), "caption: " + t.panel.mainCaption)
    t.eq(C.mainTexts(t), ["Cancel"], "buttons")
    pressLater(t, "Cancel")
    t.check(t.until(function() { return disconnects(t) === 2 }, 1000), "the second press asked for nothing")
    t.wait(200)
    t.eq([t.vpn.lastError, t.vpn.queue.commands.length], ["", 1], "error, commands after the second press")
    t.check(C.state(t, "disconnected", 6000), "not disconnected")
    t.eq(t.vpn.lastError, "", "error")
  } },
  { id: "ACT-53", state: "off", vars: ["CONNECT_SECONDS=99", "LOOKUP_SECONDS=0.5"], title: "Cancel in the first moment of a connect, when NordVPN loses it, is sent again", run: function(t) {
    t.click(t.button("Quick connect"))
    t.check(C.called(t, "nordvpn connect", 1000), "no connect")
    pressLater(t, "Cancel")
    t.check(t.until(function() { return !t.vpn.busy }, 2500), "the connect still runs")
    t.check(C.state(t, "disconnected", 2000), "still " + t.vpn.connectionState)
    t.eq([t.vpn.lastError, disconnects(t)], ["", 0], "error, disconnects")
  } },
  { id: "ACT-54", state: "connected", vars: ["DISCONNECT_SECONDS=99"], title: "A disconnect that hangs is stopped at the time limit, and says so; the buttons work again", run: function(t) {
    t.vpn.commandLimitMs = 1500
    press(t, "Disconnect")
    t.check(C.called(t, "nordvpn disconnect", 1000), "no disconnect")
    t.check(t.until(function() { return !t.vpn.busy }, 4000), "the disconnect still runs")
    t.eq(C.told(t), "NordVPN did not answer. Try again", "over the map")
    t.setVar("DISCONNECT_SECONDS=")
    press(t, "Disconnect")
    t.check(C.state(t, "disconnected"), "not disconnected")
    t.eq(t.vpn.lastError, "", "error")
  } },
  { id: "ACT-52", state: "off", title: "The client is gone: a press says so, and the next one works when it is back", run: function(t) {
    var bin = JSON.stringify(t.work + "/bin/nordvpn")
    t.sh("mv " + bin + " " + bin + ".off")
    t.vpn.connectTo({ kind: "recommended" })
    // The error of the press, or the next poll was faster: Not installed takes its place.
    t.check(t.until(function() { return !t.vpn.busy && (t.vpn.lastError !== "" || C.hero(t) === "Not installed") }, 2000), "the connect never ends, or says nothing")
    t.sh("mv " + bin + ".off " + bin)
    t.vpn.connectTo({ kind: "recommended" })
    t.check(C.state(t, "connected"), "not connected")
  } },
  { id: "ACT-51", state: "off", closed: true, vars: ["CONNECT_SECONDS=3"], settings: { favorites: [], recent: [], refreshIntervalSec: 600 }, title: "A connect that NordVPN refuses because another one runs says so and is no recent place", run: function(t) {
    // The panel has not seen the other connect yet: it polls rarely here.
    C.elsewhere(t, "connect se")
    t.sh("until grep -q STATUS=connecting \"$FAKE_NORDVPN_DIR/state\"; do sleep 0.02; done")
    t.vpn.connectTo({ kind: "country", code: "DE", name: "Germany" })
    t.check(t.until(function() { return t.vpn.lastError !== "" }, 2000), "no error")
    t.eq(C.told(t), "Connecting to NordVPN is already in progress.", "over the map")
    t.eq([t.settings.recent, t.vpn.pendingKey], [[], ""], "recent, place")
  } },
]
