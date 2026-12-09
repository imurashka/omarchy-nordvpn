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
    t.check(C.called(t, "curl -sfL --proto =https --max-time 10 --max-filesize 200000 -H Accept: application/vnd.github+json https://api.github.com/repos/imurashka/omarchy-nordvpn/releases/latest"), "no request " + t.calls().filter(function(c) { return c.indexOf("curl") === 0 }))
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
  { id: "UPD-05", state: "connected", release: "99.0.0", title: "One notification per version, with an Update action that runs the update in a terminal", run: function(t) {
    t.check(t.until(function() { return notifies(t).length === 1 }, 3000), "no notification")
    var n = notifies(t)[0]
    t.check(n.indexOf("notify --app-name NordVPN NordVPN plugin 99.0.0 is out You have " + t.vpn.pluginVersion + ".") === 0, n)
    t.check(/ --action Update omarchy-launch-floating-terminal-with-presentation omarchy-plugin-update imurashka\.nordvpn$/.test(n), n)
    t.vpn.checkRelease()
    t.start("connected", { release: "99.0.0", keepNotified: true })
    t.wait(1000)
    t.check(found(t), "not found after the restart")
    t.wait(500)
    t.eq(notifies(t).length, 0, "notifications after a second check and a restart")
  } },
  { id: "UPD-06", state: "connected", release: "99.0.0", title: "Update opens the update in a terminal; What's new opens the release page", run: function(t) {
    t.check(found(t), "no update found")
    t.clearCalls()
    t.click(named(t, "updateButton"))
    t.check(C.called(t, "terminal omarchy-plugin-update imurashka.nordvpn"), "update " + t.calls())
    t.click(named(t, "releaseNotes"))
    t.check(C.called(t, "open " + URL), "page " + t.calls())
  } },
  { id: "UPD-07", state: "connected", release: "99.0.0", closed: true, title: "The bar's tooltip names the new version", run: function(t) {
    t.check(found(t), "no update found")
    t.hover(t.find(function(i) { return i.active !== undefined && i.tooltipText !== undefined }))
    t.check(t.until(function() { return t.tooltip !== "" }, 1000), "no tooltip")
    t.eq(t.tooltip, "NordVPN: Warsaw, Poland\nNordVPN plugin 99.0.0 is out", "tooltip")
  } },
  { id: "UPD-08", state: "connected", release: "99.0.0", language: "ru", title: "Russian: Обновить and Что нового в 99.0.0", run: function(t) {
    t.check(found(t), "no update found")
    t.check(C.textItem(t, "Обновить", named(t, "updateButton")), "button text")
    t.eq(named(t, "releaseNotes").text, "Что нового в 99.0.0", "link")
  } }
]

cases.push(
  { id: "UPD-09", state: "connected", title: "No update: the cup and Support; both open the page; an update takes their place", run: function(t) {
    t.wait(800)
    t.check(shown(t, "coffeeCup") && shown(t, "supportText") && named(t, "supportText").text === "Support", "no cup or Support")
    t.clearCalls()
    t.click(named(t, "supportText"))
    t.check(C.called(t, "open https://buymeacoffee.com/imurashka"), "Support " + t.calls())
    t.clearCalls()
    t.click(named(t, "coffeeCup"))
    t.check(C.called(t, "open https://buymeacoffee.com/imurashka"), "cup " + t.calls())
    t.sh("echo 99.0.0 >\"$FAKE_NORDVPN_DIR/release\"")
    t.vpn.checkRelease()
    t.check(found(t), "no update found")
    t.eq([shown(t, "support"), shown(t, "updateButton")], [false, true], "support, update")
  } }
)
