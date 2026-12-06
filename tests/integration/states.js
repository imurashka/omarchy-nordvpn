.pragma library
.import "common.js" as C

// What the panel shows in each state of the client, block by block: the head,
// the map, the caption and buttons under it, the numbers, the message line,
// the setup or sign-in card. Every text must say what is really going on.
// The blocks never come and go with the connection, so the panel keeps one
// height while NordVPN works; only setup and sign-in replace the lower blocks.

function glyph(t) { return t.find(function(i) { return String(i.parent).indexOf("HeroBar") === 0 && i.text === t.panel.barGlyph }) }
function protocolText(t) { return t.find(function(i) { return i.font && i.font.letterSpacing > 1 && i.text !== undefined && String(i.parent).indexOf("QQuickRow") === 0 && i.text !== "NordVPN" }) }
function quickConnect(t) { t.key(Qt.Key_Return) }

var cases = [
  { id: "ST-01", state: "connected", title: "The head while connected", run: function(t) {
    var g = glyph(t)
    t.check(g && C.sameColor(g.color, t.panel.accent) && g.opacity === 1, "glyph not accent at full opacity")
    t.check(t.shows("NordVPN"), "no title")
    t.eq(protocolText(t) ? protocolText(t).text : "", "NORDLYNX", "protocol")
    t.eq(C.hero(t), "🇵🇱 Warsaw, Poland · " + C.LTR("#282"), "line")
  } },
  { id: "ST-22", state: "off", title: "Connected through Fastest server: the way in, then the place", run: function(t) {
    quickConnect(t)
    C.state(t, "connected")
    t.eq(C.hero(t), C.QUICK + " Fastest server › 🇵🇱 Warsaw, Poland · " + C.LTR("#318"), "line")
  } },
  { id: "ST-23", state: "off", title: "Connected through Onion Over VPN: the group, then the place", run: function(t) {
    C.setView(t, "specialty")
    t.click(t.card("Onion Over VPN"))
    C.state(t, "connected")
    var h = C.hero(t)
    t.check(h.indexOf("Onion Over VPN › ") !== -1 && h.indexOf("Zurich, Switzerland") !== -1, "line " + h)
  } },
  { id: "ST-24", state: "off", title: "Fastest server stays the way in after the client reconnects to the same server", run: function(t) {
    quickConnect(t)
    C.state(t, "connected")
    t.setVar("STATUS=connecting")
    t.wait(1500)
    t.setVar("STATUS=connected")
    C.state(t, "connected")
    t.wait(1200)
    t.check(C.hero(t).indexOf("Fastest server › ") !== -1, "line " + C.hero(t))
  } },
  { id: "ST-02", state: "double", title: "Double VPN: entry flag, exit flag, exit place", run: function(t) {
    t.eq(C.hero(t), "🇬🇧 › 🇳🇱 Amsterdam, Netherlands · " + C.LTR("#10"), "line")
  } },
  { id: "ST-03", state: "off", title: "Off: open shield at 60%, Not protected, no flag", run: function(t) {
    var g = glyph(t)
    t.check(g && C.sameColor(g.color, t.panel.foreground) && Math.abs(g.opacity - 0.6) < 0.01, "glyph")
    t.eq(t.panel.heroLine.lead, "", "lead")
    t.eq(t.panel.heroLine.text, "Not protected", "line")
  } },
  { id: "ST-04", state: "off", vars: ["CONNECT_SECONDS=4"], title: "Connecting after Quick connect", run: function(t) {
    quickConnect(t)
    t.until(function() { return t.vpn.connecting }, 2000)
    t.eq(C.hero(t), C.QUICK + " Connecting to Fastest server…", "line")
  } },
  { id: "ST-05", state: "off", vars: ["CONNECT_SECONDS=4"], title: "Connecting after a click on Germany", run: function(t) {
    C.clickRow(t, "Germany")
    t.until(function() { return t.vpn.connecting }, 2000)
    t.eq(C.hero(t), "🇩🇪 Connecting to Germany…", "line")
  } },
  { id: "ST-06", state: "off", vars: ["CONNECT_SECONDS=4"], title: "Connecting after a click on Double VPN", run: function(t) {
    C.clickRow(t, "Double VPN")
    t.until(function() { return t.vpn.connecting }, 2000)
    t.eq(C.hero(t), "\u{F0D3C} Connecting to Double VPN…", "line")
  } },
  { id: "ST-07", state: "connecting", title: "Connecting started from a terminal", run: function(t) {
    t.eq(C.hero(t), "Connecting…", "line")
  } },
  { id: "ST-08", state: "paused", vars: ["PAUSE_LEFT=272"], title: "Paused with time left, counting down", run: function(t) {
    var g = glyph(t)
    t.check(g && Math.abs(g.opacity - 0.6) < 0.01, "glyph opacity")
    t.check(/^Paused · 4:3[12] left$/.test(C.hero(t)), "line " + C.hero(t))
    var first = C.hero(t)
    t.wait(1100)
    t.check(C.hero(t) !== first, "does not count down")
  } },
  { id: "ST-09", state: "paused", vars: ["PAUSE_LEFT=3723"], title: "Paused for over an hour", run: function(t) {
    t.check(/^Paused · 1:02:0[23] left$/.test(C.hero(t)), "line " + C.hero(t))
  } },
  { id: "ST-10", blocked: "6.1.1 always prints Pause time left while paused; Labels.stateText covers the line in node" },
  { id: "ST-11", state: "blocked", title: "Kill Switch blocking", run: function(t) {
    var g = glyph(t)
    t.check(g && C.sameColor(g.color, t.panel.urgent), "glyph not urgent")
    t.eq(g ? g.text : "", "\u{F0ECC}", "glyph")
    t.eq(C.hero(t), "Kill Switch is blocking the internet", "line")
  } },
  { id: "ST-12", state: "daemon-down", title: "Daemon down", run: function(t) {
    var g = glyph(t)
    t.check(g && C.sameColor(g.color, t.panel.urgent) && g.text === "\u{F0ADD}", "glyph")
    t.eq(C.hero(t), "Service not running", "line")
    t.eq(protocolText(t) ? protocolText(t).text : "", "", "protocol")
  } },
  { id: "ST-13", state: "no-access", title: "No access", run: function(t) {
    var g = glyph(t)
    t.check(g && C.sameColor(g.color, t.panel.urgent) && g.text === "\u{F0BC5}", "glyph")
    t.eq(C.hero(t), "No access to the service", "line")
    t.eq(protocolText(t) ? protocolText(t).text : "", "", "protocol")
  } },
  { id: "ST-14", state: "off", installed: false, title: "Not installed", run: function(t) {
    t.eq(C.hero(t), "Not installed", "line")
    t.eq(protocolText(t) ? protocolText(t).text : "", "", "protocol")
  } },
  { id: "ST-15", state: "signed-out", title: "Signed out", run: function(t) {
    t.eq(C.hero(t), "Signed out", "line")
    t.eq(protocolText(t) ? protocolText(t).text : "", "", "protocol")
  } },
  { id: "ST-16", state: "off", title: "The protocol beside the title follows the setting", run: function(t) {
    var seen = []
    ;["openvpn_udp", "openvpn_tcp", "nordwhisper"].forEach(function(p) {
      t.setVar("PROTOCOL=" + p)
      t.vpn.refreshDetails()
      t.wait(600)
      seen.push(protocolText(t) ? protocolText(t).text : "")
    })
    t.eq(seen, ["UDP", "TCP", "WHISPER"], "protocols")
  } },
  { id: "ST-17", state: "off", title: "Off still shows the protocol", run: function(t) {
    t.eq(protocolText(t) ? protocolText(t).text : "", "NORDLYNX", "protocol")
  } },
  { id: "ST-18", state: "connected", vars: ["NO_COUNTRY=1"], title: "Connected without a Country line", run: function(t) {
    t.eq(C.hero(t), "Protected", "line")
  } },
  { id: "ST-19", state: "connected", catalog: "none", title: "Connected to a country the catalog does not know", run: function(t) {
    t.eq(C.hero(t), "Warsaw, Poland · " + C.LTR("#282"), "line")
  } },
  { id: "ST-20", state: "connected", language: "ar", title: "Arabic keeps #282", run: function(t) {
    t.check(t.panel.heroLine.text.indexOf(C.LTR("#282")) !== -1, "number not isolated: " + t.panel.heroLine.text)
  } },
  { id: "ST-21", state: "connected", title: "A long place elides, never wraps", run: function(t) {
    var line = t.find(function(i) { return i.text === t.panel.heroLine.text && i.elide !== undefined })
    // Text.ElideRight is 1, Text.NoWrap 0.
    t.check(line && line.elide === 1 && line.wrapMode === 0, "line can wrap")
  } },

  // The map
  { id: "MAP-01", blocked: "the map's dots are painted on a canvas; checked by eye with tools/look-panel.sh --state off" },
  { id: "MAP-02", blocked: "canvas painting; checked by eye with tools/look-panel.sh --state double" },
  { id: "MAP-03", blocked: "canvas painting; the two-dot rule is Geo.js, covered in node" },
  { id: "MAP-04", blocked: "canvas animation" },
  { id: "MAP-05", state: "connected", title: "Paused: the map knows where the paused connection was", run: function(t) {
    t.click(t.button("Pause"))
    t.click(t.button("5m"))
    C.state(t, "paused")
    var map = t.find(function(i) { return i.serverPoint !== undefined })
    t.check(map && map.serverPoint, "the map has no place while paused")
  } },
  { id: "MAP-06", blocked: "canvas painting; the urgent color is chosen in WorldMap.qml from vpn.blocked" },
  { id: "MAP-07", blocked: "Geo.js, covered in node (tests/unit/geo.test.mjs)" },
  { id: "MAP-08", blocked: "Geo.js, covered in node (tests/unit/geo.test.mjs)" },
  { id: "MAP-09", blocked: "an attached property; WorldMap.qml sets LayoutMirroring.enabled: false, seen in tools/look-panel.sh --language ar" },
  { id: "MAP-11", state: "off", installed: false, title: "Not installed hides the map", run: function(t) {
    var card = t.find(function(i) { return String(i).indexOf("MapCard") === 0 })
    t.check(card && !card.visible, "map card shows")
  } },

  // The caption and the buttons under the map
  { id: "ST-30", state: "off", title: "Off: Your IP is visible, Quick connect filled", run: function(t) {
    t.check(t.shows("Your IP is visible"), "caption")
    t.eq(C.mainTexts(t), ["Quick connect"], "buttons")
    var b = t.button("Quick connect")
    t.check(b && b.selected, "not filled")
  } },
  { id: "ST-31", state: "connecting", title: "Connecting: Finding the server, Cancel", run: function(t) {
    t.check(t.shows("Finding the server"), "caption")
    t.eq(C.mainTexts(t), ["Cancel"], "buttons")
  } },
  { id: "ST-32", state: "connected", title: "Connected: the IP, three buttons, none filled", run: function(t) {
    t.check(t.shows("Your IP 187.15.162.116"), "caption")
    t.eq(C.mainTexts(t), ["Reconnect", "Pause", "Disconnect"], "buttons")
    t.check(!["Reconnect", "Pause", "Disconnect"].some(function(s) { var b = t.button(s); return b && b.selected }), "a button is filled")
  } },
  { id: "ST-33", state: "paused", title: "Paused: Resume now filled and Disconnect", run: function(t) {
    t.check(t.shows("Back on by itself when the time is up"), "caption")
    t.eq(C.mainTexts(t), ["Resume now", "Disconnect"], "buttons")
    t.check(t.button("Resume now") && t.button("Resume now").selected, "Resume now not filled")
  } },
  { id: "ST-34", state: "connected", title: "Pause opens the lengths, 5m lit", run: function(t) {
    t.click(t.button("Pause"))
    t.check(t.shows("Pause for how long?"), "caption")
    t.eq(t.panel.mainActions, ["5m", "15m", "30m", "1h"], "lengths")
    var b = t.find(function(i) { return i.text === "5m" && i.selected !== undefined && i.visible })
    t.check(b && b.selected, "5m not lit")
  } },
  { id: "ST-35", state: "blocked", title: "Blocked: the caption does not say the IP is visible", run: function(t) {
    t.check(!t.shows("Your IP is visible"), "says Your IP is visible")
    t.eq(C.mainTexts(t), ["Quick connect"], "buttons")
  } },
  { id: "ST-36", state: "connected", vars: ["NO_IP=1"], title: "No IP line: empty caption, same row height", run: function(t) {
    t.eq(t.panel.mainCaption, "", "caption")
    var main = t.find(function(i) { return String(i).indexOf("MainAction") === 0 })
    t.check(main && main.height > 0, "row")
  } },
  { id: "ST-37", state: "off", title: "One height in every state", run: function(t) {
    function height() { return Math.round(t.panel.find ? 0 : t.find(function(i) { return i.objectName === "lookPanelCard" }).height) }
    var heights = {}
    heights.off = height()
    ;["connecting", "connected", "paused", "blocked"].forEach(function(s) {
      t.fake("init " + s)
      t.vpn.refreshDetails()
      t.until(function() { return s === "blocked" ? t.vpn.blocked : t.vpn.connectionState === s }, 3000)
      t.wait(300)
      heights[s] = height()
    })
    t.fake("init connected")
    t.until(function() { return t.vpn.connected }, 3000)
    t.click(t.button("Pause"))
    t.wait(200)
    heights.pause = height()
    var values = Object.keys(heights).map(function(k) { return heights[k] })
    t.check(values.every(function(v) { return v === values[0] }), "heights " + JSON.stringify(heights))
  } },
  { id: "ST-38", blocked: "the fit of a translated button is a look; checked by eye with tools/look-panel.sh --language ru and lt" },
  { id: "ST-39", title: "Setup and sign-in states: no caption, no buttons", state: "daemon-down", run: function(t) {
    var bad = []
    ;["daemon-down", "no-access", "signed-out"].forEach(function(s) {
      t.start(s, {})
      var main = t.find(function(i) { return String(i).indexOf("MainAction") === 0 })
      if (main && main.visible && main.height > 0 && t.panel.vpn.installed) {
        // The map card holds the buttons; they must not show.
        if (C.mainTexts(t).length > 0 || t.panel.mainCaption !== "" && t.shows(t.panel.mainCaption)) bad.push(s)
      }
    })
    t.eq(bad, [], "states with a caption or buttons")
  } },

  // The numbers
  { id: "ST-50", state: "connected", title: "Connected: the four numbers", run: function(t) {
    t.until(function() { return t.vpn.serverLoad >= 0 }, 3000)
    var s = t.panel.stats.map(function(x) { return x.label + " " + x.value })
    t.check(/^Uptime 3:2\d:\d\d$/.test(s[0]), "uptime " + s[0])
    t.eq(s.slice(1), ["Down 1.81 GiB", "Up 3.26 GiB", "Load 42%"], "numbers")
    t.check(t.panel.stats[3].meter > 0.4, "no meter")
  } },
  { id: "ST-51", state: "off", title: "Off: four dashes", run: function(t) {
    t.eq(t.panel.stats.map(function(x) { return x.value }), ["—", "—", "—", "—"], "values")
    t.eq(t.panel.stats[3].meter, 0, "meter")
  } },
  { id: "ST-53", state: "connected", load: 85, title: "Load over 80% in the urgent color", run: function(t) {
    t.until(function() { return t.vpn.serverLoad === 85 }, 3000)
    t.wait(800)
    var meter = t.find(function(i) { return i.meter !== undefined && i.meter > 0.8 })
    var fill = t.panel.stats[3].meter > 0.8 && t.findAll(function(i) { return i.color !== undefined && i.width > 0 && C.sameColor(i.color, t.panel.urgent) && String(i).indexOf("QQuickRectangle") === 0 }) || []
    t.check(fill.length > 0, "no urgent meter")
  } },
  { id: "ST-54", state: "connected", load: "other", title: "The API answers about another server", run: function(t) {
    t.wait(1500)
    t.eq(t.panel.stats[3].value, "—", "load")
  } },
  { id: "ST-55", state: "paused", title: "Paused: four dashes", run: function(t) {
    t.eq(t.panel.stats.map(function(x) { return x.value }), ["—", "—", "—", "—"], "values")
  } },
  { id: "ST-56", state: "connected", title: "Uptime under an hour", run: function(t) {
    t.setVar("CONNECTED_AT=" + (Math.floor(Date.now() / 1000) - 245))
    t.wait(1300)
    t.check(/^4:0[5-7]$/.test(t.panel.stats[0].value), "uptime " + t.panel.stats[0].value)
  } },
  { id: "ST-57", state: "daemon-down", title: "The numbers card hides in setup states", run: function(t) {
    var shown = []
    ;[["daemon-down", {}], ["no-access", {}], ["signed-out", {}], ["off", { installed: false }]].forEach(function(p) {
      t.start(p[0], p[1])
      var card = t.find(function(i) { return String(i).indexOf("StatsCard") === 0 })
      if (card && card.visible) shown.push(p[0] + (p[1].installed === false ? " not installed" : ""))
    })
    t.eq(shown, [], "shows the numbers")
  } },

  // The message line
  { id: "ST-60", state: "off", vars: ["CONNECT_FAIL=Something broke: the server said no."], title: "A failed connect shows its first line in the urgent color", run: function(t) {
    C.clickRow(t, "Germany")
    t.until(function() { return t.vpn.lastError !== "" }, 4000)
    var line = t.find(function(i) { return i.text === "Something broke: the server said no." && i.visible })
    t.check(line && C.sameColor(line.color, t.panel.urgent) && line.maximumLineCount === 3, "message line")
  } },
  { id: "ST-61", state: "off", title: "A setting's line shows dim, then goes", run: function(t) {
    C.setView(t, "settings")
    t.panel.activateSetting("killswitch")
    t.until(function() { return t.vpn.actionStatus !== "" }, 3000)
    var line = t.find(function(i) { return i.text === t.vpn.actionStatus && i.visible && i.maximumLineCount === 3 })
    t.check(line && C.sameColor(line.color, t.panel.dim), "not dim: " + t.vpn.actionStatus)
    t.check(t.until(function() { return t.vpn.actionStatus === "" }, 5000), "stays")
  } },
  { id: "ST-62", state: "off", vars: ["CONNECT_FAIL=The specified server does not exist."], title: "An old error does not survive closing the panel", run: function(t) {
    C.clickRow(t, "Germany")
    t.until(function() { return t.vpn.lastError !== "" }, 4000)
    t.panel.close()
    t.wait(200)
    t.panel.open()
    t.wait(300)
    t.eq(t.vpn.lastError, "", "error")
  } },
  { id: "ST-63", state: "off", vars: ["CONNECT_FAIL=The specified server does not exist."], title: "An error clears when another action starts", run: function(t) {
    C.clickRow(t, "Germany")
    t.until(function() { return t.vpn.lastError !== "" }, 4000)
    t.setVar("CONNECT_FAIL=", "CONNECT_SECONDS=3")
    C.clickRow(t, "Sweden")
    t.wait(200)
    t.eq(t.vpn.lastError, "", "error")
  } },

  // Setup and sign-in
  { id: "ST-70", state: "off", installed: false, title: "Not installed: the setup card alone", run: function(t) {
    t.check(t.card("Set up NordVPN") && t.shows("The client is not installed. Opens a terminal that installs it and asks for your password"), "card")
    t.check(!t.panel.searchField.visible && !t.shows("Favorites") && !t.shows("j/k move") && !t.shows("Enter connect"), "search, tabs or hints show")
  } },
  { id: "ST-71", state: "daemon-down", title: "Daemon down: the setup card", run: function(t) {
    t.check(t.shows("The nordvpnd service is not running. Opens a terminal that starts it and asks for your password"), "card")
  } },
  { id: "ST-72", state: "no-access", title: "No access: the setup card", run: function(t) {
    t.check(t.shows("You may not use the nordvpnd service. Opens a terminal that adds you to the nordvpn group; then reboot"), "card")
  } },
  { id: "ST-73", state: "signed-out", title: "Signed out: the sign-in card alone", run: function(t) {
    t.check(t.card("Sign in to NordVPN") && t.shows("Opens a terminal that takes you to the browser and back"), "card")
    t.check(!t.panel.searchField.visible && !t.shows("Favorites"), "search or tabs show")
  } },
  { id: "ST-74", state: "daemon-down", title: "The setup or sign-in card has the cursor; Enter presses it", run: function(t) {
    var bad = []
    ;[["off", { installed: false }, "setup"], ["daemon-down", {}, "setup"], ["no-access", {}, "setup"], ["signed-out", {}, "signin"]].forEach(function(p) {
      t.start(p[0], p[1])
      t.wait(200)
      t.clearCalls()
      var hot = t.panel.hot(p[2])
      t.key(Qt.Key_Return)
      t.wait(400)
      var ran = t.calls().some(function(c) { return c.indexOf("terminal ") === 0 })
      if (!hot || !ran) bad.push(p[0] + (p[1].installed === false ? "/not-installed" : "") + (hot ? "" : " no cursor") + (ran ? "" : " Enter did nothing"))
    })
    t.eq(bad, [], "cards")
  } },

  // In the real bar, by hand (`bar`: the steps; tests/README.md)
  { id: "MAP-05", p: 2, bar: "State `paused` (the status prints only `Status` and `Pause time left`)",
    expected: "The map shows where the paused connection was, the arc dashed and still. Today the status names no place while paused, so the map can only know it from the panel" },
  { id: "MAP-10", p: 3, bar: "Panel open while connected",
    expected: "The packet moves smoothly; closing the panel stops the animation (no CPU use while closed)" },
  { id: "ST-52", p: 2, bar: "Panel open while connected",
    expected: "Uptime and traffic move every second" },
  { id: "ST-75", p: 1, bar: "Click the setup card",
    expected: "A floating terminal runs `omarchy-install-service-nordvpn`; when it ends and NordVPN works, the panel shows the normal blocks without a restart" },
  { id: "ST-76", p: 2, bar: "State `no-access`; run the setup card, do not reboot",
    expected: "The panel still shows `No access to the service`: the group applies after a new login. The card's text says to reboot" },
  { id: "ST-77", p: 1, bar: "Click the sign-in card; finish the login in the browser",
    expected: "The panel shows the normal blocks within 3 s of the login, without reopening" },
  { id: "ST-78", p: 2, bar: "Click the sign-in card; close the terminal without logging in",
    expected: "The panel stays on the sign-in card; after 2 minutes it stops checking the account" },
  { id: "ST-79", p: 2, bar: "Stop `nordvpnd` while the panel is open; start it again",
    expected: "The panel turns to `Service not running` within a second, then back to normal; settings, groups and account are read again" }
]
