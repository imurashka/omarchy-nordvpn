.pragma library
.import "common.js" as C

// Polling and commands, the catalog and its cache, server load, home and
// keyboard layouts, saved settings, and the safety of shown text. Where
// the data comes from and when: docs/how-it-works.md.

function count(t, line) { return t.calls().filter(function(c) { return c === line }).length }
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
  { id: "DATA-04", state: "off", closed: true, title: "Opening reads settings, groups and account once", run: function(t) {
    t.wait(500); t.clearCalls(); t.panel.open(); t.wait(1500)
    t.eq([count(t, "nordvpn settings"), count(t, "nordvpn groups"), count(t, "nordvpn account")], [1, 1, 1], "settings, groups, account")
  } },
  { id: "DATA-05", state: "off", title: "A hung command is stopped after 10 s; polling goes on", run: function(t) {
    t.setVar("STATUS_HANG=1"); t.wait(1500); t.setVar("STATUS_HANG=")
    t.fake("init connected")
    t.check(t.until(function() { return t.vpn.connected }, 12000), "polling stopped")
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
    t.check(t.until(function() { return t.vpn.catalog.length > 0 }, 4000), "no names")
    var get = t.calls().filter(function(c) { return c.indexOf("curl") === 0 && c.indexOf("servers/countries") !== -1 })
    t.check(get.length === 1 && /^curl -sfL --proto =https --max-time 20 --max-filesize 2000000 -o \S+\.part /.test(get[0]), "request " + get)
    t.eq(t.sh("test -e \"$CASES_WORK/cache/imurashka.nordvpn/countries.json\" && echo cache").trim(), "", "cache file")
    t.check(!t.vpn.catalogFromApi && t.vpn.catalog.every(function(c) { return c.code === "" }), "not the names")
  } },
  { id: "DATA-27", state: "blocked", catalog: "names", title: "Kill Switch on, no cache, the API out of reach: the names from nordvpn countries", run: function(t) {
    t.check(t.until(function() { return t.vpn.catalog.length > 0 }, 4000), "no names")
    t.check(C.called(t, "nordvpn countries", 100), "no countries")
    t.check(t.calls().some(function(c) { return c.indexOf("curl -sfL --proto =https --max-time 20 ") === 0 }), "no time limit")
    t.check(t.panel.ready, "panel not ready")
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
  { id: "DATA-33", state: "connected", title: "The server changes: —, then the new load", run: function(t) {
    t.check(t.until(function() { return loadText(t, "42%") }, 3000), "the first load did not show")
    t.sh("echo 77 >\"$FAKE_NORDVPN_DIR/load\"\necho 1 >\"$FAKE_NORDVPN_DIR/curl-delay\"")
    t.setVar("SERVER=Germany #1234", "COUNTRY=Germany", "CITY=Frankfurt")
    t.check(t.until(function() { return t.vpn.status.server === "Germany #1234" }, 3000), "the server did not change")
    t.check(loadText(t, "—") && !loadText(t, "42%"), "the old load stayed after the server changed")
    t.check(t.until(function() { return loadText(t, "77%") }, 3000), "the new load did not show")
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
  { id: "DATA-53", state: "off", settings: { favorites: [], recent: [], lastTarget: "c:XX" }, title: "An unknown lastTarget connects to the fastest server", run: function(t) {
    C.setView(t, "settings"); t.wait(100); t.clearCalls(); t.key(Qt.Key_C)
    var a = C.called(t, "nordvpn connect") && t.calls().indexOf("nordvpn connect") !== -1
    C.state(t, "connected")
    t.fake("pause 5m"); C.state(t, "paused"); t.clearCalls(); t.click(t.button("Resume now"))
    var b = C.called(t, "nordvpn connect") && t.calls().indexOf("nordvpn connect") !== -1
    t.eq([a, b], [true, true], "c, Resume")
  } },

  // Shown text
  { id: "DATA-60", state: "connected", vars: ["COUNTRY=<b>country</b>", "CITY=<b>city</b>", "IP=<b>ip</b>", "GROUP=<b>group</b>"], title: "The place, group and IP from status show as plain text", run: function(t) {
    plainText(t, "<b>city</b>, <b>country</b> · " + C.LTR("#282"), "place in the head")
    plainText(t, "\u{F0582} <b>group</b> ›", "group in the head")
    plainText(t, "Your IP <b>ip</b>", "caption")
  } },
  { id: "DATA-64", state: "connected", vars: ["SERVER=<b>x</b> #282", "NO_COUNTRY=1"], title: "Without a place, the full server name reaches the bar tooltip as text", run: function(t) {
    t.panel.close()
    var icon = t.find(function(i) { return i.active !== undefined && i.tooltipText !== undefined })
    t.check(icon, "no bar icon")
    if (!icon) return
    t.hover(icon)
    t.check(t.until(function() { return t.tooltip !== "" }, 1000), "no tooltip")
    t.eq(t.tooltip, "NordVPN: <b>x</b> #282", "tooltip sent to the bar")
    t.check(!t.calls().some(function(c) { return c.indexOf("filters[servers.name]") !== -1 }), "asked the API for a server name with markup")
  } },
  { id: "DATA-65", state: "off", vars: ["CONNECT_FAIL=<b>x</b>"], title: "A CLI error shows as plain text in the head", run: function(t) {
    C.clickRow(t, "Germany")
    t.check(t.until(function() { return C.textItem(t, "<b>x</b>") }, 4000), "the CLI error did not show")
    plainText(t, "<b>x</b>", "error in the head")
  } },
  { id: "DATA-66", state: "off", title: "The account plan shows as plain text and the email stays hidden", run: function(t) {
    // The fake prints the subscription after its normal email. Add a second
    // email line there so the parser reads an address with markup.
    t.fake("init off $'SUBSCRIPTION=<b>x</b>\\nEmail address: <b>email</b>@example.com'")
    t.check(t.fake("account").indexOf("Email address: <b>email</b>@example.com") !== -1, "the fake did not print the email")
    t.rebuild()
    C.setView(t, "settings")
    var index = t.panel.settingIds.indexOf("account")
    t.panel.scrollSettingIntoView(index)
    t.wait(150)
    var account = t.panel.settingsFlick.rowAt(index)
    t.check(account, "no account row")
    if (account) plainText(t, "Plan: <b>x</b>", "plan", account)
    t.check(!t.texts().some(function(s) { return s.indexOf("@example.com") !== -1 }), "an email shows")
  } },
]
