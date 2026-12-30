.pragma library
.import "common.js" as C
.import "app/logic/Press.js" as Press

// Languages: 50 files in texts/, English the source. tools/check.mjs checks
// keys, plural forms and placeholders; these check the panel in a language.

var STATES = [["connected", {}], ["double", {}], ["off", {}], ["connecting", {}], ["paused", {}], ["blocked", {}], ["signed-out", {}], ["consent", {}], ["daemon-down", {}], ["no-access", {}], ["connected", { vars: ["FROZEN_SECONDS=0", "FROZEN=1"] }], ["off", { installed: false }]]
var VIEWS = ["favorites", "locations", "specialty", "settings"]
var LAYOUT_STATES = ["connected", "off", "paused", "double", "connecting"]
var HEIGHT_BLOCKS = ["HeroBar", "MapCard", "MainAction", "StatsCard", "SearchBox", "Tabs"]

function heights(t) {
  var sizes = {}
  HEIGHT_BLOCKS.forEach(function(name) {
    sizes[name] = t.find(function(item) { return String(item).startsWith(name) }).height
  })
  sizes.list = t.panel.metrics.tabHeight
  sizes.hints = t.find(function(item) { return item.objectName === "keyHints" }).height
  sizes.panel = t.find(function(item) { return item.objectName === "lookPanelCard" }).height
  return sizes
}

function visibleText(item) {
  if (item.lineCount === undefined || !item.text || !item.visible) return false
  for (var parent = item; parent; parent = parent.parent) {
    if (parent.opacity === 0) return false
    if (parent === item || !parent.clip) continue
    var p = item.mapToItem(parent, 0, 0)
    if (p.y >= parent.height || p.y + Math.max(1, item.height) <= 0 || p.x >= parent.width || p.x + Math.max(1, item.width) <= 0) return false
  }
  return true
}

function textProblems(t) {
  var bad = []
  var texts = t.findAll(visibleText)
  t.check(texts.some(function(i) { return i.objectName === "keyHints" }), "L10N-14: no key hints")
  texts.forEach(function(i) {
    // Buttons from the shell kit can shrink before setting truncated.
    // Key hints and row labels can overflow with truncated still false.
    var width = Math.max(i.implicitWidth, i.contentWidth)
    var room = i.width
    if (i.objectName === "tabLabel") {
      // The label has its natural width. The tab must also fit its icon and gap.
      var tab = i.parent.parent
      room = Math.min(room, tab.width - (i.parent.width - i.width))
      if (!C.inside(tab)) bad.push("the tabs are wider than the panel: " + JSON.stringify(i.text))
    }
    // The note under a field has whole sentences and room for three lines.
    var note = i.objectName === "settingNote"
    // The title of a server or of a pair gets smaller letters, and then "…".
    if (note || (i.objectName === "rowTitle" && i.named)) width = i.contentWidth
    if (i.truncated || (note ? i.lineCount > 3 : i.lineCount !== 1) || width > room + 0.01 || i.contentHeight > i.height + 0.01)
      bad.push(i.objectName + " " + JSON.stringify(i.text) + " (" + i.lineCount + " lines, " + width + " of " + room + " px, height " + i.contentHeight + " of " + i.height + ")")
    // The accent of a Greek capital stands left of the text's box.
    if (i.clip && i.effectiveHorizontalAlignment === Qt.AlignLeft && t.textInk(i).x < -0.01)
      bad.push(i.objectName + " " + JSON.stringify(i.text) + ": its first letter is cut")
  })
  // A row with two lines has them where the other rows have theirs, whatever the letters.
  var levels = {}
  // The list builds a row that is out of sight bit by bit, and only a whole one is an item of it.
  function whole(row) { return row.rowIndex === undefined || row.parent.objectName === "keptRow" || t.panel.locationList.itemAtIndex(row.rowIndex) === row }
  texts.filter(function(i) { return i.objectName === "rowDescription" }).forEach(function(line) {
    var title = line.parent.children[0]
    for (var row = line; row.hasCursor === undefined;) row = row.parent
    if (whole(row)) levels[[title, line].map(function(i) { return i.mapToItem(row, 0, i.baselineOffset).y.toFixed(1) }).join(" and ")] = title.text
  })
  if (Object.keys(levels).length > 1) bad.push("the baselines of the rows: " + JSON.stringify(levels))
  return bad
}

function firstViewFits(t, view, label) {
  var p = t.panel
  var list = view === "settings" ? p.settingsFlick : p.locationList
  var count = view === "settings" ? p.settingIds.length : list.count
  var slots = p.metrics.slots
  t.eq(list.height, p.metrics.tabHeight, label + ": list height")
  var lastBottom = 0
  // A row whose controls need a line of their own takes two slots.
  var used = 0
  for (var n = 0; n < count; n++) {
    var item = view === "settings" ? list.rowAt(n) : list.itemAtIndex(n)
    if (!item) break
    var y = item.mapToItem(list, 0, 0).y
    if (y >= list.height - 0.01) break
    t.check(y >= -0.01 && y + item.height <= list.height + 0.01, label + ": item " + n + " is cut")
    lastBottom = y + item.height
    used += Math.round((item.height + p.metrics.row) / (p.metrics.rowHeight + p.metrics.row))
  }
  t.check(n === count ? used <= slots : used === slots, label + ": " + n + " whole items in " + used + " slots")
  if (count >= slots) t.check(Math.abs(lastBottom - list.height) < 0.01, label + ": last item does not reach the bottom")
}

