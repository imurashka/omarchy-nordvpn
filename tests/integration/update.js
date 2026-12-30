.pragma library
.import "common.js" as C

// The plugin's own updates: the latest GitHub release against manifest.json.
// The cases hold for any version there: 99.0.0 is newer, 0.0.1 older. The
// fake curl answers the release asked for in `release`; without one GitHub
// answers 404.

var URL = "https://github.com/imurashka/omarchy-nordvpn/releases/tag/v99.0.0"

function named(t, name) { return t.find(function(i) { return i.objectName === name }) }
function shown(t, name) { var i = named(t, name); return !!i && i.visible && i.width > 0 }
function notifies(t) { return t.calls().filter(function(c) { return c.indexOf("notify ") === 0 }) }
function found(t) { return t.until(function() { return t.vpn.updateVersion !== "" }, 3000) }

var cases = [
  { id: "UPD-15", language: "ms", state: "blocked", release: "99.0.0", title: "Malay: the long line about Kill Switch ends before the Update button's link, and not under it", run: function(t) {
    t.check(t.until(function() { return shown(t, "releaseNotes") }, 3000), "no link")
    var line = t.find(function(i) { return i.objectName === "heroStatus" }), link = named(t, "releaseNotes")
    var gap = link.mapToItem(line, 0, 0).x - line.contentWidth
    t.check(gap >= 0, "the line runs " + Math.round(-gap) + " px under the link")
  } },
  { id: "UPD-01", state: "connected", release: "99.0.0", title: "A newer release: Update button, What's new link with the version, a dot on the shield", run: function(t) {
    t.check(found(t), "no update found")
    t.check(shown(t, "updateButton"), "no Update button")
    t.check(C.textItem(t, "Update", named(t, "updateButton")), "button text")
    t.check(shown(t, "releaseNotes") && named(t, "releaseNotes").text === "What's new in 99.0.0", "link " + (named(t, "releaseNotes") || {}).text)
    t.check(shown(t, "updateDot"), "no dot on the shield")
  } },
  { id: "UPD-02", state: "connected", title: "The same version: no button, no dot, no notification", run: function(t) {
    t.check(/^\d+\.\d+\.\d+$/.test(t.vpn.pluginVersion), "version " + t.vpn.pluginVersion)
    t.sh("echo " + t.vpn.pluginVersion + " >\"$FAKE_NORDVPN_DIR/release\"")
    t.clearCalls()
    t.vpn.checkRelease()
    t.check(C.called(t, "curl -sfL --max-redirs 0 --proto =https --max-time 10 --max-filesize 200000 -H Accept: application/vnd.github+json https://api.github.com/repos/imurashka/omarchy-nordvpn/releases/latest"), "no request " + t.calls().filter(function(c) { return c.indexOf("curl") === 0 }))
    t.wait(500)
    t.eq([t.vpn.updateVersion, shown(t, "updateButton"), shown(t, "updateDot"), notifies(t).length], ["", false, false, 0], "version, button, dot, notifications")
  } },
  { id: "UPD-03", state: "connected", release: "0.0.1", title: "An older release: no button", run: function(t) {
    t.wait(800)
    t.eq([t.vpn.updateVersion, shown(t, "updateButton")], ["", false], "version, button")
  } },
  { id: "UPD-04", state: "connected", title: "No release (404): no button; a failed check later keeps a found one", run: function(t) {
    t.wait(800)
    t.eq(shown(t, "updateButton"), false, "button without a release")
    t.sh("echo 99.0.0 >\"$FAKE_NORDVPN_DIR/release\"")
    t.vpn.checkRelease()
    t.check(found(t), "not found after the release")
    t.sh("rm -f \"$FAKE_NORDVPN_DIR/release\"")
    t.clearCalls()
    t.vpn.checkRelease()
    t.check(C.called(t, "curl"), "no second check")
    t.wait(500)
    t.eq([t.vpn.updateVersion, shown(t, "updateButton")], ["99.0.0", true], "after a failed check")
  } },
  { id: "UPD-05", state: "connected", release: "99.0.0", title: "One notification per version, with an Update action that does what the button does", run: function(t) {
    t.check(t.until(function() { return notifies(t).length === 1 }, 3000), "no notification")
    var n = notifies(t)[0]
    t.check(n.indexOf("notify --app-name NordVPN NordVPN plugin 99.0.0 is out You have " + t.vpn.pluginVersion + ".") === 0, n)
    var action = " --action Update omarchy-launch-floating-terminal-with-presentation " + t.vpn.updateCommand
    t.eq(n.slice(-action.length), action, "action")
    t.vpn.checkRelease()
    t.start("connected", { release: "99.0.0", keepNotified: true })
    t.wait(1000)
    t.check(found(t), "not found after the restart")
    t.wait(500)
    t.eq(notifies(t).length, 0, "notifications after a second check and a restart")
  } },
  { id: "UPD-14", state: "connected", closed: true, title: "A link in the place of the file with the version told: the file takes its place, nothing is written through it, and the notification comes once", run: function(t) {
    var dir = "\"$CASES_WORK/cache/imurashka.nordvpn\""
    t.sh("cd " + dir + " && echo mine >../mine && ln -sf ../mine notified-version; echo 99.0.0 >\"$FAKE_NORDVPN_DIR/release\"")
    t.vpn.checkRelease()
    t.check(t.until(function() { return notifies(t).length === 1 }, 3000), "no notification")
    t.eq(t.sh("cd " + dir + " && cat ../mine && find . -name 'notified*' -printf '%P %y\\n' && cat notified-version").trim().split("\n"), ["mine", "notified-version f", "99.0.0"], "the file behind the link, the cache, the version")
  } },
  { id: "UPD-06", state: "connected", release: "99.0.0", title: "Update opens the update in a terminal, What's new opens the release page; both close the panel", run: function(t) {
    t.check(found(t), "no update found")
    t.clearCalls()
    t.click(named(t, "updateButton"))
    t.check(C.called(t, "terminal " + t.vpn.updateCommand), "update " + t.calls())
    C.closedFor(t, "the terminal")
    // At the end of the cursor's box, which is wider than the text, and under the line.
    var link = named(t, "releaseNotes")
    t.clickAt(link, -3, link.height + 1)
    t.check(C.called(t, "open " + URL), "page " + t.calls())
    C.closedFor(t, "the browser")
  } },
  { id: "UPD-07", state: "connected", release: "99.0.0", closed: true, title: "The bar's tooltip names the new version", run: function(t) {
    t.check(found(t), "no update found")
    t.hover(t.find(function(i) { return i.active !== undefined && i.tooltipText !== undefined }))
    t.check(t.until(function() { return t.tooltip !== "" }, 1000), "no tooltip")
    t.eq(t.tooltip, "NordVPN: Warsaw, Poland\npl282.nordvpn.com\nPost-quantum encryption\nNordVPN plugin 99.0.0 is out", "tooltip")
  } },
  { id: "UPD-08", state: "connected", release: "99.0.0", language: "ru", title: "Russian: Обновить and Что нового в 99.0.0", run: function(t) {
    t.check(found(t), "no update found")
    t.check(C.textItem(t, "Обновить", named(t, "updateButton")), "button text")
    t.eq(named(t, "releaseNotes").text, "Что нового в 99.0.0", "link")
  } }
]

