.pragma library
.import "common.js" as C

// Polling and commands, the catalog and its cache, server load, home and
// keyboard layouts, saved settings, and the safety of shown text. Where
// the data comes from and when: docs/how-it-works.md.

function count(t, line) { return t.calls().filter(function(c) { return c === line }).length }
// The runs of `nordvpn <name>` in this sandbox that have not ended.
function running(t, name) {
  return Number(t.sh("grep -lszxF \"FAKE_NORDVPN_DIR=$FAKE_NORDVPN_DIR\" /proc/[0-9]*/environ | while IFS=/ read -r _ _ pid _; do "
    + "tr '\\0' ' ' 2>/dev/null </proc/$pid/cmdline | grep -q '[f]ake-nordvpn.sh " + name + "' && echo; done | wc -l"))
}

// The downloads of the list of all servers.
function serverLists(t) { return t.calls().filter(function(c) { return c.indexOf("curl") === 0 && c.indexOf("servers?limit=0") !== -1 }) }
// The names in the cache's folder that begin with `servers`.
function serversCache(t) { return t.sh("ls \"$CASES_WORK/cache/imurashka.nordvpn\" | grep servers").trim() }

// The servers whose load was asked for, as the addresses have them.
function loads(t) { return t.calls().map(function(c) { return (/filters\[servers\.name\]=([^&]*)/.exec(c) || [])[1] }).filter(function(name) { return name }) }

function countries(t) { return t.calls().filter(function(c) { return c.indexOf("curl") === 0 && c.indexOf("servers/countries") !== -1 }).length }

function loadText(t, text) {
  var stats = t.find(function(i) { return String(i).startsWith("StatsCard_") && i.visible })
  var label = stats && C.textItem(t, "LOAD", stats)
  return label && C.textItem(t, text, label.parent)
}

function plainText(t, text, label, owner) {
  var item = C.textItem(t, text, owner)
  t.check(item, label + ": no text item with " + text)
  if (item) t.eq(item.textFormat, 0, label + ": text format (0 is plain)")
}

function verticalBar(t, list) {
  return t.find(function(item) { return item.parent === list && item.minimumSize !== undefined && item.policy !== undefined })
}

function scrollWithMouse(t, list, label, drag) {
  var bar = verticalBar(t, list)
  t.check(bar && bar.visible, label + ": fixture must have a scrollbar")
  if (!bar || !bar.visible) return

  var thumb = bar.contentItem
  var below = Math.round((thumb.y + thumb.height + bar.height) / 2)
  var start = list.contentY
  // Drag the visible thumb and press the track in the wider hit area.
  var x = Math.round(drag ? thumb.x + thumb.width / 2 : thumb.x - 5)
  var y = drag ? Math.round(thumb.y + thumb.height / 2) : below
  t.press(bar, x, y)
  if (drag) {
    t.check(Math.abs(list.contentY - start) < 1, label + ": pressing the thumb moved the list")
    t.move(bar, x, below)
    t.check(list.contentY > start + 1, label + ": dragging the thumb did not scroll down")
  } else {
    t.check(list.contentY > start + 1, label + ": pressing the track did not scroll down")
  }
  t.release(bar, x, below)
  t.check(list.contentY > start + 1, label + ": the list jumped back on release")
}

function checkScrollbarMouse(t, drag) {
  var p = t.panel
  ;["favorites", "locations", "specialty", "settings", "search"].forEach(function(view) {
    C.setView(t, view === "search" ? "locations" : view)
    if (view === "search") t.type("a")
    var list = view === "settings" ? p.settingsFlick : p.locationList
    scrollWithMouse(t, list, view, drag)
  })
}

function contentRight(item, list) {
  var right = item.mapToItem(list, item.width, 0).x
  for (var i = 0; i < item.children.length; i++) {
    var child = item.children[i]
    if (child.visible) right = Math.max(right, contentRight(child, list))
  }
  return right
}

function checkListGutters(t, checkRow) {
  var p = t.panel
  var rowWidth = p.searchField.width - (p.metrics.listScrollGutter - p.metrics.listScrollReach)
  var views = ["favorites", "locations", "specialty", "settings", "search"]
  views.forEach(function(view) {
    C.setView(t, view === "search" ? "locations" : view)
    if (checkRow && view !== "settings" && view !== "search") {
      C.toggleRow(t, C.rowTitles(t)[p.rows.findIndex(function(r) { return r.expandable })])
      t.wait(40)
    }
    if (view === "search") t.type("s")
    var settings = view === "settings"
    var list = settings ? p.settingsFlick : p.locationList
    var cursor = settings ? "settingIndex" : "locIndex"
    var bar = verticalBar(t, list)
    t.check(bar && list.contentHeight > list.height, view + ": fixture must overflow and have a scrollbar")
    if (!bar) return
    t.check(!bar.active && bar.visible && bar.contentItem.visible && bar.contentItem.opacity > 0
      && bar.contentItem.width > 0 && bar.contentItem.height > 0 && bar.contentItem.color.a > 0, view + ": no thumb at rest")

    p.cursorActive = true
    p.area = "content"
    var count = settings ? p.settingIds.length : list.count
    for (var index = 0; index < count; index++) {
      var row = settings ? list.rowAt(index) : list.itemAtIndex(index)
      if (!settings && !row) {
        list.positionViewAtIndex(index, 1)
        list.forceLayout()
        row = list.itemAtIndex(index)
      }
      var label = view + " row " + index
      t.check(row, label + ": missing")
      if (!row) continue
      p[cursor] = index
      if (!row.isHeader) t.check(row.hasCursor, label + ": cursor box missing")
      var left = row.mapToItem(list, 0, 0).x
      var right = row.mapToItem(list, row.width, 0).x
      var rightInset = list.width - p.metrics.listScrollGutter - right
      t.eq(row.width, rowWidth, label + ": width")
      t.check(Math.abs(row.mapToItem(p.searchField, 0, 0).x) < 0.01, label + ": row does not line up with the search field")
      t.check(left > 0 && Math.abs(left - rightInset) < 0.01, label + ": cursor insets " + left + " and " + rightInset)
      var thumbLeft = bar.contentItem.mapToItem(list, 0, 0).x
      t.check(thumbLeft > right && thumbLeft >= contentRight(row, list), label + ": thumb covers the cursor or row content")
      t.check(bar.x >= right - p.metrics.listRowInset, label + ": scrollbar hit area extends past the row padding")
      if (checkRow) checkRow(row, view, index, label)
    }
  })
}