// A search has a row more, in the place of the tabs.
function searchFits(t, label) {
  var list = t.panel.locationList, last = list.itemAtIndex(t.panel.metrics.slots)
  var room = last ? list.height - last.mapToItem(list, 0, last.height).y : -1
  t.check(room >= -0.01 && room < list.spacing, label + ": " + room + " px under the last row")
}

function layoutCase(language) {
  return { id: "L10N-13-" + language, language: language, state: "connected",
    vars: ["SUBSCRIPTION=Active until Saturday, August 14, 2027 at noon", "DNS=1.1.1.1, 9.9.9.9"],
    title: "One panel height, text fits and first rows are whole on every tab and in every connection state",
    run: function(t) {
      var expected = heights(t)
      t.log(language + " heights " + JSON.stringify(expected))
      t.check(Object.keys(expected).every(function(name) { return expected[name] > 0 }), "L10N-13: panel and block heights")
      var bad = {}
      function checkText(label) {
        textProblems(t).forEach(function(problem) { if (!(problem in bad)) bad[problem] = label })
      }
      // The line of keys follows the cursor of the arrow keys: on a row that does not
      // open, on one that does, and on one that is open.
      function checkHints(label) {
        var p = t.panel, list = p.listView
        var rows = list ? p.rows : p.settingIds.map(function(id) { return { type: id, expandable: id === "security" } })
        ;[rows.findIndex(function(r) { return r.type !== "header" && !r.expandable }), rows.findIndex(function(r) { return r.expandable })].forEach(function(at, n) {
          if (at < 0) return
          p.applyCursor(Object.assign(p.cursorState(), list ? { active: true, area: "content", locIndex: at } : { active: true, area: "content", settingIndex: at }))
          t.wait(20); checkText(label + ", row " + at)
          if (!list || n === 0) return
          p.openPath = rows[at].path; t.wait(20); checkText(label + ", row " + at + " open")
          p.openPath = ""
        })
        p.applyCursor(Object.assign(p.cursorState(), { active: true, area: "tabs" })); t.wait(20); checkText(label + ", on the tabs")
        p.applyCursor(Object.assign(p.cursorState(), { active: true, area: "main" })); t.wait(20)
      }
      LAYOUT_STATES.forEach(function(state, index) {
        if (index > 0) t.start(state)
        VIEWS.forEach(function(view) {
          C.setView(t, view)
          var label = state + "/" + view
          t.eq(heights(t), expected, "L10N-13 " + label)
          checkText(label)
          if (state === "connected") { checkHints(label); C.setView(t, view); if (t.panel.locationList) t.panel.locationList.positionViewAtBeginning(); t.wait(20) }
          firstViewFits(t, view, "L10N-15 " + label)
        })
        // The pages of Settings, with their head in the place of the tabs.
        C.settingsPages().forEach(function(page) {
          if (page === "") return
          t.panel.settingsPage = page
          t.wait(40)
          t.eq(heights(t), expected, "L10N-13 " + state + "/" + page)
          checkText(state + "/" + page)
          firstViewFits(t, page === "autoconnect-place" ? page : "settings", "L10N-15 " + state + "/" + page)
        })
        if (state === "off") {
          // Two levels open, scrolled to the row that stays at the top, and places of the groups in a search.
          C.setView(t, "specialty")
          t.panel.openPath = "g:Double_VPN/g:Double_VPN:US"
          t.wait(40)
          var us = C.rowPaths(t).indexOf(t.panel.openPath)
          t.panel.locationList.positionViewAtIndex(us, 0)
          t.panel.locationList.contentY += 1
          t.wait(40)
          t.check(C.keptRow(t) !== null, "no row is kept at the top")
          checkText("an open group")
          // Double VPN: how each country is reached, and every pair.
          t.panel.groups.filter(function(g) { return g.group === "Double_VPN" })[0].places.forEach(function(c) {
            t.panel.openPath = "g:Double_VPN/g:Double_VPN:" + c.code
            t.wait(20)
            t.panel.locationList.positionViewAtIndex(C.rowPaths(t).indexOf(t.panel.openPath), 0)
            t.wait(40)
            checkText("Double VPN to " + c.code)
          })
          t.panel.query = "switzerland"
          t.wait(40)
          t.eq(C.rowPaths(t).filter(function(path) { return path.indexOf("p:") !== 0 }), ["# specialty", "g:Double_VPN:CH", "g:Onion_Over_VPN:CH", "# places", "c:CH"], "the search")
          checkText("a search for a place in the groups")
          searchFits(t, "a search for a place in the groups")
          // Both ways of Double VPN, with the longest names: out there and in there.
          ;["double switzerland", "double uk", "double us"].forEach(function(query) {
            t.panel.query = query
            t.wait(40)
            t.check(C.rowPaths(t).some(function(path) { return /^p:/.test(path) }), "no pair for " + query)
            checkText("both ways for " + query)
          })
          // Single servers: every pair of Double VPN has the entry, the exit and the number in its title.
          ;["#1", "double vpn 1", "us-ca 7", "uk 2", "nl-uk 1", "se-uk 2"].forEach(function(query) {
            t.panel.query = query
            t.wait(40)
            t.eq(C.rowPaths(t)[0], "# servers", query)
            checkText("the servers for " + query)
          })
          t.panel.query = ""
          // A city of Double VPN has the group and its country in its line.
          t.panel.saveSettings({ favorites: ["g:Double_VPN:GB:London"] }); C.setView(t, "favorites")
          t.check(C.rowPaths(t).indexOf("g:Double_VPN:GB:London") !== -1, "no London in Double VPN")
          checkText("a city of Double VPN on Favorites")
        }
        if (state === "connected") {
          // The place that was set, over the list and then in Settings: the fastest server, a country,
          // a city whose country may not fit, and Double VPN in each of its countries and in a city.
          var places = ["r", "c:GB", "t:DO:Santo Domingo", "g:Double_VPN:US:New York"].concat(
            t.panel.groups.filter(function(g) { return g.group === "Double_VPN" })[0].places.map(function(c) { return "g:Double_VPN:" + c.code }))
          t.check(places.length > 8, "places " + places)
          ;[true, false].forEach(function(picking) {
            t.panel.settingsPage = picking ? "autoconnect-place" : ""
            places.forEach(function(key) {
              t.vpn.autoConnectPlace = key
              t.wait(40)
              var said = picking ? C.placeSaid(t)[0] : C.settingLine(t, C.placeRow(t))
              var place = t.panel.autoConnectTarget
              // The country, or a city without it when there is no room.
              if (place.name) t.check(said.indexOf(place.city || t.panel.strings.t("country." + place.code)) !== -1, "names no place for " + key + ": " + said)
              checkText("the place that was set, " + (picking ? "over the list" : "in Settings"))
            })
          })
          t.vpn.autoConnectPlace = ""
        }
        t.panel.settingsPage = ""
        if (state === "connected") {
          var list = t.panel.settingsFlick
          list.contentY = list.contentHeight - list.height
          t.wait(40)
          checkText("connected/settings scrolled")
          t.panel.pauseOpen = true
          t.wait(40)
          t.eq(heights(t), expected, "L10N-13 pause lengths")
          checkText("pause lengths")
        }
        if (state === "connecting") {
          // The connect is not the panel's, so Cancel waits and says so.
          t.vpn.cancel()
          t.check(t.until(function() { return t.vpn.cancelWaits }, 1000), "Cancel does not wait")
          t.eq(heights(t), expected, "L10N-13 Cancel waits")
          checkText("Cancel waits")
        }
      })
      t.eq(Object.keys(bad).map(function(problem) { return bad[problem] + ": " + problem }), [], "L10N-14: text that does not fit")
    }
  }
}

