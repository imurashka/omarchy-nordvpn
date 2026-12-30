.pragma library
.import "common.js" as C

// What the panel shows in each state of the client, block by block: the head,
// the map, the caption and buttons under it, the numbers, the message line,
// the setup or login card. Every text must say what is really going on.
// The blocks never come and go with the connection, so the panel keeps one
// height while NordVPN works; only setup and login replace the lower blocks.

function glyph(t) { return t.find(function(i) { return String(i.parent).indexOf("HeroBar") === 0 && i.text === t.panel.barGlyph }) }
// The protocol beside the title, or "".
function protocolText(t) { var i = t.find(function(i) { return i.font && i.font.letterSpacing > 1 && i.text !== undefined && String(i.parent).indexOf("QQuickRow") === 0 && i.text !== "NordVPN" }); return i ? i.text : "" }
function quickConnect(t) { t.key(Qt.Key_Return) }
// Home on the map from the time zone `zone`, over whatever the machine's is.
function home(t, zone) {
  t.until(function() { return t.vpn.zonePath !== "" }, 300)
  t.vpn.zonePath = "/usr/share/zoneinfo/" + zone
}
function cities(places) { return (places || []).map(function(p) { return p ? p.city : null }) }
var AMSTERDAM = ["COUNTRY=Netherlands", "CITY=Amsterdam", "SERVER=Netherlands #900", "HOST=nl900.nordvpn.com"]
// Before the name of the user's own city.
var HOUSE = "\u{F02DC} "
function checkMapLabel(t, m, city, point, radius, side) {
  var label = C.textItem(t, city, m)
  t.check(label && point, city + ": no label or marker")
  if (!label || !point) return
  var at = label.mapToItem(m, 0, 0)
  var right = at.x + label.width
  var gap = side === "right" ? at.x - (point.x + radius) : point.x - radius - right
  t.check(gap >= 2, city + ": label and marker gap " + gap + " px on the " + side)
  t.check(at.x >= 0 && right <= m.width && at.y >= 0 && at.y + label.height <= m.height, city + ": label leaves the map")
}
function terminalRan(t, line) { return t.until(function() { return t.calls().indexOf("terminal " + line) !== -1 }, 3000) }
// The buttons under the map fit their labels uncut, and fill the row.
function buttonsFit(t) {
  var main = C.block(t, "MainAction")
  var buttons = t.findAll(function(i) { return i.iconText !== undefined && i.visible && i.width > 0 && i.parent && i.parent.parent === main })
  t.eq(buttons.length, 3, "buttons")
  t.eq(buttons.filter(function(b) { return b.implicitWidth > b.width + 0.5 }).map(function(b) { return b.text + " " + Math.ceil(b.implicitWidth) + " in " + b.width }), [], "cut buttons")
  var row = buttons.length ? buttons[0].parent : null
  var right = Math.max.apply(null, buttons.map(function(b) { return b.x + b.width }))
  t.check(row && Math.abs(right - row.width) < 1, "the row is not full: " + right + " of " + (row ? row.width : 0))
}

// What must be so while NordVPN does not answer: nothing that says how the
// VPN is, and nothing to press.
function checkNoAnswer(t) {
  var g = glyph(t), m = C.map(t)
  t.check(g && g.text === "\u{F0ECD}" && C.sameColor(g.color, t.panel.urgent), "glyph")
  t.check(t.shows("Your VPN may still be on"), "no help")
  t.eq([t.vpn.connectionState, m.mode, m.serverShown, C.mainTexts(t)], ["unknown", "off", false, []], "state, map, server, buttons")
  t.check(!t.shows("Not secured") && !t.shows("Your IP") && !t.shows("NORDLYNX"), "a VPN state shows")
  t.check(!t.panel.searchField.visible && !t.shows("Favorites") && !t.card("Set up NordVPN"), "search, tabs or setup show")
}

