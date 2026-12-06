.pragma library
.import "common.js" as C

// docs/qa/data.md and docs/qa/bar.md: polling, the catalog, the load,
// layouts, saved settings, shown text, the bar icon and the IPC calls.

function count(t, line) { return t.calls().filter(function(c) { return c === line }).length }
function countries(t) { return t.calls().filter(function(c) { return c.indexOf("curl") === 0 && c.indexOf("servers/countries") !== -1 }).length }
function icon(t) { return t.find(function(i) { return i.active !== undefined && i.tooltipText !== undefined }) }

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
  { id: "DATA-26", blocked: "the size and time limits are curl's own flags (--max-filesize, --max-time) and the stand-in does not keep them; a half file never lands because curl writes .part and the shell renames it" },

  // Server load
  { id: "DATA-30", state: "connected", title: "One load request by server name", run: function(t) {
    t.until(function() { return t.vpn.serverLoad >= 0 }, 3000)
    var loads = t.calls().filter(function(c) { return c.indexOf("filters[servers.name]") !== -1 })
    t.eq(loads, ["curl -sfg --proto =https --max-time 10 --max-filesize 500000 https://api.nordvpn.com/v1/servers?filters[servers.name]=Poland%20%23282&limit=1"], "requests")
    t.eq(t.panel.stats[3].value, "42%", "load")
  } },
  { id: "DATA-31", state: "connected", load: "other", title: "An answer about another server", run: function(t) {
    t.wait(1500); t.eq(t.panel.stats[3].value, "—", "load")
  } },
  { id: "DATA-33", state: "connected", title: "The server changes: —, then the new load", run: function(t) {
    t.until(function() { return t.vpn.serverLoad >= 0 }, 3000)
    t.sh("echo 77 >\"$FAKE_NORDVPN_DIR/load\"")
    t.setVar("SERVER=Germany #1234", "COUNTRY=Germany", "CITY=Frankfurt")
    t.check(t.until(function() { return t.panel.stats[3].value === "77%" }, 3000), "load " + t.panel.stats[3].value)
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
  { id: "DATA-60", state: "connected", vars: ["COUNTRY=<b>X</b>", "CITY=Warsaw"], title: "Status text is plain (control characters: tests/cli.test.mjs)", run: function(t) {
    var line = t.find(function(i) { return i.text === t.panel.heroLine.text && i.textFormat !== undefined })
    t.eq([t.panel.heroLine.text.indexOf("Warsaw, <b>X</b>") === 0, line ? line.textFormat : -1], [true, 0], "text, format (0 is plain)")
  } },

  // The bar icon
  { id: "BAR-01", state: "connected", title: "Connected icon", run: function(t) { t.eq([icon(t).text, icon(t).active], ["\u{F099D}", false], "glyph, urgent") } },
  { id: "BAR-02", state: "off", title: "Off icon", run: function(t) { t.eq([icon(t).text, icon(t).active], ["\u{F099C}", false], "glyph, urgent") } },
  { id: "BAR-03", state: "connecting", title: "Connecting icon", run: function(t) { t.eq(icon(t).text, "\u{F11A2}", "glyph") } },
  { id: "BAR-04", state: "paused", title: "Paused icon", run: function(t) { t.eq(icon(t).text, "\u{F199B}", "glyph") } },
  { id: "BAR-05", state: "blocked", title: "Blocked icon, urgent", run: function(t) { t.eq([icon(t).text, icon(t).active], ["\u{F0ECC}", true], "glyph, urgent") } },
  { id: "BAR-06", state: "daemon-down", title: "Daemon-down icon, urgent", run: function(t) { t.eq([icon(t).text, icon(t).active], ["\u{F0ADD}", true], "glyph, urgent") } },
  { id: "BAR-07", state: "no-access", title: "No-access icon, urgent", run: function(t) { t.eq([icon(t).text, icon(t).active], ["\u{F0BC5}", true], "glyph, urgent") } },
  { id: "BAR-08", state: "off", installed: false, title: "Not installed: open shield, not urgent", run: function(t) { t.eq([icon(t).text, icon(t).active], ["\u{F099C}", false], "glyph, urgent") } },
  { id: "BAR-09", state: "signed-out", title: "Signed out: open shield, not urgent", run: function(t) { t.eq([icon(t).text, icon(t).active], ["\u{F099C}", false], "glyph, urgent") } },
  { id: "BAR-10", state: "connected", vars: ["KILLSWITCH=enabled"], title: "Connected with Kill Switch: connected shield", run: function(t) { t.eq([icon(t).text, icon(t).active], ["\u{F099D}", false], "glyph, urgent") } },

  // IPC
  { id: "IPC-08", state: "off", title: "Unknown targets", run: function(t) {
    var ipc = C.ipc(t, "connect"); t.clearCalls()
    var out = ["c:XX", "t:DE:Atlantis", "x", "c:de"].map(function(k) { return ipc.connect(k) })
    t.eq(out, ["unknown target", "unknown target", "unknown target", "unknown target"], "answers")
    t.check(C.notCalled(t, "nordvpn connect"), "ran")
  } },
  { id: "IPC-09", state: "off", catalog: "none", title: "No catalog: a country key is unknown", run: function(t) {
    t.eq(C.ipc(t, "connect").connect("c:DE"), "unknown target", "answer")
  } },
  { id: "IPC-16", state: "daemon-down", title: "status in daemon-down and not installed", run: function(t) {
    var a = C.ipc(t, "status").status()
    t.start("off", { installed: false })
    t.eq([a, C.ipc(t, "status").status()], ["disconnected", "disconnected"], "answers")
  } }
]