function settingsFitCase(language) {
  return { id: "L10N-17-" + language, language: language, state: "connected",
    title: "Each Settings switch, and the arrow of each row that opens something, has a gap beside its full title and description, on every page",
    run: function(t) {
      var rtl = ["ar", "fa", "he", "ur"].indexOf(language) !== -1
      var bad = []
      // As NordVPN has them at first, and with the other lines that a row can have: ten entries on the allowlist.
      ;[[], ["AUTOCONNECT=enabled", "FIREWALL=disabled", "ARP_IGNORE=disabled", "TRAY=enabled", "PQ=disabled", "PROTOCOL=nordwhisper", "DNS=208.67.222.222, 208.67.220.220, 149.112.112.112",
        "PORTS=22 53 80 443 3000-3010/TCP 60000-65535", "SUBNETS=192.168.100.0/24 198.51.100.0/24 203.0.113.128/25 203.0.113.101/32"]].forEach(function(vars) {
      if (vars.length > 0) t.start("connected", { vars: vars })
      C.setView(t, "settings")
      ;[].concat.apply([], C.settingsPages().map(C.pageRows)).forEach(function(id) {
        var row = t.panel.settingsFlick.rowAt(C.settingAt(t, id))
        if (row && !row.clickable) return
        var toggle = t.find(function(i) { return i.objectName === "settingControl" && i.parent === row })
        if (!row || !toggle) { bad.push(id + ": no row or switch"); return }
        var switchLeft = toggle.mapToItem(row, 0, 0).x
        ;[row.title, row.description].forEach(function(value) {
          if (value === "" && id === "autoconnect-place") return
          var many = id === "allowlist" && vars.length > 0 && value === row.description
          var label = many ? row.shorter.map(function(s) { return C.textItem(t, s, row) }).filter(Boolean)[0] : C.textItem(t, value, row)
          if (!label || (many && !/\(10\)$/.test(label.text))) { bad.push(id + ": no text " + value); return }
          var left = label.mapToItem(row, 0, 0).x
          var gap = rtl ? left - (switchLeft + toggle.width) : switchLeft - (left + label.width)
          var needed = Math.max(label.implicitWidth, label.contentWidth)
          if (gap < t.panel.metrics.group - 0.01 || needed > label.width + 0.01 || label.truncated || label.lineCount !== 1)
            bad.push(id + ": " + JSON.stringify(value) + " (" + needed + " of " + label.width + " px, switch gap " + gap + " px)")
        })
      })
      })
      // Obfuscated is a group with NordWhisper only.
      C.setView(t, "specialty")
      t.check(t.vpn.groups.indexOf("Obfuscated") !== -1, "no Obfuscated")
      bad = bad.concat(textProblems(t))
      // It has the countries with the longest names too.
      var saved = t.settings.favorites
      t.panel.saveSettings({ favorites: ["g:Obfuscated:BA", "g:Obfuscated:AE", "g:Obfuscated:TT"] }); C.setView(t, "favorites")
      t.check(C.rowPaths(t).indexOf("g:Obfuscated:TT") !== -1, "no places in Obfuscated")
      bad = bad.concat(textProblems(t))
      t.panel.saveSettings({ favorites: saved })
      C.setView(t, "settings")
      // The lines of the rows whose field stands under them.
      ;[["fwmark", "setting.killswitch.needsFirewall"], ["fwmark", "setting.fwmark.invalid"],
        ["dns-add", "setting.dns-add.help"], ["dns-add", "setting.dns-add.invalid"], ["dns-add", "setting.dns-add.duplicate"],
        ["allowlist-port", "setting.allowlist-port.invalid"], ["allowlist-port", "setting.allowlist-port.order"], ["allowlist-port", "setting.allowlist.duplicate"], ["allowlist-subnet", "setting.allowlist-subnet.invalid"]].forEach(function(line) {
        var row = t.panel.settingsFlick.rowAt(C.settingAt(t, line[0]))
        var room = row.width - 2 * t.panel.metrics.listRowInset
        if (row.controlItem.width > room) bad.push(line[0] + ": field " + row.controlItem.width + " of " + room)
        row.description = t.panel.strings.t(line[1]); t.wait(20)
        ;[row.title, row.description].forEach(function(value) {
          var label = C.textItem(t, value, row)
          if (!label || label.truncated || label.implicitWidth > label.width + 0.01) bad.push(line[1] + ": " + value)
        })
      })
      // The note under a field stands in the middle between it and the row's edge.
      ;["dns-add", "allowlist-port"].forEach(function(id) {
        var row = t.panel.settingsFlick.rowAt(C.settingAt(t, id)); t.wait(20)
        var note = t.find(function(i) { return i.objectName === "settingNote" && i.parent === row })
        var top = note.mapToItem(row, 0, 0).y
        var over = top - row.controlItem.mapToItem(row, 0, row.controlItem.height).y, under = row.height - top - note.height
        if (over < 4 || Math.abs(over - under) >= 1) bad.push(id + ": note " + over + " px under the field, " + under + " over the edge")
      })
      // The line under a DNS server that NordVPN blocks, beside its delete button.
      t.panel.settingsPage = "dns"; t.wait(50)
      var server = t.panel.settingsFlick.rowAt(t.panel.settingIds.indexOf("dns:208.67.222.222"))
      server.description = t.panel.strings.t("setting.dns.blocked"); t.wait(20)
      var blocked = C.textItem(t, server.description, server)
      if (server.stacked || !blocked || blocked.truncated || blocked.implicitWidth > blocked.width + 0.01) bad.push("setting.dns.blocked: " + server.description)
      t.eq(bad, [], "Settings text that reaches a switch or does not fit")
    }
  }
}