var cases = [
  { id: "ST-01", state: "connected", title: "Connected: the shield in the accent, the protocol, the flag and the place with its server", run: function(t) {
    var g = glyph(t)
    t.check(g && C.sameColor(g.color, t.panel.accent) && g.opacity === 1, "glyph not accent at full opacity")
    t.check(t.shows("NordVPN"), "no title")
    t.eq(protocolText(t), "NORDLYNX", "protocol")
    var head = g ? g.parent : null
    t.check(head && C.textItem(t, "🇵🇱", head), "no Poland flag in the head")
    t.check(head && C.textItem(t, "Warsaw · " + C.LTR("#282"), head), "no connected place in the head")
  } },
  { id: "ST-22", state: "off", title: "Connected through Fastest server: the way in, then the place", run: function(t) {
    quickConnect(t)
    C.state(t, "connected")
    t.eq(C.hero(t), C.QUICK + " Fastest server › 🇵🇱 Warsaw · " + C.LTR("#318"), "line")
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
  { id: "ST-02", state: "double", title: "Double VPN: the entry, then the exit place", run: function(t) {
    t.eq(C.hero(t), "🇬🇧 United Kingdom › 🇳🇱 Amsterdam · " + C.LTR("#10"), "line")
  } },
  { id: "ST-03", state: "off", title: "Off: crossed shield at 60%, Not secured, no flag", run: function(t) {
    var g = glyph(t)
    t.check(g && C.sameColor(g.color, t.panel.foreground) && Math.abs(g.opacity - 0.6) < 0.01, "glyph")
    t.eq(t.panel.heroLine.lead, "", "lead")
    t.eq(t.panel.heroLine.text, "Not secured", "line")
  } },
  { id: "ST-07", state: "connecting", title: "Connecting started from a terminal: the head says Connecting… and no place", run: function(t) {
    t.eq(C.hero(t), "Connecting…", "line")
  } },
  { id: "ST-08", state: "paused", vars: ["PAUSE_LEFT=279"], title: "Paused: the head has the time left, which counts down", run: function(t) {
    var g = glyph(t)
    t.check(g && Math.abs(g.opacity - 0.6) < 0.01, "glyph opacity")
    t.check(/^Paused · 4:3[0-9] left$/.test(C.hero(t)), "line " + C.hero(t))
    var first = C.hero(t)
    t.wait(1100)
    t.check(C.hero(t) !== first, "does not count down")
  } },
  { id: "ST-09", state: "paused", vars: ["PAUSE_LEFT=3729"], title: "Paused for over an hour: the time left has hours", run: function(t) {
    t.check(/^Paused · 1:02:0[0-9] left$/.test(C.hero(t)), "line " + C.hero(t))
  } },
  { id: "ST-11", state: "blocked", title: "Kill Switch blocks the internet: the head says so in the urgent color, and Quick connect is there", run: function(t) {
    var g = glyph(t)
    t.check(g && C.sameColor(g.color, t.panel.urgent), "glyph not urgent")
    t.eq(g ? g.text : "", "\u{F0ECC}", "glyph")
    t.eq([C.hero(t), t.panel.mainCaption, C.mainTexts(t)], ["Kill Switch is blocking the internet", "Fastest server", ["Quick connect"]], "line, where Quick connect goes, buttons")
  } },
  { id: "ST-16", state: "off", title: "The protocol beside the title follows the setting while the VPN is off", run: function(t) {
    var seen = []
    ;["openvpn_udp", "openvpn_tcp", "nordwhisper"].forEach(function(p) {
      t.setVar("PROTOCOL=" + p)
      t.vpn.refreshDetails()
      t.wait(600)
      seen.push(protocolText(t))
    })
    t.eq(seen, ["UDP", "TCP", "WHISPER"], "protocols")
  } },
  { id: "ST-17", state: "off", title: "Off: the head still has the protocol", run: function(t) {
    t.eq(protocolText(t), "NORDLYNX", "protocol")
  } },
  { id: "ST-18", state: "connected", vars: ["NO_COUNTRY=1"], title: "Connected with no Country line in the status: the head says Secured", run: function(t) {
    t.eq(C.hero(t), "Secured", "line")
  } },
  { id: "ST-19", state: "connected", catalog: "none", title: "Connected to a country the catalog does not know: its place in words, with no flag", run: function(t) {
    t.eq(C.hero(t), "Warsaw, Poland · " + C.LTR("#282"), "line")
  } },

  // The map
  { id: "MAP-01", state: "off", title: "Off: home on Warsaw, favorites as rings, no server, no arc", run: function(t) {
    home(t, "Europe/Warsaw")
    var m = C.map(t)
    t.eq([m.mode, m.home ? m.home.city : null, !!m.homePoint], ["off", "Warsaw", true], "mode, home")
    t.eq(cities(m.markers), ["Warsaw", "London", "New York"], "rings")
    t.eq([m.serverShown, m.arcShown], [false, false], "server, arc")
  } },
  { id: "MAP-02", state: "connected", vars: AMSTERDAM, title: "Connected to Amsterdam: the server in the accent, the arc, the packet moving", run: function(t) {
    home(t, "Europe/Warsaw")
    var m = C.map(t)
    t.until(function() { return m.server && m.server.city === "Amsterdam" }, 2000)
    t.eq([m.mode, m.server ? m.server.city : null, m.serverShown, m.arcShown, m.animating], ["on", "Amsterdam", true, true, true], "mode, server, dot, arc, motion")
    t.check(C.sameColor(m.accent, t.panel.accent), "not in the accent")
    var p = m.phase
    t.check(t.until(function() { return m.phase !== p }, 1000), "the packet stands still")
  } },
  { id: "MAP-03", state: "connected", title: "Connected to Warsaw from Warsaw: the server dot, no arc", run: function(t) {
    home(t, "Europe/Warsaw")
    var m = C.map(t)
    t.eq([m.server ? m.server.city : null, m.serverShown, m.hasArc, m.arcShown], ["Warsaw", true, false, false], "server, dot, arc")
  } },
  { id: "MAP-04", state: "off", vars: ["CONNECT_SECONDS=4"], title: "Connecting to Germany: the arc grows toward it", run: function(t) {
    home(t, "Europe/Warsaw")
    C.clickRow(t, "Germany")
    t.until(function() { return t.vpn.connecting }, 2000)
    var m = C.map(t)
    t.eq([m.mode, m.server ? m.server.country : null, m.arcShown, m.animating], ["connecting", "Germany", true, true], "mode, server, arc, motion")
    t.check(C.sameColor(m.accent, t.panel.accent), "not in the accent")
    var p = m.phase
    t.check(t.until(function() { return m.phase > p }, 1000), "the arc does not grow")
  } },
  { id: "MAP-05", state: "connected", vars: AMSTERDAM, title: "Paused: the map knows where the paused connection was, the arc dashed and still", run: function(t) {
    home(t, "Europe/Warsaw")
    t.click(t.button("Pause"))
    t.click(t.button("5m"))
    C.state(t, "paused")
    var m = C.map(t)
    t.eq([m.mode, m.server ? m.server.city : null, m.arcShown, m.animating], ["paused", "Amsterdam", true, false], "mode, server, arc, motion")
  } },
  { id: "MAP-06", state: "blocked", title: "Blocked: the accent parts of the map in the urgent color", run: function(t) {
    t.check(C.sameColor(C.map(t).accent, t.panel.urgent), "map not urgent")
  } },
  { id: "MAP-09", state: "connected", language: "ar", title: "Arabic: the map is not mirrored, America on the left", run: function(t) {
    var m = C.map(t)
    var ny = m.pointFor(m.markers[2])
    t.eq([m.mirrored, m.markers[2] ? m.markers[2].city : null], [false, "New York"], "mirrored, ring")
    t.check(ny && ny.x < m.width / 2, "New York not on the left")
  } },
  { id: "MAP-10", state: "connected", title: "The map moves while open; closing the panel stops it", run: function(t) {
    var m = C.map(t)
    t.check(m.animating, "no motion while open")
    t.panel.close()
    t.check(t.until(function() { return !m.animating }, 1000), "still moves when closed")
  } },
  { id: "MAP-12", state: "connected", vars: AMSTERDAM, title: "City labels leave room for the server and home rings", run: function(t) {
    // No home, whatever the time zone of this computer is.
    home(t, "UTC")
    var m = C.map(t)
    // Include the outer edge of the pulse at its largest size.
    checkMapLabel(t, m, "AMSTERDAM", m.serverPoint, Math.max(2.8, m.step * 0.65) + m.step * 2.6 + 0.75, "right")

    t.start("off")
    home(t, "Europe/Warsaw")
    m = C.map(t)
    checkMapLabel(t, m, HOUSE + "WARSAW", m.homePoint, Math.max(2.2, m.step * 0.5) + m.step * 0.9 + 0.5, "right")
  } },
  { id: "MAP-13", state: "connected", language: "ar",
    vars: ["COUNTRY=India", "CITY=Mumbai", "SERVER=India #100", "HOST=in100.nordvpn.com"],
    title: "In Arabic, a map label goes on the right when it fits and on the left at the edge",
    run: function(t) {
      var m = C.map(t)
      checkMapLabel(t, m, "MUMBAI", m.serverPoint, Math.max(2.8, m.step * 0.65) + m.step * 2.6 + 0.75, "right")

      t.start("connected", { vars: ["COUNTRY=New Zealand", "CITY=Auckland", "SERVER=New Zealand #100", "HOST=nz100.nordvpn.com"] })
      m = C.map(t)
      checkMapLabel(t, m, "AUCKLAND", m.serverPoint, Math.max(2.8, m.step * 0.65) + m.step * 2.6 + 0.75, "left")
    }
  },

  { id: "MAP-14", state: "connected", vars: AMSTERDAM, title: "The name of a city stands away from the other dot: Amsterdam with home in Warsaw, London, Berlin and, far away, Tokyo", run: function(t) {
    ;[["Europe/Warsaw", "WARSAW", "left", "right"], ["Europe/London", "LONDON", "right", "left"], ["Europe/Berlin", "BERLIN", "left", "right"], ["Asia/Tokyo", "TOKYO", "right", "left"]].forEach(function(one) {
      home(t, one[0])
      var m = C.map(t)
      t.check(t.until(function() { return C.textItem(t, HOUSE + one[1], m) !== null }, 2000), "no name at home in " + one[1])
      checkMapLabel(t, m, "AMSTERDAM", m.serverPoint, m.serverDotRadius + m.serverPulseReach + 0.75, one[2])
      checkMapLabel(t, m, HOUSE + one[1], m.homePoint, m.homeDotRadius + m.homePulseReach + 0.5, one[3])
    })
  } },
  { id: "MAP-15", state: "connected", vars: ["COUNTRY=Fiji", "CITY=Suva", "SERVER=Fiji #100", "HOST=fj100.nordvpn.com"], title: "At the map's edge the server's dot and ring are whole: Suva", run: function(t) {
    var m = C.map(t), canvas = t.find(function(i) { return i.reach !== undefined && i.parent === m })
    t.check(m.serverPoint && m.serverPoint.x + m.serverDotRadius > m.width - 2, "Suva is not at the edge")
    t.check(canvas.x + canvas.width >= m.serverPoint.x + m.serverDotRadius + m.serverPulseReach + 0.7, "the ring ends at " + (canvas.x + canvas.width))
  } },
  { id: "MAP-16", state: "connected", vars: ["COUNTRY=Australia", "CITY=Melbourne", "SERVER=Australia #100", "HOST=au100.nordvpn.com"], title: "The arc does not run through the name of a city that has room on its other side", run: function(t) {
    function look(name, side) {
      home(t, "Europe/Warsaw")
      var m = C.map(t), label = null
      t.check(t.until(function() { return (label = C.textItem(t, name, m)) !== null && m.arcShown }, 2000), "no " + name + ", or no arc")
      if (!label) return
      t.eq(label.onRight ? "right" : "left", side, name + " stands on the")
      for (var i = 0; i <= 48; i++) {
        var p = m.arcAt(i / 48)
        if (p.x > label.x && p.x < label.x + label.width && Math.abs(p.y - label.y - label.height / 2) < 4) { t.check(false, "the arc runs through " + name); break }
      }
    }
    look(HOUSE + "WARSAW", "left")
    t.start("connected", { vars: ["COUNTRY=Iceland", "CITY=Reykjavik", "SERVER=Iceland #100", "HOST=is100.nordvpn.com"] })
    look("REYKJAVIK", "left")
    look(HOUSE + "WARSAW", "right")
  } },
  { id: "MAP-17", state: "connected", vars: AMSTERDAM, title: "The arc of a new connect starts at home, wherever the packet of the last one was", run: function(t) {
    home(t, "Europe/Warsaw")
    var m = C.map(t), seen = []
    t.check(t.until(function() { return m.phase > 0.6 && m.phase < 0.9 }, 5000), "the packet does not move")
    m.phaseChanged.connect(function() { seen.push(m.phase) })
    m.mode = "connecting"
    t.until(function() { return seen.length > 3 }, 2000)
    t.check(seen.length > 3 && Math.max.apply(null, seen.slice(0, 4)) < 0.5, "phases " + seen.slice(0, 4))
  } },
  { id: "MAP-18", state: "off", vars: ["CONNECT_SECONDS=4"], title: "With the shell's animations off the arc is whole while the panel connects, with no packet on it", run: function(t) {
    home(t, "Europe/Warsaw")
    t.style.reduceMotion = true
    C.clickRow(t, "Germany")
    t.until(function() { return t.vpn.connecting }, 2000)
    var m = C.map(t), still = [m.arcShown, m.arcEnd, m.packetShown, m.animating]
    t.style.reduceMotion = false
    t.eq(still, [true, 1, false, false], "arc, how much of it, packet, motion")
    t.check(t.until(function() { return m.packetShown && m.arcEnd < 1 }, 1000), "the arc does not grow again")
  } },
  { id: "MAP-19", state: "connected", title: "The map is dark at once under an error, and comes back with a fade", run: function(t) {
    var m = C.map(t)
    C.say(t, { error: "Whoops" })
    t.eq(m.opacity, 0.16, "in the frame of the error")
    C.say(t, { error: "" })
    t.check(m.opacity < 0.5, "back at once")
    t.check(t.until(function() { return m.opacity === 1 }, 2000), "still dark")
  } },

  { id: "MAP-20", state: "connected", vars: ["COUNTRY=New Zealand", "CITY=Auckland", "SERVER=New Zealand #100", "HOST=nz100.nordvpn.com"], title: "The ring of a favorite does not stand in the name of a city: London while Warsaw, at home, has its name on the left", run: function(t) {
    home(t, "Europe/Warsaw")
    var m = C.map(t), points = m.markers.map(function(place) { return m.pointFor(place) }), label = C.textItem(t, HOUSE + "WARSAW", m)
    t.check(label && !label.onRight && label.covers(points[1].x, points[1].y), "the name is not over London")
    t.eq(m.rings, [points[0], points[2]], "rings")
    t.fake("disconnect"); C.state(t, "disconnected"); t.wait(50)
    t.eq(m.rings, points, "rings with the name on the right")
  } },

  // The caption and the buttons under the map
  { id: "ST-30", state: "off", settings: { favorites: [], recent: ["c:DE"], lastTarget: "c:DE" }, title: "Off, after Germany: the caption says Fastest server, where Quick connect goes; Quick connect filled", run: function(t) {
    t.eq(t.panel.mainCaption, "Fastest server", "caption")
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
  { id: "ST-33", state: "paused", settings: { favorites: [], recent: [], lastTarget: "c:PL" }, title: "Paused before the panel started: Resume now filled and Disconnect, and where Resume now goes", run: function(t) {
    t.check(t.shows("Resume now: Poland"), "caption: " + t.panel.mainCaption)
    t.eq(C.mainTexts(t), ["Resume now", "Disconnect"], "buttons")
    t.check(t.button("Resume now") && t.button("Resume now").selected, "Resume now not filled")
  } },
  { id: "ST-34", state: "connected", title: "Pause opens the lengths, 5m lit", run: function(t) {
    t.click(t.button("Pause"))
    t.check(t.shows("Pause for how long?"), "caption")
    t.eq(t.panel.mainActions, ["5m", "15m", "30m", "1h", "24h"], "lengths")
    var b = t.find(function(i) { return i.text === "5m" && i.selected !== undefined && i.visible })
    t.check(b && b.selected, "5m not lit")
  } },
  { id: "ST-36", state: "connected", vars: ["NO_IP=1"], title: "No IP line: empty caption, same row height", run: function(t) {
    var main = C.block(t, "MainAction"), height = main.height
    t.eq(t.panel.mainCaption, "", "caption")
    t.setVar("NO_IP=")
    t.check(t.until(function() { return t.shows("Your IP 187.15.162.116") }, 3000), "no IP: " + t.panel.mainCaption)
    t.wait(100); t.eq(main.height, height, "height with an IP")
  } },
  { id: "ST-37", state: "off", title: "The panel has one height in every state of the VPN, and with the lengths open", run: function(t) {
    function height() { return Math.round(C.named(t, "lookPanelCard").height) }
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
  { id: "ST-38", state: "connected", language: "ru", title: "Russian: Reconnect, Pause, Disconnect fit uncut, the row full", run: buttonsFit },

  // The numbers
  { id: "ST-50", state: "connected", title: "Connected: uptime, both directions of the traffic and the load of the server", run: function(t) {
    t.until(function() { return t.vpn.serverLoad >= 0 }, 3000)
    var s = t.panel.stats.map(function(x) { return x.label + " " + x.value })
    t.check(/^Uptime 3:2\d:\d\d$/.test(s[0]), "uptime " + s[0])
    t.eq(s.slice(1), ["Down 1.81 GiB", "Up 3.26 GiB", "Load 42%"], "numbers")
    t.check(t.panel.stats[3].meter > 0.4, "no meter")
  } },
  { id: "ST-52", state: "connected", title: "Open, the status is read every second, so uptime and traffic move", run: function(t) {
    var up = t.panel.stats[0].value
    t.check(t.until(function() { return t.panel.stats[0].value !== up }, 1500), "uptime stands still at " + up)
    t.clearCalls()
    t.check(t.until(function() { return C.count(t, "nordvpn status") >= 2 }, 2500), "status read " + C.count(t, "nordvpn status") + " times in 2.5 s")
  } },
  { id: "ST-53", state: "connected", load: 85, title: "Load over 80% in the urgent color", run: function(t) {
    t.until(function() { return t.vpn.serverLoad === 85 }, 3000)
    t.wait(800)
    var fill = t.panel.stats[3].meter > 0.8 && t.findAll(function(i) { return i.color !== undefined && i.width > 0 && C.sameColor(i.color, t.panel.urgent) && String(i).indexOf("QQuickRectangle") === 0 }) || []
    t.check(fill.length > 0, "no urgent meter")
  } },
  { id: "ST-55", state: "paused", title: "Paused: four dashes", run: function(t) {
    t.eq(t.panel.stats.map(function(x) { return x.value }), ["—", "—", "—", "—"], "values")
  } },
  { id: "ST-56", state: "connected", title: "An uptime under an hour has no hours", run: function(t) {
    t.setVar("CONNECTED_AT=" + (Math.floor(Date.now() / 1000) - 241))
    t.wait(1300)
    t.check(/^4:0[1-9]$/.test(t.panel.stats[0].value), "uptime " + t.panel.stats[0].value)
  } },

  // An error
  { id: "ST-60", state: "off", vars: ["CONNECT_FAIL=Something broke: the server said no."], title: "A failed connect: the reason over the map as a warning; the head keeps the state, and the place is no recent one", run: function(t) {
    var before = t.settings.recent.slice()
    C.clickRow(t, "Germany")
    C.warned(t, "Something broke: the server said no.")
    t.eq([C.hero(t), t.settings.recent], ["Not secured", before], "head, recent places")
  } },

  // Setup and login
  { id: "ST-93", state: "daemon-down", title: "NordVPN stopped, no access, not installed or logged out: the head says which, and only its card shows, with the cursor", run: function(t) {
    ;[["daemon-down", {}, "\u{F0ADD}", true, "Service not running", "Set up NordVPN", "The nordvpnd service is not running. Opens a terminal that starts it and asks for your password", "setup", "terminal "],
      ["no-access", {}, "\u{F0BC5}", true, "No access to the service", "Set up NordVPN", "You are not allowed to use nordvpnd. Opens a terminal that adds you to the nordvpn group; then reboot", "setup", "terminal "],
      ["off", { installed: false }, "\u{F099C}", false, "Not installed", "Set up NordVPN", "The client is not installed. Opens a terminal that installs it and asks for your password", "setup", "terminal "],
      ["signed-out", {}, "\u{F099C}", false, "Logged out", "Log in to NordVPN", "Opens the login page in your browser. Allow it to open NordVPN when it asks", "signin", "nordvpn login"]].forEach(function(s, n) {
      if (n > 0) t.start(s[0], s[1])
      var g = glyph(t)
      t.eq([g.text, C.sameColor(g.color, t.panel.urgent), C.hero(t), protocolText(t)], [s[2], s[3], s[4], ""], s[4] + ": glyph, urgent, line, protocol")
      t.check(t.card(s[5]) && t.shows(s[6]), s[4] + ": no card")
      t.eq([!!C.block(t, "MapCard"), !!C.block(t, "StatsCard"), t.panel.searchField.visible, t.shows("Favorites"), t.shows("↑↓")], [t.vpn.installed, false, false, false, false], s[4] + ": map, numbers, search, tabs, key hints")
      t.eq([C.mainTexts(t), t.panel.mainCaption !== "" && t.shows(t.panel.mainCaption)], [[], false], s[4] + ": buttons, caption")
      t.clearCalls()
      t.check(t.panel.hot(s[7]), s[4] + ": no cursor on the card")
      t.key(Qt.Key_Return)
      t.check(t.until(function() { return t.calls().some(function(c) { return c.indexOf(s[8]) === 0 }) }, 3000), s[4] + ": Enter ran " + t.calls())
    })
  } },
  { id: "ST-73", state: "signed-out", title: "Logged out: the paste field and Get an access token beside the login card, and no other way in", run: function(t) {
    t.check(t.panel.pasteField && t.panel.pasteField.visible && t.button("Get an access token") !== null, "no paste field or Get an access token")
    t.check(!t.shows("Kill Switch is on"), "the Kill Switch line shows with Kill Switch off")
    t.check(!t.button("Create an account") && !t.shows("Continue link"), "a removed way to log in shows")
  } },
  { id: "ST-75", state: "off", installed: false, title: "The setup card runs the installer and closes the panel; once it works, the normal blocks without a restart", run: function(t) {
    t.click(t.card("Set up NordVPN"))
    t.check(terminalRan(t, "omarchy-install-service-nordvpn"), "no installer in a terminal")
    C.closedFor(t, "the terminal")
    // The installer ends: nordvpn is on the PATH.
    t.sh("mv -f \"$FAKE_NORDVPN_DIR/../bin/nordvpn.off\" \"$FAKE_NORDVPN_DIR/../bin/nordvpn\"")
    t.check(t.until(function() { return t.vpn.installed && t.panel.ready && !t.card("Set up NordVPN") }, 5000), "still the setup card")
    t.eq(C.mainTexts(t), ["Quick connect"], "buttons")
  } },
  { id: "ST-76", state: "no-access", title: "No access: after the setup card and no reboot, still No access", run: function(t) {
    t.click(t.card("Set up NordVPN"))
    t.check(terminalRan(t, "omarchy-install-service-nordvpn"), "no installer in a terminal")
    C.closedFor(t, "the terminal")
    t.clearCalls()
    t.until(function() { return C.count(t, "nordvpn status") >= 2 }, 3000)
    t.eq(C.hero(t), "No access to the service", "line")
    t.check(t.shows("then reboot"), "the card does not say to reboot")
  } },
  { id: "ST-77", state: "signed-out", title: "Log in: the page opens in the browser; after its Continue link, the reopened panel shows the normal blocks within 3.5 s", run: function(t) {
    t.click(t.card("Log in to NordVPN"))
    t.check(t.until(function() { return t.calls().some(function(c) { return c.indexOf("open https://api.nordvpn.com/") === 0 }) && !t.panel.opened }, 3000), "no page, or the panel stayed open: " + t.calls())
    t.panel.open()
    // NordVPN's nordvpn:// handler passes the browser's Continue link to the client.
    t.fake("login --callback " + JSON.stringify(t.fake("browser-continue").trim()))
    t.check(t.until(function() { return t.vpn.loggedIn === true && t.panel.ready && !t.card("Log in to NordVPN") }, 3500), "still the login card")
    t.eq(C.mainTexts(t), ["Quick connect"], "buttons")
  } },
  { id: "ST-78", state: "signed-out", title: "The browser left without a login: the card stays, and after 10 minutes it no longer says to finish there", run: function(t) {
    t.click(t.card("Log in to NordVPN"))
    t.check(t.until(function() { return !t.panel.opened }, 3000), "the panel stayed open")
    t.panel.open()
    t.check(t.until(function() { return t.shows("Finish in the browser.") }, 2000), "no waiting words")
    var wait = Array.prototype.filter.call(t.vpn.data, function(o) { return o && o.interval === 600000 })[0]
    t.check(wait && wait.running, "no wait of 10 minutes")
    if (!wait) return
    wait.interval = 200
    t.check(t.until(function() { return t.shows("Opens the login page in your browser.") }, 2000), "still says to finish in the browser")
    t.check(t.card("Log in to NordVPN") && !t.card("Log in to NordVPN").pulsing, "no card, or it still pulses")
  } },
  { id: "ST-79", state: "connected", title: "nordvpnd stops and starts while open: Service not running, then normal, details read again", run: function(t) {
    t.setVar("PROBLEM=daemon")
    t.check(t.until(function() { return C.hero(t) === "Service not running" }, 1500), "line " + C.hero(t))
    t.clearCalls()
    t.setVar("PROBLEM=")
    t.check(t.until(function() { return t.vpn.connected && t.vpn.problem === "" }, 1500), "not back")
    t.eq(C.hero(t), "🇵🇱 Warsaw · " + C.LTR("#282"), "line")
    t.check(C.called(t, "nordvpn settings") && C.called(t, "nordvpn groups") && C.called(t, "nordvpn account"), "not read again: " + JSON.stringify(t.calls()))
  } },

  // NordVPN does not answer: never "Not secured", as nobody knows (#177)
  { id: "ST-80", state: "off", title: "NordVPN freezes: the last state for 5 s, then that it does not answer, with no state and no buttons, until it does", run: function(t) {
    quickConnect(t)
    C.state(t, "connected")
    var line = C.hero(t)
    t.check(line.indexOf("Fastest server › ") !== -1, "line " + line)
    t.setVar("FROZEN=1")
    t.wait(3000)
    t.eq(C.hero(t), line, "line while the question waits")
    t.check(t.until(function() { return C.hero(t) === "NordVPN does not answer" }, 5000), "line " + C.hero(t))
    checkNoAnswer(t)
    t.clearCalls()
    t.check(t.until(function() { return C.count(t, "nordvpn status") >= 1 }, 2000), "does not ask again")
    t.setVar("FROZEN=")
    t.check(t.until(function() { return C.hero(t) === line }, 2000), "line after the freeze: " + C.hero(t))
    t.eq([C.mainTexts(t), C.map(t).mode, t.settings.lastTarget], [["Reconnect", "Pause", "Disconnect"], "on", "r"], "buttons, map, last place")
  } },
  { id: "ST-81", state: "connected", vars: ["FROZEN=1"], unanswered: true, title: "Before the first answer: Connecting to the service, with no VPN state; after 5 s NordVPN does not answer", run: function(t) {
    var g = glyph(t)
    t.eq([C.hero(t), g ? g.text : ""], ["Connecting to the service…", "\u{F0499}"], "line, glyph")
    t.check(g && C.sameColor(g.color, t.panel.foreground), "glyph urgent")
    t.eq([C.mainTexts(t), t.panel.ready, t.vpn.connectionState], [[], false, "unknown"], "buttons, ready, state")
    t.check(t.until(function() { return C.hero(t) === "NordVPN does not answer" }, 6500), "line " + C.hero(t))
    t.setVar("FROZEN=")
    t.check(t.until(function() { return C.hero(t) === "🇵🇱 Warsaw · " + C.LTR("#282") }, 2500), "line after: " + C.hero(t))
    t.check(t.until(function() { return t.vpn.vpnSettings.known && t.vpn.loggedIn === true && t.vpn.groups.length > 0 }, 2000), "settings, account or groups not read")
  } },
  { id: "ST-82", state: "connected", vars: ["AUTOCONNECT=enabled"], title: "nordvpnd restarts: its Permission denied never reads as No access; then what NordVPN says", run: function(t) {
    t.fake("restart 0.85")
    t.vpn.refresh()
    var seen = []
    t.until(function() {
      var line = C.hero(t)
      if (seen.indexOf(line) === -1) seen.push(line)
      return false
    }, 3500)
    t.check(seen.indexOf("NordVPN does not answer") !== -1, "not seen: " + JSON.stringify(seen))
    t.check(seen.indexOf("No access to the service") === -1 && seen.indexOf("Service not running") === -1, "a wrong reason: " + JSON.stringify(seen))
    t.check(t.vpn.connected && C.mainTexts(t).length === 3, "auto-connect not seen: " + C.hero(t))
  } },
  { id: "ST-90", state: "connected", title: "nordvpnd crashes and starts again: with its first answer nothing says that its settings could not be read", run: function(t) {
    var gone = false, said = 0
    function watch() {
      if (t.vpn.problem !== "") gone = true
      else if (gone && t.vpn.settingsUnread) said += 1
    }
    t.vpn.problemChanged.connect(watch); t.vpn.settingsUnreadChanged.connect(watch)
    t.fake("crash 1.5")
    t.check(t.until(function() { return gone && t.vpn.problem === "" && !t.vpn.settingsOld }, 6000), "no crash seen, or not back: " + t.vpn.problem)
    t.vpn.problemChanged.disconnect(watch); t.vpn.settingsUnreadChanged.disconnect(watch)
    t.eq(said, 0, "said that the settings could not be read")
  } },
  { id: "ST-83", state: "off", vars: ["CONNECT_SECONDS=3"], title: "NordVPN freezes while the panel connects: it does not answer; after it the connect goes on, and its way in shows", run: function(t) {
    t.vpn.answerLimitMs = 800
    quickConnect(t)
    C.connectStarted(t)
    t.setVar("FROZEN=1")
    t.check(t.until(function() { return C.hero(t) === "NordVPN does not answer" }, 4000), "line " + C.hero(t))
    checkNoAnswer(t)
    t.setVar("FROZEN=")
    C.state(t, "connected")
    t.check(t.until(function() { return C.hero(t).indexOf("Fastest server › ") !== -1 }, 1500), "line " + C.hero(t))
    t.eq(C.told(t), "", "error")
  } },
  { id: "ST-84", state: "connected", title: "The client says that it cannot reach the service: NordVPN does not answer, not Service not running", run: function(t) {
    t.setVar("FROZEN_SECONDS=0", "FROZEN=1")
    t.check(t.until(function() { return C.hero(t) === "NordVPN does not answer" }, 2500), "line " + C.hero(t))
    checkNoAnswer(t)
  } },
  { id: "ST-85", state: "paused", vars: ["KILLSWITCH=enabled"], title: "Paused with Kill Switch on: Paused, urgent, and the line that nothing gets out", run: function(t) {
    var g = glyph(t)
    t.check(g && g.text === "\u{F199B}" && C.sameColor(g.color, t.panel.urgent), "glyph")
    t.check(/^Paused · /.test(C.hero(t)), "line " + C.hero(t))
    t.eq([t.panel.mainCaption, C.mainTexts(t)], ["Kill Switch is blocking the internet", ["Resume now", "Disconnect"]], "caption, buttons")
  } },
  { id: "ST-86", state: "connected", title: "The client is removed while connected: Not installed, never the old state; back once it is there", run: function(t) {
    var bin = JSON.stringify(t.work + "/bin/nordvpn")
    t.sh("mv " + bin + " " + bin + ".off")
    t.check(t.until(function() { return C.hero(t) === "Not installed" }, 3000), "line " + C.hero(t))
    t.sh("mv " + bin + ".off " + bin)
    t.check(t.until(function() { return C.hero(t) === "🇵🇱 Warsaw · " + C.LTR("#282") }, 3000), "line after: " + C.hero(t))
  } },
  { id: "ST-87", state: "connected", title: "A question on the screen goes when NordVPN stops answering", run: function(t) {
    C.setView(t, "settings")
    t.panel.activateSetting("account")
    t.check(C.asks(t), "no question")
    t.setVar("FROZEN_SECONDS=0", "FROZEN=1")
    t.check(t.until(function() { return !t.panel.ready }, 2500), "still the normal panel")
    t.setVar("FROZEN=")
    t.check(t.until(function() { return t.panel.ready }, 2500), "not back")
    t.eq(C.asks(t), false, "the question is back")
  } },
  { id: "ST-88", state: "connected", vars: ["PQ=disabled"], title: "Another protocol set in a terminal while connected: the head keeps the one the VPN runs on until the reconnect", run: function(t) {
    var head = function() { return protocolText(t) }
    t.fake("set protocol openvpn_tcp")
    t.check(t.until(function() { return t.vpn.vpnSettings.protocol === "openvpn_tcp" }, 2500), "the setting was not read")
    t.eq(head(), "NORDLYNX", "protocol before the reconnect")
    t.fake("connect Poland")
    t.check(t.until(function() { return head() === "TCP" }, 2500), "protocol after the reconnect: " + head())
  } },
  { id: "ST-89", state: "double", title: "Double VPN in the head: the entry by name or, with no room, its flag, all flags of one size; the pointer gives details", run: function(t) {
    var row = t.find(function(i) { return i.tip !== undefined }), body = t.style.font.body
    function flagSizes() { return t.findAll(function(i) { return i.parent === row && i.visible && /^🇬🇧|^🇳🇱/.test(i.text) }).map(function(i) { return i.font.pixelSize }) }
    function line() { return [row.way.entry, row.way.via, row.way.lead].filter(Boolean).join(" ") }
    t.eq([line(), flagSizes()], ["🇬🇧 United Kingdom › 🇳🇱", [body, body]], "with room: the line, the size of its flags")
    t.setVar("SERVER=United Kingdom - Netherlands #1012345678901", "CITY=Amsterdam")
    t.check(t.until(function() { return line() === "🇬🇧 › 🇳🇱" }, 3000), "with no room: " + line())
    t.eq(flagSizes(), [body], "with no room: the size of the flags")
    t.eq(row.tip, "", "the pointer elsewhere")
    t.hover(row); t.move(row, 20, 8); t.wait(50)
    t.eq(row.tip, "Double VPN · United Kingdom › Amsterdam, Netherlands\nuk-nl10.nordvpn.com\nPost-quantum encryption", "on the line")
    C.say(t, { error: "Whoops" }); t.wait(50); t.check(row.tip !== "", "an error takes the line's names away")
    t.setVar("CONNECT_SECONDS=2"); t.vpn.connectTo({ kind: "country", code: "DE", name: "Germany" })
    t.check(t.until(function() { return t.vpn.connecting }, 2000), "no connect"); t.eq(row.tip, "", "while it connects elsewhere")
  } },
  { id: "ST-92", state: "off", vars: ["CONNECT_SECONDS=1"], title: "The title stays over those of the list from off to connected to paused, and the shield is at 60% but when connected", run: function(t) {
    var title = t.find(function(i) { return i.text === "NordVPN" }), seen = []
    function look() { seen.push([title.mapToItem(t.panel.keyCatcher, 0, 0).x, glyph(t).opacity]) }
    var x = title.mapToItem(t.panel.keyCatcher, 0, 0).x
    t.eq(C.named(t, "rowTitle").mapToItem(t.panel.keyCatcher, 0, 0).x, x, "the first title of the list")
    look()
    quickConnect(t)
    t.check(t.until(function() { return t.vpn.connecting }, 2000), "no connect")
    t.eq(title.mapToItem(t.panel.keyCatcher, 0, 0).x, x, "the title while connecting")
    C.state(t, "connected"); look()
    t.fake("pause 5m"); t.check(t.until(function() { return t.vpn.paused }, 3000), "no pause"); look()
    t.fake("disconnect"); C.state(t, "disconnected"); look()
    t.eq(seen, [[x, 0.6], [x, 1], [x, 0.6], [x, 0.6]], "the title's x and the shield's opacity: off, connected, paused, off")
  } },
  { id: "ST-91", state: "double", language: "ar", title: "Arabic: the entry, the flag and the city stand on one baseline, and a state on the same", run: function(t) {
    var head = C.block(t, "HeroBar"), line = C.named(t, "heroStatus")
    function baseline(i) { return Math.round(i.mapToItem(head, 0, i.baselineOffset).y * 100) / 100 }
    var at = baseline(line), named = t.panel.heroLine.named
    var parts = [named.entry, named.via, named.lead].map(function(text) { return C.textItem(t, text, head) })
    t.check(parts.every(Boolean), "the line has no name of the entry")
    if (parts.every(Boolean)) t.eq(parts.map(baseline), [at, at, at], "the entry and the flag beside the city")
    t.fake("disconnect"); C.state(t, "disconnected")
    t.eq(baseline(line), at, "the state")
  } },
  { id: "ST-95", state: "off", title: "A closed tab is paler than the open one, with a dark text on a light panel as with a light one on a dark", run: function(t) {
    var bar = t.panel.bar, theme = bar.foreground
    ;[["#202020", 1], ["#e0e0e0", 0]].forEach(function(look) {
      bar.foreground = look[0]; t.wait(20)
      // How far each name stands out from the panel behind it.
      var stands = t.findAll(function(i) { return i.objectName === "tabLabel" }).map(function(i) { return i.color.a * Math.abs(i.color.hslLightness - look[1]) })
      t.check(stands.length === 4 && stands.slice(1).every(function(s) { return s < stands[0] }), look[0] + ": " + stands)
    })
    bar.foreground = theme
  } },
  // A binding loop is a QML warning, which fails the case.
  { id: "ST-94", state: "paused", unanswered: true, settings: { lastTarget: "g:Double_VPN:NL" }, title: "A panel opened before the first answer, in an older pause, names the last place over Resume now, with no binding loop", run: function(t) {
    C.state(t, "paused", 10000); t.wait(200)
    t.check(t.panel.mainCaptions.texts.length > 1, "the place has one form")
    t.check(t.panel.mainCaptions.texts.some(t.shows), "no caption: " + t.panel.mainCaption)
  } },
]