function inkEdge(t, text, row, right) {
  var ink = t.textInk(text)
  return text.mapToItem(row, ink.x + (right ? ink.width : 0), 0).x
}

function rowPart(t, row, name) {
  return t.find(function(item) {
    if (item.objectName !== name || !item.visible) return false
    for (var parent = item.parent; parent; parent = parent.parent) if (parent === row) return true
    return false
  })
}

function checkRowPadding(t, rtl) {
  var seen = {}
  var starX
  var inset = t.panel.metrics.listRowInset
  checkListGutters(t, function(row, view, index, label) {
    var title = rowPart(t, row, row.isHeader ? "rowHeader" : "rowTitle")
    var lead = !row.isHeader && rowPart(t, row, "rowGlyph")
    var control = rowPart(t, row, "settingControl")
    var slot = rowPart(t, row, "rowChevronSlot")
    var last = slot || (control ? control.item : title)
    t.check(title && (row.isHeader || lead) && last, label + ": missing visible elements")
    if (!title || !(row.isHeader || lead) || !last) return

    if (view !== "settings" && !row.isHeader) {
      t.check(slot && slot.width > 0, label + ": missing chevron slot")
      if (slot) {
        var opens = row.row.expandable === true
        t.eq([slot.enabled, slot.iconText !== ""], [opens, opens], label + ": chevron in slot")
        if (row.row.type !== "quick") {
          var star = rowPart(t, row, "rowStar")
          t.check(star, label + ": missing star")
          if (star) {
            var x = star.mapToItem(t.panel, 0, 0).x
            if (starX === undefined) starX = x
            t.eq(x, starX, label + ": star column")
            var gap = rtl ? star.x - slot.x - slot.width : slot.x - star.x - star.width
            t.eq(gap, t.panel.metrics.row, label + ": gap between star and chevron slot")
          }
        }
      }
    }

    var firstX = lead ? inkEdge(t, lead, row, rtl) : title.mapToItem(row, rtl ? title.width : 0, 0).x
    var lastX = last.mapToItem(row, rtl ? 0 : last.width, 0).x
    var left = rtl ? lastX : firstX
    var right = row.width - (rtl ? firstX : lastX)
    t.check(Math.abs(left - right) <= 1 && Math.abs(left - inset) <= 1 && Math.abs(right - inset) <= 1,
      label + ": inner padding " + left + " and " + right + " px, expected " + inset)
    var kind = view === "settings" ? t.panel.settingIds[index]
      : (row.row.depth > 0 ? "nested" : (row.row.expandable ? "chevron" : row.row.type))
    seen[view + "/" + kind] = true
  })
  var expected = {
    favorites: ["quick", "country", "chevron", "city", "nested", "header"],
    locations: ["quick", "country", "chevron", "nested", "header"],
    specialty: ["group", "chevron", "nested"],
    settings: t.panel.settingIds,
    search: ["header", "group", "country", "chevron", "city"]
  }
  Object.keys(expected).forEach(function(view) {
    expected[view].forEach(function(kind) { t.check(seen[view + "/" + kind], view + ": no " + kind + " row was checked") })
  })
}

// The usual Specialty list fits. Add groups so this case can check its thumb.
var MANY_GROUPS = ["GROUP_LIST=Dedicated_IP Double_VPN Onion_Over_VPN Standard_VPN_Servers Dedicated_Server Obfuscated P2P"]