function noAnswerFitCase(language) {
  return { id: "L10N-18-" + language, language: language, state: "connected", vars: ["FROZEN=1"], unanswered: true,
    title: "The head's line fits before the first answer and while NordVPN does not answer; Kill Switch in a pause, routing that is off and settings that cannot be read fit over the buttons",
    run: function(t) {
      var bad = []
      function fits(key) {
        var text = t.panel.strings.t(key)
        t.check(t.until(function() { return C.textItem(t, text) !== null }, 2500), "no " + key)
        var line = C.textItem(t, text)
        if (line && (line.truncated || line.lineCount !== 1 || line.implicitWidth > line.width + 0.01)) bad.push(key + " " + line.implicitWidth + " of " + line.width + " px")
      }
      fits("state.starting")
      t.vpn.answerLimitMs = 300
      fits("state.noAnswer")
      t.start("paused", { vars: ["KILLSWITCH=enabled"] })
      fits("state.blocked")
      t.start("connected", { vars: ["ROUTING=disabled"] })
      fits("state.routingOff")
      t.setVar("FIREWALL=disabled")
      fits("state.routingOffNoFirewall")
      t.setVar("ROUTING=enabled"); t.wait(1200); t.setVar("SETTINGS_FAIL=1")
      fits("state.settingsUnread")
      t.eq(bad, [], "text that does not fit")
    }
  }
}

