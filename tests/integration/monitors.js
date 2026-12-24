.pragma library
.import "common.js" as C

// More than one monitor: Omarchy builds the panel once for each, and runs one
// service for all of them. The first monitor is 0; the panel of the second one
// starts closed.

var QUICK_POLL = { favorites: [], recent: [], refreshIntervalSec: 3 }

function icon(t) { return t.find(function(i) { return i.active !== undefined && i.tooltipText !== undefined }).text }

// Opens the panel of monitor `n` and goes on there; the bar keeps only one open.
function openOn(t, n) {
  t.monitor(1 - n)
  var other = t.panel
  t.monitor(n)
  t.panel.open()
  if (other) other.close()
  t.until(function() { return t.panel.keyCatcher && t.panel.keyCatcher.visible }, 2000)
  t.wait(100)
}

// How many times NordVPN is asked for its status in `ms`.
function polls(t, ms) {
  t.clearCalls()
  t.wait(ms)
  return t.calls().filter(function(c) { return c === "nordvpn status" }).length
}

var cases = [
  { id: "MON-01", state: "connected", monitors: 2, closed: true, settings: QUICK_POLL, title: "Two monitors: NordVPN is asked once for both, and both show the same", run: function(t) {
    var n = polls(t, 6500)
    t.check(n >= 1 && n <= 3, n + " polls in 6.5 s with one every 3 s")
    var first = t.vpn
    var seen = [icon(t)]
    t.monitor(1)
    t.check(t.vpn === first && first === t.service, "two services")
    seen.push(icon(t))
    t.eq(seen, ["\u{F099D}", "\u{F099D}"], "icons")
  } },
  { id: "MON-02", state: "connected", monitors: 2, closed: true, release: "99.0.0", title: "A new version of the plugin: one notification, a dot on every monitor", run: function(t) {
    t.check(t.until(function() { return t.vpn.updateVersion !== "" }, 3000), "no update found")
    t.wait(1000)
    t.eq(t.calls().filter(function(c) { return c.indexOf("notify ") === 0 }).length, 1, "notifications")
    ;[0, 1].forEach(function(n) {
      t.monitor(n)
      t.check(t.find(function(i) { return i.objectName === "updateDot" }).visible, "no dot on monitor " + n)
    })
  } },
  { id: "MON-03", state: "off", monitors: 2, vars: ["CONNECT_SECONDS=6"], title: "A connect started on one monitor is cancelled at once on the other", run: function(t) {
    t.click(t.button("Quick connect"))
    t.check(C.connectStarted(t), "no connecting")
    openOn(t, 1)
    t.click(t.button("Cancel"))
    t.check(C.state(t, "disconnected", 2000), "still " + t.vpn.connectionState)
    t.check(C.notCalled(t, "nordvpn disconnect"), "it waited for the connect to end")
  } },
  { id: "MON-04", state: "connected", monitors: 2, title: "Kill Switch turned on and the VPN turned off on one monitor: the shield of the other says that the internet is blocked", run: function(t) {
    t.panel.activateSetting("killswitch")
    t.check(t.until(function() { return t.vpn.vpnSettings.killSwitch }, 3000), "Kill Switch not on")
    t.click(t.button("Disconnect"))
    t.check(C.state(t, "disconnected"), "not off")
    t.monitor(1)
    t.eq(icon(t), "\u{F0ECC}", "icon")
    openOn(t, 1)
    C.setView(t, "settings")
    t.check(t.vpn.vpnSettings.killSwitch, "the other panel shows Kill Switch off")
  } },
  { id: "MON-05", state: "off", monitors: 2, title: "Connected through Fastest server on one monitor: the other says so too, and its Reconnect does the same", run: function(t) {
    t.click(t.button("Quick connect"))
    t.check(C.state(t, "connected"), "not connected")
    var first = C.hero(t)
    openOn(t, 1)
    t.eq(C.hero(t), first, "head")
    t.check(first.indexOf("Fastest server ›") !== -1, "head " + first)
    t.clearCalls()
    t.click(t.button("Reconnect"))
    t.check(C.called(t, "nordvpn connect"), "no reconnect")
    t.eq(t.calls().filter(function(c) { return c.indexOf("nordvpn connect") === 0 }), ["nordvpn connect"], "connect calls")
  } },
  { id: "MON-06", state: "connected", monitors: 2, title: "Any open panel polls every second; an unplugged monitor whose panel was open does not", run: function(t) {
    openOn(t, 1)
    t.check(polls(t, 3500) >= 2, "slow with the second panel open")
    t.unplug(1)
    t.wait(200)
    var n = polls(t, 3500)
    t.check(n <= 1, n + " polls in 3.5 s with no panel open")
    t.panel.open()
    t.check(polls(t, 3500) >= 2, "slow with the first panel open")
  } },
  { id: "MON-07", state: "off", monitors: 2, vars: ["CONNECT_SECONDS=2"], title: "The monitor is unplugged while the connect it started runs: the other follows it, and the place is saved", run: function(t) {
    C.ipc(t, "connect").connect("c:DE")
    t.check(C.connectStarted(t), "no connecting")
    t.unplug(0)
    t.check(t.vpn.connecting && t.vpn.pendingKey === "c:DE", "the other does not know the connect")
    t.check(C.state(t, "connected"), "not connected")
    t.eq([t.vpn.status.country, t.vpn.wayInKey], ["Germany", "c:DE"], "place, way in")
    t.eq([t.settings.lastTarget, t.settings.recent[0]], ["c:DE", "c:DE"], "saved")
  } },
  { id: "MON-08", state: "off", monitors: 2, vars: ["CONNECT_LIMIT=0"], title: "A failed connect: its reason is on every monitor, until no panel is open", run: function(t) {
    t.click(t.button("Quick connect"))
    C.error(t, C.TOO_MANY)
    openOn(t, 1)
    C.error(t, C.TOO_MANY)
    t.panel.close()
    t.wait(100)
    t.eq(t.vpn.lastError, "", "error after the close")
  } },
  { id: "MON-09", state: "signed-out", monitors: 2, title: "The browser login on the second monitor closes the panel there", run: function(t) {
    openOn(t, 1)
    t.vpn.signInBrowser()
    t.check(t.until(function() { return t.calls().some(function(c) { return c.indexOf("open https://") === 0 }) }, 3000), "no page")
    t.check(t.until(function() { return !t.panel.opened }, 1000), "the panel is over the page")
  } },
  { id: "MON-10", state: "off", monitors: 2, ownService: true, title: "A bar from a third party gives no service: each panel works with its own", run: function(t) {
    t.check(t.service === null && t.vpn.connectionState === "disconnected", "state " + t.vpn.connectionState)
    C.ipc(t, "connect").connect("c:DE")
    t.check(C.state(t, "connected"), "not connected")
    t.check(t.until(function() { return t.settings.lastTarget === "c:DE" }), "not saved")
    var first = t.vpn
    openOn(t, 1)
    t.check(t.vpn !== first, "one service")
    t.check(t.until(function() { return t.vpn.status.country === "Germany" }, 3000), "the second panel shows " + t.vpn.status.country)
  } },
  { id: "MON-11", state: "off", monitors: 2, vars: ["CONNECT_SECONDS=4"], title: "The plugin is reloaded while a connect runs: the new service follows the connect, and asks NordVPN alone", run: function(t) {
    t.click(t.button("Quick connect"))
    t.check(C.connectStarted(t), "no connecting")
    t.unload()
    t.wait(100)
    t.rebuild({ monitors: 2, closed: true, settings: QUICK_POLL })
    t.eq(t.vpn.connectionState, "connecting", "state after the reload")
    t.check(C.state(t, "connected", 8000), "still " + t.vpn.connectionState)
    t.wait(1000)
    var n = polls(t, 6500)
    t.check(n >= 1 && n <= 3, n + " polls in 6.5 s with one every 3 s")
  } },
  { id: "MON-12", state: "connected", monitors: 2, closed: true, settings: QUICK_POLL, title: "No monitor left: nothing runs; the next one shows the state it finds", run: function(t) {
    var service = t.service
    t.unplug(1)
    t.unplug(0)
    t.wait(500)
    t.clearCalls()
    t.wait(4000)
    t.eq(t.calls(), [], "calls with no monitor")
    t.setVar("STATUS=disconnected")
    t.plug(0)
    t.check(t.until(function() { return icon(t) === "\u{F099C}" }, 1500), "icon " + icon(t))
    t.check(t.vpn === service, "another service")
  } },
  { id: "MON-13", state: "connected", monitors: 2, title: "The plugin is turned off: the panels go, and the service right after them, with no QML warning (run.sh sees it)", run: function(t) {
    t.unplug(1)
    t.unplug(0)
    t.unload()
    t.clearCalls()
    t.wait(1500)
    t.eq(t.calls(), [], "calls after it")
  } },

  { id: "MON-17", state: "connected", monitors: 2, vars: ["AUTOCONNECT=enabled", "AUTOCONNECT_PLACE=de"], title: "The place given to auto-connect on one monitor is not named on the other, unless NordVPN takes it while the panel there is the open one; the list is open on one monitor only", run: function(t) {
    C.openPlaces(t); C.clickRow(t, "Sweden")
    t.check(t.until(function() { return C.placeSaid(t)[0] === "Sweden" }, 3000), "says " + C.placeSaid(t))
    openOn(t, 1)
    t.eq(t.panel.picking, false, "the list on the second monitor")
    C.openPlaces(t)
    t.eq(C.placeSaid(t), C.NO_PLACE, "the second monitor")
    t.setVar("SET_SECONDS=1"); C.clickRow(t, "France")
    openOn(t, 0)
    t.check(t.vpn.busy, "saved before the first monitor's panel was open")
    C.setView(t, "settings")
    t.check(t.until(function() { return C.placeRow(t).description === "Set to France" }, 3000), "the first monitor says " + C.placeRow(t).description)
  } },
  { id: "MON-18", state: "connected", monitors: 2, vars: ["AUTOCONNECT=enabled", "AUTOCONNECT_PLACE=de"], title: "The monitor whose panel has just set the place of auto-connect is unplugged: no other panel names that place, which can be another one by then", run: function(t) {
    C.openPlaces(t); C.clickRow(t, "Sweden")
    t.check(t.until(function() { return C.placeSaid(t)[0] === "Sweden" }, 3000), "says " + C.placeSaid(t))
    t.unplug(0)
    t.wait(100)
    t.fake("set autoconnect on pl")
    t.panel.open(); t.wait(150)
    C.openPlaces(t)
    t.eq(C.placeSaid(t), C.NO_PLACE, "the other monitor")
  } },

  // In the real bar, by hand (`bar`: the steps; tests/README.md)
  { id: "MON-14", p: 1, bar: "Make a second monitor (`hyprctl output create headless`), run `omarchy restart shell` and open the panel on it. One after another, wait 20 s after each: remove the monitor with its panel open, add it again, `omarchy-shell shell reloadPlugins`, `omarchy plugin disable imurashka.nordvpn`, `omarchy plugin enable imurashka.nordvpn` (it puts the widget back without its settings: copy `~/.config/omarchy/shell.json` first, and back after it). Then start a connect with a right click on the second monitor's shield and remove that monitor at once",
    expected: "The shell runs `nordvpn status` once in 10 s with every panel closed, however many monitors there are, every second while one is open, and never while the plugin is off; the first monitor shows the connect and its end; `journalctl --user | grep omarchy-shell` has no QML warning of the plugin",
    why: "Omarchy's own shell starts and ends the service, and builds and removes a panel with each real monitor" },
  { id: "MON-15", p: 2, bar: "Two monitors as in MON-14, the VPN off, and NordVPN's servers out of reach: `sudo nft 'add table inet t; add chain inet t out { type filter hook output priority -400; }; add rule inet t out udp dport 51820 drop; add rule inet t out tcp dport 993 drop'` (after it `sudo nft delete table inet t`). Press `Quick connect` on the first monitor, open the panel on the second one with a click on its shield and press `Cancel` there. Then log out, open the panel on the second monitor and click `Log in to NordVPN`",
    expected: "The second panel shows the connect with `Cancel`; after the press both shields say `Not secured` within 2 s and nothing connects in the next minute. The click on the card opens Nord's page and closes the panel on the second monitor",
    why: "the real client's cancel, the real layer-shell windows on two monitors and the clicks on them; the sandbox has one window" },
  { id: "MON-16", p: 3, bar: "Two monitors as in MON-14 and a bar that is not Omarchy's: `omarchy plugin clone omarchy.bar`, then `omarchy restart shell`. Connect in the panel of one monitor, look at the other. After it `omarchy bar reset`, remove the clone, put `~/.config/omarchy/shell.json` back and restart the shell",
    expected: "Each panel works with a service of its own: the shell runs `nordvpn status` twice in 10 s with both panels closed, and the other monitor shows the connect after its next poll; no QML warning of the plugin",
    why: "Omarchy gives the plugin's service only to its own bar; a real clone has none" }
]