cases.push(
  { id: "UPD-16", state: "off", release: "99.0.0", language: "de", title: "German: the place is whole beside Update, and beside Restart shell, whose note takes the room of the way in; the button moves nothing, and the pointer on the link does not name the place", run: function(t) {
    var line = named(t, "heroStatus"), title = t.find(function(i) { return i.text === "NordVPN" }), row = t.find(function(i) { return i.tip !== undefined })
    function whole(when) {
      t.wait(50)
      t.check(line.text.indexOf("Warsaw") === 0 && !line.truncated, when + ": " + line.text + ", " + line.implicitWidth + " px in " + line.width)
      t.check(C.inside(named(t, "updateButton")), when + ": the button leaves the page")
    }
    t.key(Qt.Key_Return); t.check(C.state(t, "connected"), "state " + t.vpn.connectionState)
    t.check(found(t), "no update found")
    whole("Update")
    t.check(row.way.via, "no way in beside a short link")
    t.hover(named(t, "releaseNotes")); t.eq(row.tip, "", "the pointer on the link")
    t.hover(row); t.check(row.tip !== "", "the pointer on the place says nothing")
    C.installFiles(t, "99.0.0")
    t.check(t.until(function() { return shown(t, "restartNote") }, 2000), "no word of the restart")
    whole("Restart shell")
    t.eq(row.way.via, undefined, "the way in beside the note")
    var y = title.mapToItem(t.panel.keyCatcher, 0, 0).y
    t.start("connected", { release: "0.0.1" })
    t.eq(t.find(function(i) { return i.text === "NordVPN" }).mapToItem(t.panel.keyCatcher, 0, 0).y, y, "the title with the cup and with the button")
  } },
  { id: "UPD-09", state: "connected", title: "No update: the cup and Support; both open the page and close the panel; the cup stands still with the shell's animations off; an update takes their place", run: function(t) {
    t.wait(800)
    t.check(shown(t, "coffeeCup") && shown(t, "supportText") && named(t, "supportText").text === "Support", "no cup or Support")
    t.clearCalls()
    t.click(named(t, "supportText"))
    t.check(C.called(t, "open https://buymeacoffee.com/imurashka"), "Support " + t.calls())
    C.closedFor(t, "the browser")
    t.clearCalls()
    t.click(named(t, "coffeeCup"))
    t.check(C.called(t, "open https://buymeacoffee.com/imurashka"), "cup " + t.calls())
    C.closedFor(t, "the browser")
    function moves() { var now = named(t, "coffeeCup").now; t.wait(500); return named(t, "coffeeCup").now !== now }
    var animated = moves()
    t.style.reduceMotion = true
    var still = !moves()
    t.style.reduceMotion = false
    t.eq([animated, still], [true, true], "the cup moves, and stands still with the animations off")
    t.sh("echo 99.0.0 >\"$FAKE_NORDVPN_DIR/release\"")
    t.vpn.checkRelease()
    t.check(found(t), "no update found")
    t.eq([shown(t, "support"), shown(t, "updateButton")], [false, true], "support, update")
  } },
  { id: "UPD-10", state: "connected", release: "99.0.0", title: "After an update the old code runs until the shell restarts: Restart shell, the dot and the tooltip say so", run: function(t) {
    C.installFiles(t, "99.0.0")
    t.check(t.until(function() { return shown(t, "restartNote") }, 2000), "no word of the restart")
    t.check(C.textItem(t, "Restart shell", named(t, "updateButton")), "button text")
    t.eq([named(t, "restartNote").text, shown(t, "releaseNotes"), shown(t, "support"), shown(t, "updateDot")], ["99.0.0 is installed", false, false, true], "note, What's new, Support, dot")
    t.hover(t.find(function(i) { return i.active !== undefined && i.tooltipText !== undefined }))
    t.check(t.until(function() { return t.tooltip !== "" }, 1000), "no tooltip")
    t.eq(t.tooltip, "NordVPN: Warsaw, Poland\npl282.nordvpn.com\nPost-quantum encryption\nNordVPN plugin 99.0.0 is installed. Restart the shell to run it", "tooltip")
    t.clearCalls()
    t.click(named(t, "updateButton"))
    t.check(C.called(t, "restart-shell"), "restart " + t.calls())
    t.eq(t.calls().filter(function(c) { return c.indexOf("terminal") === 0 }).length, 0, "updates started")
  } },
  { id: "UPD-11", state: "connected", title: "A release newer than the installed files goes first; files that cannot be read say nothing", run: function(t) {
    C.installFiles(t, "98.0.0")
    t.check(t.until(function() { return shown(t, "restartNote") }, 2000), "no word of the restart")
    t.sh("echo 99.0.0 >\"$FAKE_NORDVPN_DIR/release\"")
    t.vpn.checkRelease()
    t.check(found(t), "no update found")
    t.check(C.textItem(t, "Update", named(t, "updateButton")), "button text")
    t.eq([shown(t, "restartNote"), named(t, "releaseNotes").text], [false, "What's new in 99.0.0"], "note, What's new")
    t.start("connected")
    t.vpn.manifestPath = t.work + "/no-such-file"
    t.wait(300)
    t.eq([shown(t, "updateButton"), shown(t, "updateDot")], [false, false], "button, dot")
  } },
  { id: "UPD-12", state: "connected", title: "What the terminal runs: new files restart the shell; a no, no news or a failed update do not, also while an older version runs than the installed one", run: function(t) {
    // An update of the files from version `before` to `after` that ends with `code`.
    function restarts(before, after, code) {
      t.clearCalls()
      var home = t.work + "/home", plugin = home + "/.config/omarchy/plugins/imurashka.nordvpn", command = t.work + "/bin/omarchy-plugin-update"
      function manifest(version) { return "echo '{\"version\":\"" + version + "\"}' >'" + plugin + "/manifest.json'" }
      t.sh("mkdir -p '" + plugin + "'; " + manifest(before) + "; cat >'" + command + "' <<'END'\n#!/bin/bash\necho \"plugin-update $* GIT_PAGER=$GIT_PAGER\" >>\"$FAKE_NORDVPN_DIR/calls\"\n" + manifest(after) + "\nexit " + code + "\nEND\nchmod +x '" + command + "'")
      var end = t.sh("HOME='" + home + "' bash -c '" + t.vpn.updateCommand + "'; echo $?").trim()
      // With a pager a long list of changes hides the question behind it.
      t.check(t.calls().indexOf("plugin-update imurashka.nordvpn GIT_PAGER=cat") !== -1, "no update, or one with a pager: " + t.calls())
      return [t.calls().some(function(c) { return c.indexOf("restart-shell") === 0 }), end]
    }
    var runs = t.vpn.pluginVersion
    t.eq(restarts(runs, "99.0.0", 0), [true, "0"], "a new version")
    t.eq(restarts(runs, runs, 0), [false, "0"], "a no")
    t.eq(restarts(runs, runs, 1), [false, "1"], "a failed update")
    t.eq(restarts("98.0.0", "98.0.0", 0), [false, "0"], "a no while an installed version waits for the restart")
    t.eq(restarts("98.0.0", "99.0.0", 0), [true, "0"], "a new version after one that waits for the restart")
  } },

  // In the real bar, by hand (`bar`: the steps; tests/README.md)
  { id: "UPD-13", p: 1, bar: "Make a bare copy of the repository, with `main` at `v1.1.1` as its HEAD. Put a clone of it in place of `~/.config/omarchy/plugins/imurashka.nordvpn` and run `omarchy restart shell`. Move `main` to the commit to try, with its version raised, and run `omarchy plugin update imurashka.nordvpn` in a terminal. Raise the version again, with a change that shows, and update in the same way; then press Restart shell. Put the plugin back, and restart the shell",
    expected: "After the first update the new version runs with no restart. After the second one the old code runs, and the panel shows Restart shell, the installed version under it, and the dot; the button brings the new code. `journalctl --user | grep omarchy-shell` has no `File name case mismatch`",
    why: "Only Omarchy's own shell keeps the files it has loaded, and only a real clone gets an update" }
)