function messagesFitCase(language) {
  return { id: "L10N-19-" + language, language: language, state: "connected", release: "99.0.0",
    // DNS servers and subnets of the user's, which the questions are about: an Object.assign to the settings would last until the next read of them.
    vars: ["CONNECT_LIMIT=0", "LAN=disabled", "DNS=1.1.1.1", "SUBNETS=192.0.2.0/26 10.0.0.0/8 " + [1, 2, 3, 4, 5, 6].map(function(n) { return "203.0.113." + n + "0/32" }).join(" ")],
    title: "NordVPN's longest reason, the refused protocol, a pause that ended without the VPN, the refused firewall and routing, and the note to restart are whole over the map, with the Update button and with Restart shell in the head, where the place and the state are whole beside both, and the note to reconnect over the buttons; each link to NordVPN's page fits under its error; the questions about a new protocol, DNS servers and private subnets fit their buttons",
    run: function(t) {
      t.check(t.until(function() { return t.vpn.updateVersion !== "" }, 3000), "no update found")
      var head = t.find(function(i) { return String(i).indexOf("HeroBar") === 0 }), release = t.vpn.latestRelease
      // With the cup.
      t.vpn.latestRelease = null; t.wait(50)
      var high = head.height
      t.vpn.latestRelease = release
      // The place or the state is whole beside the button, which stays on the page.
      function headFits(when) {
        t.wait(50)
        var line = t.find(function(i) { return i.objectName === "heroStatus" })
        t.check(!line.truncated && line.implicitWidth <= line.width + 0.01, when + ": " + line.text + ", " + line.implicitWidth + " of " + line.width + " px")
        t.check(C.inside(t.find(function(i) { return i.objectName === "updateButton" && i.visible })), when + ": the button leaves the page")
        t.eq(head.height, high, when + ": the height of the head")
      }
      t.vpn.wayInServer = t.vpn.status.server; t.vpn.wayInKey = "r"
      headFits("Update")
      t.vpn.setProtocol("openvpn_udp")
      C.error(t, t.panel.strings.t("protocol.postQuantumOn"))
      // The title for each command, and NordVPN's longest sentence, with a line for each.
      ;["connect", "disconnect", "pause", "logout", "set"].forEach(function(command) {
        t.vpn.lastErrorOf = command
        t.vpn.lastError = "Some default settings could not be applied. The reset finished, but these settings may not be active: firewall, routing. Run 'nordvpn set defaults' again to retry. If the problem continues, contact support."
        t.wait(20)
        C.noticeFits(t)
      })
      ;["pause.failed", "firewall.killSwitchOn", "routing.meshnetOn", "list.changed", "pair.none"].forEach(function(key) {
        t.vpn.lastError = key
        C.error(t, t.panel.strings.t(key))
      })
      t.vpn.lastError = ""
      t.vpn.restartNote = true
      t.wait(50)
      var restart = C.textItem(t, t.panel.strings.t("setting.fwmark.restart"))
      t.check(restart && !restart.truncated, "the note to restart is cut or does not show")
      C.noticeFits(t)
      t.vpn.restartNote = false
      t.vpn.reconnectNote = true
      t.wait(50)
      var note = C.textItem(t, t.panel.strings.t("setting.reconnect"))
      t.check(note && !note.truncated, "the note to reconnect is cut or does not show")
      t.vpn.reconnectNote = false
      t.vpn.routingNote = true
      t.wait(50)
      var again = C.textItem(t, t.panel.strings.t("setting.routing.reconnect"))
      t.check(again && !again.truncated, "the note after routing on is cut or does not show")
      C.noticeFits(t)
      t.vpn.routingNote = false
      t.vpn.subnetNote = true
      t.wait(50)
      var large = C.textItem(t, t.panel.strings.t("setting.allowlist-subnet.large"))
      t.check(large && !large.truncated, "the note about a large subnet is cut or does not show")
      C.noticeFits(t)
      t.eq(head.height, high, "the height of the head")
      t.vpn.subnetNote = false
      var tr = t.panel.tr
      ;[["protocol.reconnect", function() { t.panel.take(Press.askProtocol("openvpn_udp", t.vpn, t.panel.settingsUi, tr)) }],
        ["protocol.reconnect", function() { t.vpn.wayInKey = "s:au1101"; t.vpn.wayInServer = t.vpn.status.server; t.panel.take(Press.askProtocol("nordwhisper", t.vpn, t.panel.settingsUi, tr)) }],
        ["setting.protection.confirmYes", function() { t.panel.take(Press.switchAsks("protection", t.vpn, tr)) }],
        ["setting.lan-discovery.confirmYes", function() { t.panel.take(Press.switchAsks("lan-discovery", t.vpn, tr)) }],
        ["account.signOut", function() { t.panel.activateSetting("account") }],
        ["defaults.restore", function() { t.panel.activateSetting("defaults") }],
        ["setting.allowlist-subnet.confirmYes", function() { t.panel.take(Press.subnet("192.0.2.0/24", t.vpn, tr)) }],
        // The longest question: the range, what it means, and eight subnets it deletes.
        ["setting.dns-add.add", function() { t.panel.take(Press.subnet("0.0.0.0/0", t.vpn, tr)) }]].forEach(function(question) {
        question[1]()
        t.wait(50)
        ;[t.panel.strings.t("main.cancel"), t.panel.strings.t(question[0])].forEach(function(text, index) {
          var label = t.find(function(i) { return i.lineCount !== undefined && i.visible && i.parent && i.parent.destructive === (index === 1) })
          // The button does not grow, and 4 px at each side keep the text off its outline.
          t.check(label && label.implicitWidth <= label.parent.width - 8, "button: " + text + " " + (label ? label.implicitWidth + " of " + label.parent.width : "none"))
          if (index === 1) t.eq(label.text, text, "the yes")
          for (var card = label; card && card.selectedIndex === undefined;) card = card.parent
          var top = card ? label.parent.mapToItem(card, 0, 0).y : -1
          t.check(top >= 0 && top + label.parent.height <= card.height, "button outside: " + text + " " + top)
        })
        t.panel.endQuestion()
      })
      t.vpn.connectTo({ kind: "country", code: "DE", name: "Germany" })
      C.error(t, C.TOO_MANY)
      // Under it one line more, for every link.
      ;["Too many connection attempts", "We couldn't connect you to the VPN", "Your account has expired", "You don’t have a dedicated IP subscription", "select the preferred server location for your dedicated IP"].forEach(function(error) {
        t.vpn.lastError = error
        t.wait(20)
        C.noticeFits(t)
        var link = C.errorLink(t)
        var update = t.find(function(i) { return i.objectName === "updateButton" && i.visible })
        t.check(link && link.text !== "" && link.text.indexOf("errorPage.") === -1 && link.lineCount === 1 && C.inside(link) && C.inside(update),
          "link: " + (link ? link.text + " " + link.implicitWidth + " px" : "none for " + error))
      })
      t.vpn.lastError = C.TOO_MANY
      C.installFiles(t, "99.0.0")
      t.check(t.until(function() { return C.textItem(t, t.panel.strings.t("update.restart")) !== null }, 2000), "no Restart shell")
      C.error(t, C.TOO_MANY)
      t.check(C.errorPage(t) !== "", "no link beside Restart shell")
      headFits("Restart shell")
      t.fake("init blocked"); t.check(t.until(function() { return t.vpn.blocked }, 3000), "not blocked")
      headFits("Restart shell, blocked")
    }
  }
}