var cases = [
  // Polling
  { id: "DATA-01", state: "off", closed: true, settings: { favorites: [], recent: [], refreshIntervalSec: 3 }, title: "Closed: status every refreshIntervalSec", run: function(t) {
    t.wait(300); t.clearCalls(); t.wait(6500)
    var n = count(t, "nordvpn status")
    t.check(n >= 2 && n <= 3, "status ran " + n + " times in 6.5 s at 3 s")
  } },
  { id: "DATA-02", state: "off", title: "Open: status every second", run: function(t) {
    t.clearCalls(); t.wait(3200)
    var n = count(t, "nordvpn status")
    t.check(n >= 3 && n <= 4, "status ran " + n + " times in 3.2 s")
  } },
  { id: "DATA-03", state: "off", closed: true, vars: ["CONNECT_SECONDS=6"], settings: { favorites: [], recent: [], refreshIntervalSec: 60 }, title: "Closed, connecting: every 1.5 s", run: function(t) {
    C.ipc(t, "connect").connect("c:DE"); t.wait(200); t.clearCalls(); t.wait(4600)
    var n = count(t, "nordvpn status")
    t.check(n >= 3 && n <= 4, "status ran " + n + " times in 4.6 s")
  } },
  { id: "DATA-04", state: "off", closed: true, title: "Opening reads settings, account and groups at once; every poll reads the first two again", run: function(t) {
    t.wait(2000); t.clearCalls(); t.panel.open()
    t.check(t.until(function() { return count(t, "nordvpn settings") > 0 && count(t, "nordvpn account") > 0 && count(t, "nordvpn groups") > 0 }, 1500), "not read at the open: " + t.calls())
    t.wait(2500)
    t.check(count(t, "nordvpn settings") >= 2 && count(t, "nordvpn account") >= 2, "not read with the polls: " + t.calls())
    t.eq(count(t, "nordvpn groups"), 1, "groups")
  } },
  { id: "DATA-09", state: "connected", closed: true, settings: { favorites: [], recent: [], refreshIntervalSec: 3 }, title: "Closed: the settings are read with every status; the groups, the account and the catalog are not", run: function(t) {
    t.wait(2500); t.clearCalls(); t.wait(6500)
    var n = count(t, "nordvpn settings")
    t.check(n >= 2 && n <= 3, "settings ran " + n + " times in 6.5 s at 3 s")
    t.eq([count(t, "nordvpn groups"), count(t, "nordvpn account"), countries(t)], [0, 0, 0], "groups, account, catalog")
  } },
  { id: "DATA-77", state: "connected", title: "While Nord's API gives no answer the open panel does not ask for the account with every poll; a change of the VPN and an opening ask at once, and one good answer ends it", run: function(t) {
    function asked() { return count(t, "nordvpn account") }
    t.setVar("ACCOUNT_FAIL=Something went wrong. Please try again. If the problem persists, contact our customer support.")
    t.wait(1500); t.clearCalls(); t.wait(3200)
    t.eq([count(t, "nordvpn status") >= 3, asked()], [true, 0], "status read, account reads in 3.2 s")
    t.fake("disconnect")
    t.check(C.called(t, "nordvpn account", 2500), "not asked after the disconnect")
    t.wait(300); t.panel.close(); t.clearCalls(); t.panel.open()
    t.check(C.called(t, "nordvpn account", 1000), "not asked at the open")
    t.wait(300); t.setVar("ACCOUNT_FAIL="); t.clearCalls(); t.wait(1500)
    t.eq(asked(), 0, "account reads before the wait is over")
    t.vpn.accountAt = 0
    t.wait(3200)
    t.check(asked() >= 2, "account reads after a good answer: " + asked())
  } },
  { id: "DATA-05", state: "off", title: "A hung status is stopped after 5 s; polling goes on", run: function(t) {
    t.setVar("FROZEN=1"); t.wait(1500); t.setVar("FROZEN=")
    t.fake("init connected")
    t.check(t.until(function() { return t.vpn.connected }, 7500), "polling stopped")
  } },
  { id: "DATA-78", state: "connected", title: "A client that prints without end is stopped at once: a reading command counts as failed and the last values stay, a status is no answer, a change says that it failed; then all goes on", run: function(t) {
    function stopped(name) {
      t.clearCalls()
      t.setVar("FLOOD=" + name)
      t.check(C.called(t, "nordvpn " + name, 3000), name + " did not run")
      t.check(t.until(function() { return running(t, name) === 0 }, 1500), name + " still runs")
      t.setVar("FLOOD=")
    }
    stopped("settings")
    t.eq([t.vpn.vpnSettings.known, t.vpn.vpnSettings.lanDiscovery, t.vpn.problem], [true, true, ""], "settings known, LAN discovery, problem")
    stopped("account")
    t.eq([t.vpn.loggedIn, t.panel.ready], [true, true], "logged in, normal panel")
    t.setVar("FLOOD=status")
    t.check(t.until(function() { return t.vpn.problem === "silent" }, 3000), "a flood is an answer: " + t.vpn.problem)
    t.setVar("FLOOD=")
    t.check(t.until(function() { return t.vpn.connected }, 3000), "no answer after the flood")
    t.setVar("FLOOD=set")
    t.vpn.setOption("notify", true)
    t.check(t.until(function() { return t.vpn.lastError !== "" && !t.vpn.busy }, 1500), "the change still runs")
    t.check(/^nordvpn exited with \d+$/.test(t.vpn.lastError), "error " + t.vpn.lastError.slice(0, 60))
    // Also one that ends well: nobody knows what it said.
    t.setVar("FLOOD_RC=0")
    t.vpn.setOption("notify", false)
    t.check(t.until(function() { return !t.vpn.busy }, 1500), "the change still runs")
    t.check(/^nordvpn exited with \d+$/.test(t.vpn.lastError), "error after exit code 0: " + t.vpn.lastError.slice(0, 60))
  } },
  { id: "DATA-80", state: "blocked", title: "Settings that break off keep the last values: Kill Switch still blocks the internet", run: function(t) {
    t.check(t.until(function() { return t.vpn.blocked }, 3000), "not blocked at the start")
    t.setVar("SETTINGS_FAIL=1")
    t.clearCalls()
    t.check(t.until(function() { return count(t, "nordvpn settings") >= 2 }, 4000), "the settings were not read")
    t.wait(300)
    t.eq([t.vpn.blocked, t.vpn.vpnSettings.killSwitch], [true, true], "blocked, Kill Switch")
  } },
  { id: "DATA-81", state: "off", vars: ["EMAIL=zoé@example.com", "EMAIL_SPLIT=3"], title: "A letter that comes in two parts is one letter", run: function(t) {
    t.check(t.until(function() { return t.vpn.email !== "" }, 3000), "no email")
    t.eq(t.vpn.email, "zoé@example.com", "email")
  } },
  { id: "DATA-06", state: "off", title: "Every command is an argument list, not a shell line", run: function(t) {
    C.clickRow(t, "Germany"); C.state(t, "connected"); t.vpn.disconnect(); t.wait(800)
    var parents = t.sh("sort -u \"$FAKE_NORDVPN_DIR/parents\"").split("\n").filter(function(s) { return s !== "" })
    t.eq(parents.filter(function(p) { return /^(sh|bash|dash|zsh)$/.test(p) }), [], "started from a shell: " + parents)
  } },
  { id: "DATA-07", state: "off", installed: false, title: "Not installed, then put back", run: function(t) {
    t.eq(t.panel.heroLine.text, "Not installed", "head")
    t.sh("mv -f \"$CASES_WORK/bin/nordvpn.off\" \"$CASES_WORK/bin/nordvpn\"")
    t.check(t.until(function() { return t.vpn.installed && t.panel.ready }, 3000), "still not installed")
  } },
  { id: "DATA-90", state: "off", title: "A nordvpn that is there and does not start is asked once a poll, not again and again; the panel comes back with it", run: function(t) {
    var bin = JSON.stringify(t.work + "/bin/nordvpn")
    // The name with .off is what start() puts back.
    t.sh("mv " + bin + " " + bin + ".off; printf '#!/bin/bash\\necho \"nordvpn $*\" >>\"$FAKE_NORDVPN_DIR/calls\"\\nexit 127\\n' >" + bin + "; chmod +x " + bin)
    t.check(t.until(function() { return t.vpn.problem === "silent" }, 3000), "still an answer: " + t.vpn.problem)
    t.clearCalls(); t.wait(3200)
    var n = count(t, "nordvpn status")
    t.check(n >= 1 && n <= 4, "status ran " + n + " times in 3.2 s")
    t.eq(t.vpn.installed, true, "installed")
    t.sh("mv -f " + bin + ".off " + bin)
    t.check(t.until(function() { return t.panel.ready && t.vpn.status.known }, 3000), "not back: " + t.vpn.problem)
  } },

  // The catalog
  { id: "DATA-20", state: "off", catalog: "download", title: "No cache: the catalog downloads and fills the list", run: function(t) {
    t.check(t.until(function() { return t.vpn.catalogFromApi }, 4000), "no catalog")
    t.check(t.sh("test -s \"$CASES_WORK/cache/imurashka.nordvpn/countries.json\" && echo yes").trim() === "yes", "no cache file")
    C.setView(t, "locations")
    t.check(t.panel.rows[2] && t.panel.rows[2].flag !== "", "no flags")
  } },
  { id: "DATA-21", state: "off", title: "A fresh cache: shown at once, nothing downloaded", run: function(t) {
    t.check(t.vpn.catalogFromApi, "not from the cache")
    t.wait(500)
    t.check(!t.calls().some(function(c) { return c.indexOf("curl") === 0 && c.indexOf("servers/countries") !== -1 }), "downloaded")
  } },
  { id: "DATA-22", state: "off", closed: true, title: "An old cache: shown at once, a fresh one replaces it", run: function(t) {
    t.sh("touch -d '2 days ago' \"$CASES_WORK/cache/imurashka.nordvpn/countries.json\"")
    t.clearCalls(); t.panel.open(); t.wait(1500)
    t.check(t.vpn.catalogFromApi, "not shown")
    t.eq(countries(t), 1, "downloads")
  } },
  { id: "DATA-23", state: "off", catalog: "names", title: "No cache, no network: names only", run: function(t) {
    t.check(t.until(function() { return t.vpn.catalog.length > 0 }, 3000), "empty")
    t.check(t.vpn.catalog.every(function(c) { return c.code === "" }), "codes")
  } },
  { id: "DATA-26", state: "off", catalog: "download", closed: true, title: "A download that breaks off: the limits are passed, the half file never lands", run: function(t) {
    t.sh("touch \"$FAKE_NORDVPN_DIR/curl-partial\"")
    t.panel.open()
    t.check(t.until(function() { return countries(t) === 1 && !t.vpn.catalogLoading && t.vpn.catalog.length > 0 }, 4000), "no download that ended, or no names")
    var get = t.calls().filter(function(c) { return c.indexOf("curl") === 0 && c.indexOf("servers/countries") !== -1 })
    t.check(get.length === 1 && /^curl -sfgL --compressed --max-redirs 0 --proto =https --max-time 20 --max-filesize 2000000 https:/.test(get[0]), "request " + get)
    t.eq(t.sh("ls \"$CASES_WORK/cache/imurashka.nordvpn\" | grep countries").trim(), "", "cache files")
    t.check(!t.vpn.catalogFromApi && t.vpn.catalog.every(function(c) { return c.code === "" }), "not the names")
  } },
  { id: "DATA-79", state: "off", catalog: "download", closed: true, title: "Links in the place of the cache's files: the catalog takes their place and nothing is written through them; no part of a download stays", run: function(t) {
    var dir = "\"$CASES_WORK/cache/imurashka.nordvpn\""
    t.sh("cd " + dir + " && echo mine >../mine && ln -sf ../mine countries.json && ln -sf ../mine countries.json.part && touch -hd '1 hour ago' countries.json.part")
    t.panel.open()
    t.check(t.until(function() { return t.vpn.catalogFromApi }, 4000), "no catalog")
    t.eq(t.sh("cd " + dir + " && cat ../mine && find . -name 'countries*' -printf '%P %y\\n'").trim().split("\n"), ["mine", "countries.json f"], "the file behind the links, the cache")
    // Not a folder that is a link either.
    t.start("off", { catalog: "download", closed: true })
    t.sh("cd " + dir + "/.. && mkdir -p elsewhere && mv imurashka.nordvpn aside && ln -s elsewhere imurashka.nordvpn")
    t.panel.open()
    t.check(t.until(function() { return t.vpn.catalog.length > 0 }, 4000), "no names")
    t.eq([t.vpn.catalogFromApi, t.sh("ls " + dir + "/../elsewhere").trim()], [false, ""], "a catalog, files behind the link")
    t.sh("cd " + dir + "/.. && rm imurashka.nordvpn && mv aside imurashka.nordvpn")
  } },
  { id: "DATA-82", state: "off", closed: true, title: "The catalog's address moved: the old cache stays, and no page takes its place", run: function(t) {
    var file = "\"$CASES_WORK/cache/imurashka.nordvpn/countries.json\""
    t.sh("touch -d '2 days ago' " + file + "; touch \"$FAKE_NORDVPN_DIR/curl-redirect\"")
    t.clearCalls(); t.panel.open()
    t.check(t.until(function() { return countries(t) === 1 }, 3000), "no download")
    t.wait(500)
    t.eq([t.sh("[ \"$(sha256sum <" + file + ")\" = \"$(sha256sum <\"$CASES_WORK/catalog.json\")\" ] && echo same").trim(), t.vpn.catalogFromApi], ["same", true], "the cache, the catalog")
  } },
  { id: "DATA-91", state: "off", closed: true, title: "An answer that is no list of countries: the old cache stays, and the next open asks again", run: function(t) {
    t.sh("cd \"$CASES_WORK\" && cp catalog.json good.json && touch -d '2 days ago' cache/imurashka.nordvpn/countries.json")
    ;['{"message":"try later"}', "[]"].forEach(function(answer) {
      t.sh("echo '" + answer + "' >\"$CASES_WORK/catalog.json\"")
      t.clearCalls(); t.panel.open()
      t.check(t.until(function() { return countries(t) === 1 && !t.vpn.catalogLoading }, 4000), answer + ": no download that ended")
      t.eq([t.sh("cd \"$CASES_WORK\" && [ \"$(sha256sum <good.json)\" = \"$(sha256sum <cache/imurashka.nordvpn/countries.json)\" ] && echo same").trim(), t.vpn.catalogFromApi], ["same", true], answer + ": the cache, the catalog")
      t.panel.close(); t.wait(200)
    })
    t.sh("mv \"$CASES_WORK/good.json\" \"$CASES_WORK/catalog.json\"")
  } },
  { id: "DATA-92", state: "off", closed: true, title: "A new cache that cannot be read, or with a time in the future: the next open downloads both files, once", run: function(t) {
    ;["echo broken | tee countries.json >servers.json", "touch -d '400 days' countries.json servers.json"].forEach(function(command) {
      t.sh("cd \"$CASES_WORK/cache/imurashka.nordvpn\" && " + command)
      t.rebuild({ closed: true }); t.clearCalls()
      for (var i = 0; i < 2; i++) {
        t.panel.open()
        t.check(t.until(function() { return countries(t) === 1 && serverLists(t).length === 1 && !t.vpn.catalogLoading && !t.vpn.serversLoading }, 4000), command + ": downloads " + [countries(t), serverLists(t).length])
        t.wait(300); t.panel.close(); t.wait(200)
      }
      t.eq([countries(t), serverLists(t).length, t.vpn.catalogFromApi, t.vpn.servers.length > 0], [1, 1, true, true], command + ": downloads, catalog, servers")
      t.eq(t.sh("find \"$CASES_WORK/cache/imurashka.nordvpn\" -name '*.json' -newermt '1 minute'"), "", command + ": files from the future")
    })
  } },
  { id: "DATA-83", state: "off", catalog: "names", closed: true, title: "A cache of more than 2 MB is not read whole: names only", run: function(t) {
    t.sh("{ head -c 2500000 /dev/zero | tr '\\0' ' '; cat \"$CASES_WORK/catalog.json\"; } >\"$CASES_WORK/cache/imurashka.nordvpn/countries.json\"")
    t.rebuild()
    t.check(t.until(function() { return t.vpn.catalog.length > 0 }, 4000), "no names")
    t.wait(500)
    t.eq(t.vpn.catalogFromApi, false, "a catalog from a file over the limit")
  } },
  { id: "DATA-28", state: "off", catalog: "names", closed: true, title: "A failed download is tried again at the next open, and not at every poll", run: function(t) {
    t.panel.open()
    t.check(t.until(function() { return countries(t) === 1 && t.vpn.catalog.length > 0 }, 4000), "no try, or no names")
    t.wait(2500)
    t.eq(countries(t), 1, "downloads while the panel stays open")
    // The network is back.
    t.sh("rm \"$FAKE_NORDVPN_DIR/no-catalog\"")
    t.panel.close(); t.wait(200); t.panel.open()
    t.check(t.until(function() { return t.vpn.catalogFromApi }, 4000), "no catalog at the next open")
    t.panel.close(); t.wait(200); t.panel.open(); t.wait(800)
    t.eq(countries(t), 2, "downloads after one that worked")
  } },
  { id: "DATA-27", state: "blocked", catalog: "names", title: "Kill Switch on, no cache, the API out of reach: the names from nordvpn countries", run: function(t) {
    t.check(t.until(function() { return t.vpn.catalog.length > 0 }, 4000), "no names")
    t.check(C.called(t, "nordvpn countries", 100), "no countries")
    t.check(t.calls().some(function(c) { return c.indexOf("curl -sfgL --compressed --max-redirs 0 --proto =https --max-time 20 ") === 0 }), "no time limit")
    t.check(t.panel.ready, "panel not ready")
  } },

  // Every server and its groups (Servers.js)
  { id: "DATA-84", state: "off", catalog: "download", closed: true, title: "No cache: the list of all servers downloads, made small, and the next open asks for nothing", run: function(t) {
    t.eq(t.vpn.servers.length, 0, "entries before the download")
    t.panel.open()
    t.check(t.until(function() { return t.vpn.servers.length > 0 }, 4000), "no servers")
    // HTTPS to one host, with limits, and nothing in it about the user or the plugin.
    t.eq(serverLists(t), ["curl -sfgL --compressed --max-redirs 0 --proto =https --max-time 20 --max-filesize 10000000 https://api.nordvpn.com/v1/servers?limit=0"
      + "&fields[servers.hostname]&fields[servers.status]&fields[servers.locations.country.code]&fields[servers.locations.country.city.name]"
      + "&fields[servers.specifications.identifier]&fields[servers.specifications.values.value]"
      + "&fields[servers.groups.id]&fields[servers.technologies.id]&fields[servers.technologies.pivot.status]"], "requests")
    t.eq(serversCache(t), "servers.json", "cache files")
    t.eq(t.sh("[ \"$(sha256sum <\"$CASES_WORK/cache/imurashka.nordvpn/servers.json\")\" = \"$(sha256sum <\"$CASES_WORK/servers.json\")\" ] && echo same").trim(), "same", "the small list")
    t.panel.close(); t.wait(200); t.panel.open(); t.wait(500)
    t.eq(serverLists(t).length, 1, "downloads")
  } },
  { id: "DATA-85", state: "off", title: "A fresh cache of the servers: read at once, nothing downloaded", run: function(t) {
    t.check(t.until(function() { return t.vpn.servers.length > 0 }, 2000), "not from the cache")
    t.wait(500)
    t.eq(serverLists(t), [], "downloads")
  } },
  { id: "DATA-86", state: "off", catalog: "names", closed: true, title: "The servers do not download: the panel works without them, and the next open tries again", run: function(t) {
    t.panel.open()
    t.check(t.until(function() { return serverLists(t).length === 1 && t.vpn.catalog.length > 0 }, 4000), "no try, or no names")
    C.setView(t, "specialty")
    t.wait(2500)
    t.eq([t.vpn.servers.length, serverLists(t).length, serversCache(t), t.vpn.lastError], [0, 1, "", ""], "entries, downloads while the panel stays open, cache files, error")
    t.check(t.panel.groups.some(function(g) { return g.group === "Double_VPN" }), "no server groups")
    t.sh("rm \"$FAKE_NORDVPN_DIR/no-catalog\"")
    t.panel.close(); t.wait(200); t.panel.open()
    t.check(t.until(function() { return t.vpn.servers.length > 0 }, 4000), "no servers at the next open")
  } },
  { id: "DATA-87", state: "off", closed: true, title: "An old cache of the servers stays when the download breaks off or the address moved; a good one replaces it", run: function(t) {
    var file = "\"$CASES_WORK/cache/imurashka.nordvpn/servers.json\""
    var old = "[{\"tag\":\"pl\",\"code\":\"PL\",\"city\":\"Warsaw\",\"entry\":\"\",\"groups\":[11],\"technologies\":[35],\"numbers\":[1]}]"
    t.sh("echo '" + old + "' >" + file)
    t.rebuild({ closed: true })
    var broken = ["curl-partial", "curl-redirect"]
    for (var i = 0; i < broken.length; i++) {
      t.sh("touch -d '2 days ago' " + file + "; touch \"$FAKE_NORDVPN_DIR/" + broken[i] + "\"")
      t.clearCalls(); t.panel.open()
      t.check(t.until(function() { return serverLists(t).length === 1 }, 3000), broken[i] + ": no download")
      t.wait(500)
      t.eq([t.sh("cat " + file).trim(), serversCache(t), t.vpn.servers.length], [old, "servers.json", 1], broken[i] + ": the cache, its files, the entries")
      t.sh("rm \"$FAKE_NORDVPN_DIR/" + broken[i] + "\"")
      t.panel.close(); t.wait(200)
    }
    t.panel.open()
    t.check(t.until(function() { return t.vpn.servers.length > 1 }, 4000), "no new servers")
  } },

  // Server load
  { id: "DATA-30", state: "connected", title: "One load request by server name", run: function(t) {
    t.until(function() { return t.vpn.serverLoad >= 0 }, 3000)
    var loads = t.calls().filter(function(c) { return c.indexOf("filters[servers.name]") !== -1 })
    t.eq(loads, ["curl -sfg --proto =https --max-time 10 --max-filesize 500000 https://api.nordvpn.com/v1/servers?filters[servers.name]=Poland%20%23282&limit=1"], "requests")
    t.eq(t.panel.stats[3].value, "42%", "load")
  } },
  { id: "DATA-08", state: "connected", closed: true, settings: { favorites: [], recent: [], refreshIntervalSec: 3 }, title: "Closed: no load is read, however long", run: function(t) {
    // A minute in the plugin; shortened here, and still nothing runs while closed.
    t.vpn.loadIntervalMs = 300
    t.wait(300); t.clearCalls(); t.wait(3500)
    t.check(count(t, "nordvpn status") >= 1, "no polling")
    t.eq(t.calls().filter(function(c) { return c.indexOf("curl") === 0 }), [], "curl")
  } },
  { id: "DATA-32", state: "connected", title: "Open: the load is read again every interval", run: function(t) {
    t.check(t.until(function() { return t.vpn.serverLoad >= 0 }, 3000), "no load")
    // A minute in the plugin; shortened here.
    t.vpn.loadIntervalMs = 500
    t.clearCalls(); t.wait(1800)
    var n = t.calls().filter(function(c) { return c.indexOf("filters[servers.name]") !== -1 }).length
    t.check(n >= 2 && n <= 4, "load read " + n + " times in 1.8 s at 0.5 s")
  } },
  { id: "DATA-31", state: "connected", load: "other", title: "An answer about another server", run: function(t) {
    t.wait(1500)
    t.check(t.calls().some(function(c) { return c.indexOf("filters[servers.name]=Poland%20%23282") !== -1 }), "no load request for Poland #282")
    t.check(loadText(t, "—"), "the load has no dash")
  } },
  { id: "DATA-33", state: "connected", title: "The server changes: —, then the new load, also when it changes again while the load is read", run: function(t) {
    t.check(t.until(function() { return loadText(t, "42%") }, 3000), "the first load did not show")
    t.sh("echo 77 >\"$FAKE_NORDVPN_DIR/load\"\necho 1 >\"$FAKE_NORDVPN_DIR/curl-delay\"")
    t.setVar("SERVER=Germany #1234", "COUNTRY=Germany", "CITY=Frankfurt")
    t.check(t.until(function() { return t.vpn.status.server === "Germany #1234" }, 3000), "the server did not change")
    t.check(loadText(t, "—") && !loadText(t, "42%"), "the old load stayed after the server changed")
    t.check(t.until(function() { return loadText(t, "77%") }, 3000), "the new load did not show")
    t.sh("echo 2 >\"$FAKE_NORDVPN_DIR/curl-delay\"")
    t.setVar("SERVER=Poland #318", "COUNTRY=Poland", "CITY=Warsaw")
    t.check(t.until(function() { return t.vpn.status.server === "Poland #318" }, 3000), "the server did not change again")
    t.setVar("SERVER=Sweden #400", "COUNTRY=Sweden", "CITY=Stockholm")
    t.check(t.until(function() { return t.vpn.status.server === "Sweden #400" }, 3000), "the server did not change while the load was read")
    t.check(t.until(function() { return loadText(t, "77%") }, 6000), "the load of the last server did not show")
    t.eq(loads(t).slice(-2), ["Poland%20%23318", "Sweden%20%23400"], "the servers asked for")
  } },
  { id: "DATA-93", state: "connected", title: "A load that cannot be read is —, not the one of the last opening", run: function(t) {
    t.check(t.until(function() { return loadText(t, "42%") }, 3000), "the first load did not show")
    t.panel.close(); t.sh("echo fail >\"$FAKE_NORDVPN_DIR/load\""); t.panel.open()
    t.check(t.until(function() { return loadText(t, "—") }, 3000), "the old load stayed")
  } },

  // Layouts
  { id: "DATA-41", state: "off", layouts: "us,ru", title: "Layouts are read once a search misses, once per open", run: function(t) {
    function reads() { return t.calls().filter(function(c) { return c === "hyprctl -j getoption input:kb_layout" }).length }
    t.type("zzz"); t.until(function() { return t.vpn.layoutKeys !== null }, 4000)
    var a = reads()
    t.type("q"); t.panel.searchField.text = ""; t.type("qqq"); t.wait(800)
    var b = reads()
    t.panel.close(); t.wait(300); t.panel.open(); t.wait(200); t.type("zzz"); t.until(function() { return t.vpn.layoutKeys !== null }, 4000)
    t.eq([a, b, reads()], [1, 1, 2], "reads")
  } },
  { id: "DATA-42", state: "off", layouts: "us,ru", title: "Without python3 the search still works, no error", run: function(t) {
    t.sh("mv \"$CASES_WORK/sys/python3\" \"$CASES_WORK/sys/python3.off\"")
    t.type("пук"); t.until(function() { return t.vpn.layoutKeys !== null }, 4000)
    t.sh("mv \"$CASES_WORK/sys/python3.off\" \"$CASES_WORK/sys/python3\"")
    t.eq([t.panel.rows.length, t.vpn.lastError], [0, ""], "rows, error")
    t.panel.searchField.text = ""; t.type("ger")
    t.eq(C.rowTitles(t)[0], "Germany", "search")
  } },

  // Saved settings
  { id: "DATA-50", state: "off", settings: { favorites: [], recent: [], refreshIntervalSec: 7, other: "kept" }, title: "A star, a connect and a pause length are saved; other keys stay", run: function(t) {
    C.setView(t, "locations"); C.cursorTo(t, "Sweden"); t.key(Qt.Key_S, Qt.ControlModifier)
    C.clickRow(t, "Germany"); C.state(t, "connected")
    t.click(t.button("Pause"))
    t.click(t.find(function(i) { return i.text === "15m" && i.selected !== undefined && i.visible && i.width > 0 }))
    C.state(t, "paused")
    var s = t.settings
    t.eq([s.id, s.favorites, s.recent, s.lastTarget, s.pauseLast, s.refreshIntervalSec, s.other],
      ["imurashka.nordvpn", ["c:SE"], ["c:DE"], "c:DE", "15m", 7, "kept"], "entry")
  } },
  { id: "DATA-51", state: "off", settings: { favorites: "x", recent: [1, 2, "c:DE"] }, title: "Broken favorites: none shown, the next star is clean", run: function(t) {
    C.setView(t, "locations"); C.cursorTo(t, "Sweden"); t.key(Qt.Key_S, Qt.ControlModifier)
    t.eq(t.settings.favorites, ["c:SE"], "favorites")
  } },
  { id: "DATA-52", state: "connected", settings: { favorites: [], recent: [], pauseLast: "2h" }, title: "pauseLast 2h: 5m lit", run: function(t) {
    t.click(t.button("Pause"))
    t.check(t.find(function(i) { return i.text === "5m" && i.selected === true && i.visible }), "5m not lit")
  } },
  { id: "DATA-53", state: "paused", settings: { favorites: [], recent: [], lastTarget: "c:XX" }, title: "Paused before the panel started, with an unknown lastTarget: Resume now goes to the fastest server", run: function(t) {
    t.clearCalls(); t.click(t.button("Resume now"))
    C.called(t, "nordvpn connect")
    t.eq(C.switches(t), ["nordvpn connect"], "commands")
  } },

  // Panel layout
  { id: "DATA-67", state: "off", vars: MANY_GROUPS, title: "Each tab and search: a visible scrollbar beside the rows and symmetric cursor insets", run: checkListGutters },
  { id: "DATA-68", state: "off", vars: MANY_GROUPS, language: "ar", title: "Arabic: the scrollbar stays to the right of the rows and cursor", run: checkListGutters },
  { id: "DATA-69", state: "off", title: "Lists that fit hide the scrollbar and keep the same row width", run: function(t) {
    C.setView(t, "locations")
    var list = t.panel.locationList
    var width = list.itemAtIndex(0).width
    t.type("a")
    var bar = verticalBar(t, list)
    t.check(bar && bar.visible && list.contentHeight > list.height, "long search: no scrollbar")
    t.key(Qt.Key_A, Qt.ControlModifier)
    t.type("double")
    t.check(list.contentHeight <= list.height && !bar.visible, "short search: scrollbar shown")
    t.eq(list.itemAtIndex(1).width, width, "short search: row width")
    t.key(Qt.Key_Escape)
    C.setView(t, "specialty")
    list = t.panel.locationList
    bar = verticalBar(t, list)
    t.check(bar && list.contentHeight <= list.height && !bar.visible, "Specialty: scrollbar shown")
    t.eq(list.itemAtIndex(0).width, width, "Specialty: row width")
  } },
  { id: "DATA-70", state: "off", vars: MANY_GROUPS, title: "Every list row has equal inner padding and cursor insets", run: function(t) { checkRowPadding(t, false) } },
  { id: "DATA-71", state: "off", vars: MANY_GROUPS, language: "ar", title: "Arabic: every list row mirrors its inner padding and keeps equal cursor insets", run: function(t) { checkRowPadding(t, true) } },
  { id: "DATA-72", state: "off", vars: MANY_GROUPS, title: "Each tab and search scrolls when the thumb is dragged", run: function(t) { checkScrollbarMouse(t, true) } },
  { id: "DATA-73", state: "off", vars: MANY_GROUPS, title: "Each tab and search scrolls when the wider track below the thumb is pressed", run: function(t) { checkScrollbarMouse(t, false) } },
  { id: "DATA-74", state: "off", vars: MANY_GROUPS, language: "ar", title: "Arabic: each tab and search scrolls when the thumb is dragged", run: function(t) { checkScrollbarMouse(t, true) } },
  { id: "DATA-75", state: "off", vars: MANY_GROUPS, language: "ar", title: "Arabic: each tab and search scrolls when the wider track below the thumb is pressed", run: function(t) { checkScrollbarMouse(t, false) } },
  { id: "DATA-76", state: "off", title: "A short screen: the list thumb can be dragged while the page also overflows", run: function(t) {
    C.setView(t, "locations")
    var card = t.find(function(i) { return i.availableCardHeight !== undefined && i.fittedContentHeight !== undefined })
    card.availableCardHeight = 400
    var page = t.panel.panelFlick
    t.check(t.until(function() { return page.height > 0 && page.contentHeight > page.height + 100 }, 2000), "the page fits")
    page.contentY = page.contentHeight - page.height
    var pageY = page.contentY
    scrollWithMouse(t, t.panel.locationList, "locations", true)
    t.eq(page.contentY, pageY, "page position")
  } },

  // Shown text
  { id: "DATA-60", state: "connected", vars: ["COUNTRY=<b>country</b>", "CITY=<b>city</b>", "IP=<b>ip</b>", "GROUP=<b>group</b>"], title: "The place, group and IP from status show as plain text", run: function(t) {
    plainText(t, "<b>city</b>, <b>country</b> · " + C.LTR("#282"), "place in the head")
    plainText(t, "Your IP <b>ip</b>", "caption")
    // The group shows only beside a place that leaves it the room.
    t.setVar("COUNTRY=Poland", "CITY=Warsaw")
    t.check(t.until(function() { return t.vpn.status.city === "Warsaw" }, 3000), "city " + t.vpn.status.city)
    plainText(t, "\u{F0582} <b>group</b> ›", "group in the head")
  } },
  { id: "DATA-64", state: "connected", vars: ["SERVER=<b>x</b> #282", "NO_COUNTRY=1"], title: "Without a place, the full server name reaches the bar tooltip as text", run: function(t) {
    t.panel.close()
    var icon = t.find(function(i) { return i.active !== undefined && i.tooltipText !== undefined })
    t.check(icon, "no bar icon")
    if (!icon) return
    t.hover(icon)
    t.check(t.until(function() { return t.tooltip !== "" }, 1000), "no tooltip")
    t.eq(t.tooltip, "NordVPN: <b>x</b> #282\npl282.nordvpn.com\nPost-quantum encryption", "tooltip sent to the bar")
    t.check(!t.calls().some(function(c) { return c.indexOf("filters[servers.name]") !== -1 }), "asked the API for a server name with markup")
  } },
  { id: "DATA-65", state: "off", vars: ["CONNECT_FAIL=<b>x</b>"], title: "A CLI error shows as plain text over the map", run: function(t) {
    C.clickRow(t, "Germany")
    t.check(t.until(function() { return C.textItem(t, "<b>x</b>") }, 4000), "the CLI error did not show")
    plainText(t, "<b>x</b>", "error in the head")
  } },
  { id: "DATA-66", state: "off", title: "The account email, plan and details show as plain text", run: function(t) {
    t.fake("init off 'EMAIL=<i>y</i>' 'SUBSCRIPTION=<b>x</b>' 'MFA=<b>z</b>'")
    t.rebuild()
    C.setView(t, "settings")
    var index = t.panel.settingIds.indexOf("plan")
    t.panel.scrollSettingIntoView(index)
    t.wait(150)
    var plan = t.panel.settingsFlick.rowAt(index)
    t.check(plan, "no plan row")
    if (plan) plainText(t, "<b>x</b>", "plan", plan)
    var account = t.panel.settingsFlick.rowAt(t.panel.settingIds.indexOf("account"))
    t.check(account, "no account row")
    if (account) plainText(t, "<i>y</i>", "email", account)
    var mfa = t.panel.settingsFlick.rowAt(C.settingAt(t, "mfa"))
    t.check(mfa, "no MFA row")
    if (mfa) plainText(t, "<b>z</b>", "MFA", mfa)
  } },

  // In the real bar, by hand (`bar`: the steps; tests/README.md)
  { id: "DATA-88", p: 1, bar: "Delete `countries.json` and `servers.json` in `~/.cache/imurashka.nordvpn` and run `omarchy restart shell`. Open the panel on Specialty and type `pl277` (or another server of `nordvpn status`) at once",
    expected: "First `Loading the server list…`, and within 5 s the row of the server with its city, with no other key. With the query deleted, Double VPN and Onion Over VPN have an arrow. Both files are there again, `servers.json` with about 70 KB",
    why: "NordVPN's real API, its real answer of 3.6 MB and the real `curl` and `jq`" }
]
