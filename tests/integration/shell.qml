//@ pragma OmarchyLoadPatch
// The pragma is in the shell.qml of Omarchy too: its Quickshell then loads QML
// files in another way.
import QtQuick
import Quickshell
import Quickshell.Io
import QtTest
import qs.Commons
import qs.Commons as Commons
import "common.js" as Common
import "states.js" as States
import "actions.js" as Actions
import "keys.js" as Keys
import "lists.js" as Lists
import "specialty.js" as Specialty
import "settings.js" as Settings
import "data.js" as Data
import "bar.js" as Bar
import "language.js" as Language
import "update.js" as Update
import "signin.js" as Signin
import "monitors.js" as Monitors

// tests/integration/run.sh runs this in the sandbox (tools/sandbox/sandbox.sh):
// for each scripted case of tests/integration/*.js in the language CASES_LANGUAGE whose ID
// matches CASES_ONLY, it starts the fake in the case's state, builds the
// panel (CASES_PANEL_URL) afresh, opens it, runs the case's steps with
// QtTest pressing keys and clicking, and prints two lines:
//   CASE_START <id> <title>
//   CASE <id> pass
//   CASE <id> fail: <what was wrong>
ShellRoot {
  id: root
  // The panel a case works with, and the panels of all monitors: null for one
  // that was unplugged.
  property var widget: null
  property var widgets: []
  property var settingsNow: ({})
  property int switched: 0
  property string failure: ""

  readonly property string work: env("CASES_WORK", "")
  readonly property string fakeScript: env("CASES_FAKE", "")
  readonly property string cachePath: work + "/cache/imurashka.nordvpn/countries.json"
  readonly property string serversPath: work + "/cache/imurashka.nordvpn/servers.json"

  function env(name, fallback) {
    var v = Quickshell.env(name)
    return v === null || v === undefined || v === "" ? fallback : String(v)
  }

  FloatingWindow {
    id: win
    implicitWidth: 800
    implicitHeight: 1600
    color: Commons.Color.background
    Item { id: winContent; anchors.fill: parent }
    // The bars of two monitors, one under the other: a click misses its item
    // in a window wider than the offscreen screen (800).
    Repeater {
      id: hosts
      model: 2
      Item { required property int index; y: index * 800; width: 400; height: Style.bar.sizeHorizontal }
    }
    TestCase { id: qt; when: false; name: "cases" }
  }

  // Another window, which takes the keyboard from the panel.
  FloatingWindow { id: otherWindow; visible: false; implicitWidth: 100; implicitHeight: 100 }

  // Omarchy's bar and shell, one for all monitors.
  SandboxBar {
    id: fakeBar
    onEntrySaved: function(entry) {
      root.settingsNow = entry
      root.widgets.forEach(function(w) { if (w) w.settings = entry })
    }
    onPanelSwitched: function(direction) { root.switched = direction }
  }

  Process {
    id: shProcess
    property string out: ""
    property bool done: true
    stdout: StdioCollector { onStreamFinished: { shProcess.out = text; shProcess.done = true } }
  }

  TextMetrics { id: textMetrics }

  // --- what a case gets as `t` -------------------------------------------

  readonly property var t: ({
    // Runs a shell command and returns what it printed.
    sh: function(command) {
      shProcess.done = false
      shProcess.out = ""
      shProcess.command = ["bash", "-c", command]
      shProcess.running = true
      root.until(function() { return shProcess.done && !shProcess.running }, 10000)
      return shProcess.out
    },
    wait: function(ms) { root.wait(ms) },
    // Opens another window, like a terminal, over the open panel; `there` runs
    // while it has the keyboard.
    openWindow: function(there) {
      otherWindow.visible = true; root.wait(100)
      if (there) there()
      otherWindow.visible = false; winContent.Window.window.requestActivate(); root.wait(100)
    },
    until: function(fn, ms) { return root.until(fn, ms) },
    start: function(preset, opts) { return root.start(preset, opts || {}) },
    // Builds the panel again with the fake as it is now (a reopen of the shell).
    rebuild: function(opts) { return root.build(opts || {}) },
    // The panel of monitor `n` is the one the case works with from here on
    // (`t.panel`, `t.button` and the rest); the first one is 0.
    monitor: function(n) { root.widget = root.widgets[n] },
    // Takes monitor `n` away with its panel, and goes on with the other;
    // plug() brings it back.
    unplug: function(n) { root.unplug(n) },
    plug: function(n) { root.plug(n) },
    // What Omarchy does when a plugin is reloaded or turned off: the service
    // goes first, then the panels. build() starts them again.
    unload: function() { root.unload() },
    get service() { return fakeBar.service },
    // A Qt.Key_ code; a string goes through type(), which keeps QTest off non-ASCII.
    key: function(key, modifiers) {
      if (typeof key !== "number") { root.fail("key() takes a Qt.Key_ code, got " + JSON.stringify(key)); return }
      qt.keyClick(key, modifiers === undefined ? Qt.NoModifier : modifiers)
      root.wait(20)
    },
    // Holds a key down for `ms`, with the repeats that a keyboard sends (after
    // 250 ms, 40 times a second, as in Omarchy). QtTest has none, so these are
    // events of Linux for the pipe of run.sh: struct input_event, with the number
    // of the key in octal, then 1 for down, 2 for a repeat and 0 for up.
    hold: function(key, ms) {
      var number = ({ [Qt.Key_Return]: "34", [Qt.Key_Space]: "71", [Qt.Key_Down]: "154", [Qt.Key_Delete]: "157" })[key]
      root.t.sh("event() { printf '" + "\\0".repeat(16) + "\\1\\0\\" + number + "\\0\\'$1'\\0\\0\\0' >>\"$CASES_WORK/keys\"; }; "
        + "event 1; sleep 0.25; for ((i = 0; i < " + Math.round((ms - 250) / 25) + "; i++)); do event 2; sleep 0.025; done; event 0")
      root.wait(20)
    },
    // QTest::keyClick(char) aborts the whole process (QTEST_ASSERT in
    // qasciikey.cpp) on a character outside ASCII, so only printable ASCII
    // goes through it. Any other character is inserted at the caret of the
    // focused search field, which changes its text as typing does; with no
    // focused field the case fails instead.
    type: function(text) {
      for (var i = 0; i < text.length; i++) {
        var code = text.charCodeAt(i)
        if (code >= 0x20 && code <= 0x7e) { qt.keyClick(text[i]); continue }
        var f = root.widget ? root.widget.searchField : null
        if (!f || !f.activeFocus) { root.fail("cannot type '" + text[i] + "': no focused text field"); return }
        f.insert(f.cursorPosition, text[i])
      }
      root.wait(40)
    },
    click: function(item, button) {
      if (!item) { root.fail("nothing to click"); return }
      // The layout may still move the item (a row of buttons that just
      // changed): click once it has stood still for a moment.
      for (var n = 0, at = ""; n < 20; n++) {
        var p = item.mapToItem(null, 0, 0)
        var now = Math.round(p.x) + "," + Math.round(p.y) + "," + Math.round(item.width)
        if (now === at) break
        at = now
        root.wait(40)
      }
      // As a hand does: the panel asks where the pointer is. It takes a click at the
      // spot of the last one for the second of a double click, and this one is not.
      qt.mouseMove(item, item.width / 2, item.height / 2)
      if (root.widget.gate.second()) root.until(function() { return !root.widget.gate.swapped }, 1500)
      qt.mouseClick(item, item.width / 2, item.height / 2, button === undefined ? Qt.LeftButton : button)
      root.wait(50)
    },
    // A click at a point, at once: two of them are a double click.
    clickAt: function(item, x, y) { qt.mouseClick(item, x, y); root.wait(30) },
    doubleClick: function(item, x, y) {
      qt.mouseMove(item, x - 1, y); root.wait(20); qt.mouseMove(item, x, y); root.wait(20)
      var p = item.mapToItem(root.widget.keyCatcher, x, y)
      for (var i = 0; i < 2; i++) root.t.clickAt(root.widget.keyCatcher, p.x, p.y)
    },
    press: function(item, x, y) { qt.mousePress(item, x, y) },
    move: function(item, x, y) { qt.mouseMove(item, x, y) },
    release: function(item, x, y) { qt.mouseRelease(item, x, y); root.wait(50) },
    // The mouse wheel over the middle of `item`: dy 120 is a notch, negative scrolls down.
    wheel: function(item, dy) { if (item) { qt.mouseWheel(item, item.width / 2, item.height / 2, 0, dy); root.wait(50) } },
    hover: function(item) { if (item) { qt.mouseMove(item, item.width / 2, item.height / 2); root.wait(30) } },
    get panel() { return root.widget },
    get vpn() { return root.widget ? root.widget.vpn : null },
    get settings() { return root.settingsNow },
    get style() { return Style },
    get switched() { return root.switched },
    get tooltip() { return fakeBar.tooltip },
    calls: function() { return root.t.sh("cat \"$FAKE_NORDVPN_DIR/calls\" 2>/dev/null").split("\n").filter(function(l) { return l !== "" }) },
    clearCalls: function() { root.t.sh(": >\"$FAKE_NORDVPN_DIR/calls\"") },
    get fakeScript() { return root.fakeScript },
    get work() { return root.work },
    fake: function(args) { return root.t.sh("bash " + JSON.stringify(root.fakeScript) + " " + args) },
    // Changes the fake's state: setVar("STATUS=disconnected", ...).
    setVar: function() { root.setFake("put", Array.prototype.slice.call(arguments)) },
    texts: function() { return root.texts(root.widget) },
    shows: function(text) { return root.texts(root.widget).some(function(s) { return s.indexOf(text) !== -1 }) },
    find: function(fn) { return root.findItem(root.widget, fn) },
    findAll: function(fn) { var out = []; root.collect(root.widget, fn, out); return out },
    textInk: function(item) {
      textMetrics.font = item.font
      textMetrics.text = item.text
      return textMetrics.tightBoundingRect
    },
    // A row of the list whose title is `title`.
    row: function(title) {
      return root.findItem(root.widget, function(i) { return i.row !== undefined && i.rowIndex !== undefined && i.row && i.row.title === title || (i.row && i.row.type === "quick" && title === "Fastest server" && i.rowIndex !== undefined) })
    },
    card: function(title) { return root.findItem(root.widget, function(i) { return i.title === title && i.description !== undefined && i.glyph !== undefined && i.visible }) },
    button: function(text) { return root.findItem(root.widget, function(i) { return i.text === text && i.iconText !== undefined && i.visible && i.width > 0 }) },
    check: function(cond, message) { if (!cond) root.fail(message) },
    eq: function(actual, expected, message) {
      var a = JSON.stringify(actual), e = JSON.stringify(expected)
      if (a !== e) root.fail(message + ": " + a + ", expected " + e)
    },
    log: function(s) { console.log("CASE_LOG " + s) }
  })

  function fail(message) { if (failure === "") failure = message }

  // On a busy machine one turn of the event loop can take longer than `ms`, and
  // what a press changes shows after a few turns.
  function wait(ms) { for (var n = 0; n < 4; n++) qt.wait(ms / 4) }

  function until(fn, ms) {
    var end = Date.now() + (ms || 3000)
    while (Date.now() < end) {
      var ok = false
      try { ok = fn() } catch (e) { ok = false }
      if (ok) return true
      qt.wait(10)
    }
    try { return fn() } catch (e) { return false }
  }

  // A Text (or a component built on one, like KeyHints) or a text field.
  function isText(item) {
    return typeof item.text === "string" && item.font !== undefined && (item.lineCount !== undefined || item.cursorPosition !== undefined)
  }

  function collect(item, fn, out) {
    if (!item) return
    try { if (fn(item)) out.push(item) } catch (e) {}
    var kids = item.children || []
    var seen = false
    for (var i = 0; i < kids.length; i++) {
      if (kids[i] === item.contentItem) seen = true
      collect(kids[i], fn, out)
    }
    // A ListView's rows sit under its contentItem.
    if (item.contentItem && !seen) collect(item.contentItem, fn, out)
  }

  function findItem(item, fn) {
    var out = []
    collect(item, fn, out)
    return out.length > 0 ? out[0] : null
  }

  function texts(item) {
    var out = []
    collect(item, function(i) { return isText(i) && i.visible && i.opacity > 0 && String(i.text) !== "" }, out)
    return out.map(function(i) { return String(i.text) })
  }

  // `init <preset>` or `put` with variables: the fake prints only what it refuses.
  function setFake(command, vars) {
    var refused = t.fake(command + " " + vars.map(function(v) { return JSON.stringify(v) }).join(" ") + " 2>&1").trim()
    if (refused !== "") fail(refused)
  }

  // The fake in `preset` (with `opts.vars`), then the panel built and opened.
  //   opts.settings   the widget's entry (the default favorites and recents unless given)
  //   opts.vars       ["CONNECT_SECONDS=3", ...] for the fake
  //   opts.catalog    "api" (default: the cache), "download" (no cache; the API answers),
  //                   "names" (no cache, no API: `nordvpn countries`) or "none" (nothing at all)
  //   opts.installed  false: no nordvpn on the PATH
  //   opts.load       the server load the API answers, "fail" or "other"
  //   opts.layouts    the keyboard layouts, "us,ru"
  //   opts.closed     true: build it, but leave it closed
  //   opts.monitors   2: a panel on each of two monitors, only the first one opened
  //   opts.ownService true: a bar from a third party, which gets no service
  //   opts.unanswered true: do not wait for the first answer of `nordvpn`
  //   opts.release    the version of the plugin's latest GitHub release (none: a 404)
  //   opts.keepNotified  true: keep the version the last panel told the desktop about
  function start(preset, opts) {
    // The last case goes first: its service would read the state of this one,
    // and its calls would be counted here.
    stop()
    setFake("init " + preset, opts.vars || [])
    var catalog = opts.catalog || "api"
    var bin = JSON.stringify(work + "/bin/nordvpn")
    t.sh("cd \"$FAKE_NORDVPN_DIR\" && rm -f curl-delay curl-partial curl-redirect no-catalog recommend release " + (opts.keepNotified ? "" : JSON.stringify(cachePath.replace(/[^/]*$/, "notified-version")))
      + (opts.release ? " && echo " + JSON.stringify(opts.release) + " >release" : "") + " && echo " + JSON.stringify(String(opts.load === undefined ? 42 : opts.load)) + " >load && echo "
      + JSON.stringify(opts.layouts || "us") + " >layouts; "
      + (opts.installed === false ? "mv -f " + bin + " " + bin + ".off; " : "[ -f " + bin + ".off ] && mv -f " + bin + ".off " + bin + "; ")
      + (catalog === "api" ? "cp " + JSON.stringify(work + "/catalog.json") + " " + JSON.stringify(cachePath) + "; cp " + JSON.stringify(work + "/servers.json") + " " + JSON.stringify(serversPath)
        : "rm -f " + JSON.stringify(cachePath) + " " + JSON.stringify(serversPath))
      // A download that ended with the last panel leaves its part.
      + "; rm -f " + JSON.stringify(cachePath) + ".*.part " + JSON.stringify(serversPath) + ".*.part"
      + (catalog === "names" || catalog === "none" ? "; touch \"$FAKE_NORDVPN_DIR/no-catalog\"" : "") + "; true")
    if (catalog === "none") t.setVar("COUNTRIES_FAIL=1")
    return build(opts)
  }

  function stop() {
    if (widget) { widget.close(); unload(); root.wait(50) }
  }

  function build(opts) {
    stop()
    switched = 0
    fakeBar.tooltip = ""
    var settings = opts.settings !== undefined ? opts.settings : Common.DEFAULT_SETTINGS
    settingsNow = settings
    var problem = opts.ownService ? "" : fakeBar.startService(env("CASES_PANEL_URL", ""))
    if (problem !== "") { fail(problem); return false }
    for (var i = 0; i < (opts.monitors || 1); i++) if (!plug(i)) return false
    widget = widgets[0]
    // The first poll: installed or not, the state, the settings, the account.
    if (!opts.unanswered) until(function() {
      var v = widget.vpn
      return !v.installed || (v.problem !== "" && v.problem !== "starting") || (v.status.known && (v.vpnSettings.known || v.settingsUnread) && v.loggedIn !== null) || v.loggedIn === false
    }, 4000)
    if (opts.closed) return true
    widget.open()
    // The pointer away from the panel, so no row under it takes the cursor.
    qt.mouseMove(winContent, winContent.width - 2, winContent.height - 2)
    // Open: the content is built and the first focus has landed.
    until(function() { return widget.keyCatcher && widget.keyCatcher.visible }, 2000)
    root.wait(60)
    // A hover of a case comes from a pointer that moved there, not from one
    // that rested where the panel opened (KEY-175).
    widget.gate.unseen = false
    // The groups come with the open, and so do both caches once more, checked: rows that came
    // later would put a list back that the case has scrolled.
    if (widget.ready) until(function() {
      return widget.vpn.groups.length > 0 && !widget.vpn.catalogLoading && !widget.vpn.serversLoading
    }, 1500)
    return true
  }

  // Builds the panel of monitor `n`.
  function plug(n) {
    var component = Qt.createComponent(env("CASES_PANEL_URL", ""))
    var built = component.status === Component.Ready ? component.createObject(hosts.itemAt(n)) : null
    if (!built) { fail("could not build the panel " + component.errorString()); return false }
    var all = widgets.slice()
    all[n] = built
    widgets = all
    if (!widget) widget = built
    fakeBar.inject(built, settingsNow)
    return true
  }

  function unplug(n) {
    var gone = widgets[n]
    widgets = widgets.map(function(w) { return w === gone ? null : w })
    if (widget === gone) widget = widgets.filter(function(w) { return w !== null })[0] || null
    gone.destroy()
  }

  function unload() {
    fakeBar.stopService()
    widgets.forEach(function(w) { if (w) w.destroy() })
    widgets = []
    widget = null
  }

  Timer {
    interval: 300
    running: true
    onTriggered: root.runAll()
  }

  function runAll() {
    var language = env("CASES_LANGUAGE", "en")
    var only = env("CASES_ONLY", "").split(/[ ,]+/).filter(function(s) { return s !== "" })
    var all = [].concat(States.cases, Actions.cases, Keys.cases, Lists.cases, Specialty.cases, Settings.cases, Data.cases, Bar.cases, Update.cases, Signin.cases, Monitors.cases, Language.cases, Language.languageCases(language), Signin.languageCases(language))
    var list = all.filter(function(c) {
      // A bar case is done by hand (run.sh --bar lists them).
      if (!c.run) return false
      if ((c.language || "en") !== language) return false
      if (only.length === 0) return true
      return only.some(function(o) { return c.id === o || (o.slice(-1) === "-" && c.id.indexOf(o) === 0) })
    })
    // run.sh --part: CASES_PART "part/count", the parts counted from 1.
    var part = env("CASES_PART", "1/1").split("/").map(Number)
    list = list.filter(function(c, i) { return i % part[1] === part[0] - 1 })
    // run.sh runs shards of the list side by side: CASES_SHARD "index/count".
    var shard = env("CASES_SHARD", "0/1").split("/").map(Number)
    list = list.filter(function(c, i) { return i % shard[1] === shard[0] })
    // After a crash, run.sh starts again after the case that crashed.
    var after = list.map(function(c) { return c.id }).lastIndexOf(env("CASES_AFTER", ""))
    for (var i = after + 1; i < list.length; i++) {
      var c = list[i]
      console.log("CASE_START " + c.id + " " + c.title)
      failure = ""
      try {
        if (start(c.state || "connected", c)) c.run(t)
      } catch (e) {
        fail("threw " + e + (e.lineNumber ? " at line " + e.lineNumber : ""))
      }
      console.log("CASE " + c.id + (failure !== "" ? " fail: " + failure : " pass"))
    }
    unload()
    console.log("CASES_DONE")
    Qt.quit()
  }
}