// Double VPN has the longest names.
function longPlacesCase(language) {
  return { id: "L10N-20-" + language, language: language, state: "paused", vars: ["CONNECT_SECONDS=25"],
    title: "Every place, pair and server of Double VPN is whole over Resume now, and in the head while the panel connects there",
    run: function(t) {
      var keys = [], bad = []
      t.panel.groups.filter(function(g) { return g.group === "Double_VPN" })[0].places.forEach(function(c) {
        keys.push("g:Double_VPN:" + c.code)
        c.cities.forEach(function(city) { keys.push("g:Double_VPN:" + c.code + ":" + city.name) })
        c.entries.forEach(function(entry) { keys.push("p:" + entry.code + ":" + c.code) })
      })
      t.vpn.servers.forEach(function(e) { if (e.entry !== "") keys.push("s:" + e.tag + e.numbers[0]) })
      t.check(keys.length > 30, "only " + keys)
      function whole(name, key) {
        var item = t.find(function(i) { return i.objectName === name && i.visible })
        if (!item || item.text === "" || item.truncated || item.contentWidth > item.width + 0.01) bad.push(name + " " + key + ": " + (item ? item.text : "none"))
      }
      keys.forEach(function(key) {
        t.panel.saveSettings({ lastTarget: key }); t.wait(10)
        t.check(t.panel.mainCaption !== "", "no caption"); whole("mainCaption", key)
      })
      // One connect that runs, named as if it went to each of them.
      t.vpn.connectTo({ kind: "country", code: "PL", name: "Poland" })
      keys.forEach(function(key) {
        t.vpn.queue = Object.assign({}, t.vpn.queue, { commands: t.vpn.queue.commands.map(function(c) { return Object.assign({}, c, { key: key }) }) }); t.wait(10)
        t.eq([t.vpn.connecting, t.vpn.pendingKey], [true, key], "connecting"); whole("heroStatus", key)
      })
      t.eq(bad, [], "cut")
    }
  }
}

function languageCases(language) { return [layoutCase(language), settingsFitCase(language), noAnswerFitCase(language), messagesFitCase(language), longPlacesCase(language)] }

// Every state, every tab: no string key shows in place of a text.
function noKeys(t) {
  var bad = []
  STATES.forEach(function(s) {
    t.start(s[0], s[1])
    // The step shows once the settings are read.
    if (s[0] === "consent") t.check(t.until(function() { return t.panel.screen === "consent" }, 3000), "no consent step")
    VIEWS.forEach(function(v) {
      C.setView(t, v)
      t.texts().forEach(function(x) { if (/^[a-z]+(\.[A-Za-z0-9_-]+)+$/.test(x) && bad.indexOf(x) === -1) bad.push(x) })
    })
  })
  t.eq(bad, [], "keys shown")
}

function hintsFit(t) {
  var bad = []
  VIEWS.forEach(function(v) {
    C.setView(t, v)
    var hint = t.find(function(i) { return i.objectName === "keyHints" && i.visible })
    if (!hint || hint.lineCount !== 1 || hint.contentWidth > hint.width + 0.01) bad.push(v + ": " + (hint ? hint.lineCount + " lines, " + hint.contentWidth + " of " + hint.width + " px" : "none"))
  })
  t.eq(bad, [], "hints that do not fit")
}

// Every tab: no text is cut short (elided or past its line count).
function noneCut(t) {
  var bad = []
  VIEWS.forEach(function(v) {
    C.setView(t, v)
    t.findAll(function(i) { return i.truncated === true && i.visible && i.opacity > 0 }).forEach(function(i) {
      if (bad.indexOf(v + ": " + i.text) === -1) bad.push(v + ": " + i.text)
    })
  })
  t.eq(bad, [], "cut")
}

function latinAlignsRight(t, item, label) {
  t.check(item, label + ": no text item")
  if (!item) return
  // Keep Latin labels like Kill Switch. For other labels, use a short Latin
  // sample so the check depends on mirroring, not on the direction of Arabic.
  if (!/^[A-Za-z ]+$/.test(item.text)) {
    item.text = "VPN"
    t.wait(40)
  }
  t.eq(item.effectiveHorizontalAlignment, Qt.AlignRight, label)
}

var cases = [
  { id: "L10N-02", state: "off", title: "English: no key shows", run: noKeys },
  { id: "L10N-02-ru", language: "ru", state: "off", title: "Russian: no key shows", run: noKeys },
  { id: "L10N-02-de", language: "de", state: "off", title: "German: no key shows", run: noKeys },
  { id: "L10N-02-ja", language: "ja", state: "off", title: "Japanese: no key shows", run: noKeys },
  { id: "L10N-02-ar", language: "ar", state: "off", title: "Arabic: no key shows", run: noKeys },
  { id: "L10N-03", language: "ru", state: "off", title: "Russian plurals", run: function(t) {
    t.eq([1, 2, 5, 21].map(function(n) { return t.panel.tr.tn("servers", n, n) }), ["1 сервер", "2 сервера", "5 серверов", "21 сервер"], "forms")
  } },
  { id: "L10N-04", language: "fa", state: "connected", title: "Persian digits (the shell writes Arabic with Latin ones, ar-AE)", run: function(t) {
    var shown = [t.panel.stats[0].value, t.panel.stats[1].value, t.panel.tr.tn("servers", 12, t.panel.tr.num(12))]
    t.check(shown.every(function(s) { return !/[0-9]/.test(s) && /[۰-۹]/.test(s) }), "digits: " + JSON.stringify(shown))
  } },
  { id: "L10N-05", language: "ar", state: "connected", title: "Arabic: the panel mirrors, chevron points left, #282 left to right", run: function(t) {
    // The map is drawn on a canvas, which mirroring never flips; WorldMap.qml turns it off for its children too.
    var hero = t.find(function(i) { return String(i).indexOf("HeroBar") === 0 })
    var glyph = hero.children[0]
    t.check(glyph.mapToItem(hero, 0, 0).x > hero.width / 2, "the state's glyph is not on the right")
    t.check(C.textItem(t, "NordVPN", hero).mapToItem(hero, 0, 0).x > hero.width / 2, "the title is not on the right")
    var line = C.textItem(t, t.panel.heroLine.text, hero)
    t.check(line, "no line in the head")
    if (!line) return
    t.eq(line.effectiveHorizontalAlignment, Qt.AlignRight, "the head's line alignment")
    t.check(line.text.indexOf(C.LTR("#282")) !== -1, "server number is not isolated: " + line.text)
    C.setView(t, "locations")
    t.check(t.findAll(function(i) { return i.iconText === "\u{F0141}" && i.visible }).length > 0, "no left chevron")
  } },
  { id: "L10N-21", language: "ar", state: "connected", title: "Arabic: the page stands as far from both edges of the panel, and a rule stands between two pause lengths", run: function(t) {
    var card = t.find(function(i) { return i.objectName === "lookPanelCard" }), map = t.find(function(i) { return String(i).indexOf("MapCard") === 0 })
    var left = map.mapToItem(card, 0, 0).x
    t.check(Math.abs(left - (card.width - left - map.width)) < 0.01, "left " + left + ", right " + (card.width - left - map.width))
    t.click(t.button(t.panel.strings.t("main.pause")))
    var rules = t.findAll(function(i) { return i.objectName === "lengthRule" && i.visible })
    // 5m is lit: 15m | 30m | 1h | 24h.
    t.eq(rules.map(function(r) { return [r.parent.modelData, r.x + r.width === r.parent.width] }), [["30m", true], ["1h", true], ["24h", true]], "the rules, on the side of the length before")
  } },
  { id: "L10N-06", language: "ar", state: "connected", title: "Arabic: no text is cut", run: noneCut },
  { id: "L10N-11", language: "fa", state: "connected", title: "Persian: no text is cut", run: noneCut },
  { id: "L10N-12", language: "ur", state: "connected", title: "Urdu: no text is cut", run: noneCut },
  { id: "L10N-07", state: "off", title: "The shell's language switched while the panel is open: the texts follow", run: function(t) {
    var file = "\"$CASES_WORK/language\""
    t.sh("echo de >" + file)
    var de = t.until(function() { return t.panel.searchField.placeholderText === "Orte und Server suchen" }, 3000)
    // Back to English whatever happened: the next cases of this sandbox read the same file.
    t.sh("echo en >" + file)
    var en = t.until(function() { return t.panel.searchField.placeholderText === "Search places and servers" }, 3000)
    t.eq([de, en], [true, true], "German, then English again")
  } },
  { id: "L10N-09-zh", language: "zh-CN", state: "off", title: "zh-CN hints fit one line", run: hintsFit },
  { id: "L10N-09-ko", language: "ko", state: "off", title: "ko hints fit one line", run: hintsFit },
  { id: "L10N-09-ja", language: "ja", state: "off", title: "ja hints fit one line", run: hintsFit },
  { id: "L10N-16", language: "ar", state: "connected", title: "Arabic: Latin text aligns right in the head, caption, rows, cards, the login and the consent step, and so do the search and the paste field, empty and with a text", run: function(t) {
    function fieldAlignsRight(field, label) {
      ;["", "ab"].forEach(function(text) {
        field.text = text; t.wait(40)
        t.eq(field.effectiveHorizontalAlignment, Qt.AlignRight, label + " with '" + text + "'")
      })
      field.text = ""; t.wait(40)
    }
    fieldAlignsRight(t.panel.searchField, "the search")
    var head = t.find(function(i) { return String(i).startsWith("HeroBar_") && i.visible })
    var actions = t.find(function(i) { return String(i).startsWith("MainAction_") && i.visible })
    latinAlignsRight(t, head && C.textItem(t, t.panel.heroLine.text, head), "head")
    latinAlignsRight(t, actions && C.textItem(t, t.panel.mainCaption, actions), "caption")

    var place = t.row("New York")
    t.check(place, "no New York row")
    if (place) {
      latinAlignsRight(t, C.textItem(t, "New York", place), "place title")
      latinAlignsRight(t, C.textItem(t, place.subtitle, place), "place description")
    }

    C.setView(t, "settings")
    var setting = t.panel.settingsFlick.rowAt(0)
    t.check(setting, "no first setting")
    if (setting) {
      latinAlignsRight(t, C.textItem(t, setting.title, setting), "setting title")
      latinAlignsRight(t, C.textItem(t, setting.description, setting), "setting description")
    }

    ;["daemon-down", "signed-out"].forEach(function(state) {
      t.start(state)
      var card = t.find(function(i) { return String(i).startsWith("Card_") && i.visible })
      t.check(card, state + ": no card")
      if (card) {
        latinAlignsRight(t, C.textItem(t, card.title, card), state + " title")
        latinAlignsRight(t, C.textItem(t, card.description, card), state + " description")
      }
    })

    t.start("signed-out", { vars: ["KILLSWITCH=enabled"] })
    var signin = t.find(function(i) { return String(i).startsWith("SignInView_") && i.visible })
    t.check(signin, "signed-out: no login view")
    if (signin) latinAlignsRight(t, C.textItem(t, t.panel.strings.t("signin.killSwitch"), signin), "Kill Switch line")
    fieldAlignsRight(t.panel.pasteField, "the paste field")
    if (signin) {
      // The paste field's caption says the text is not a token.
      t.panel.pasteField.text = "https://example.com"
      latinAlignsRight(t, t.find(function(i) { return i.objectName === "signinCaption" && i.visible }), "paste caption")
      // The note after a logout by token.
      t.vpn.tokenNote = true
      t.wait(40)
      latinAlignsRight(t, t.find(function(i) { return i.objectName === "tokenNote" && i.visible }), "token note")
    }

    t.start("consent")
    t.check(t.until(function() { return t.panel.screen === "consent" }, 3000), "no consent step")
    var consent = t.find(function(i) { return String(i).startsWith("ConsentView_") && i.visible })
    t.check(consent, "consent: no step")
    if (consent) {
      latinAlignsRight(t, C.textItem(t, t.panel.strings.t("consent.title"), consent), "consent title")
      latinAlignsRight(t, C.textItem(t, t.panel.strings.t("consent.essentialTitle"), consent), "consent heading")
      latinAlignsRight(t, C.textItem(t, t.panel.strings.t("consent.private"), consent), "consent text")
    }
  } },
]
