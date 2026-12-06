.pragma library
.import "common.js" as C

// The bar icon, its clicks and tooltip, and the IPC calls
// (`omarchy-shell imurashka.nordvpn <call> [argument]`; a call that answers
// prints its answer). The glyphs are in Labels.barGlyph.

function icon(t) { return t.find(function(i) { return i.active !== undefined && i.tooltipText !== undefined }) }

var cases = [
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
  } },

  // In the real bar, by hand (`bar`: the steps; tests/README.md)
  { id: "BAR-01", p: 1, bar: "State `connected`",
    expected: "Closed shield with a check (`F099D`), in the bar's foreground, not urgent" },
  { id: "BAR-02", p: 1, bar: "State `off`, Kill Switch off",
    expected: "Open shield (`F099C`), not urgent" },
  { id: "BAR-03", p: 1, bar: "State `connecting`",
    expected: "The connecting shield (`F11A2`)" },
  { id: "BAR-04", p: 1, bar: "State `paused`",
    expected: "The paused shield (`F199B`)" },
  { id: "BAR-05", p: 1, bar: "State `blocked` (Kill Switch on, no tunnel)",
    expected: "The blocking shield (`F0ECC`) in the urgent color" },
  { id: "BAR-06", p: 1, bar: "State `daemon-down`",
    expected: "The service-down glyph (`F0ADD`) in the urgent color" },
  { id: "BAR-07", p: 1, bar: "State `no-access`",
    expected: "The no-access glyph (`F0BC5`) in the urgent color" },
  { id: "BAR-11", p: 2, bar: "Hover the icon in each state",
    expected: "Tooltip: `NordVPN: Warsaw, Poland` while connected; otherwise the state's text (`Not protected`, `Connecting…`, `Paused · 4:32 left`, `Kill Switch is blocking the internet`, `Service not running`, `No access to the service`, `Not installed`, `Signed out`)" },
  { id: "BAR-15", p: 2, bar: "Hover the icon while connected through `Fastest server`",
    expected: "Tooltip `NordVPN: Fastest server › Warsaw, Poland`" },
  { id: "BAR-12", p: 3, bar: "Hover the icon while connected through Double VPN",
    expected: "Tooltip names the exit, `NordVPN: Amsterdam, Netherlands`" },
  { id: "BAR-13", p: 2, bar: "Connect or disconnect from a terminal with the panel closed",
    expected: "The icon follows within the widget's interval (10 s by default)" },
  { id: "BAR-14", p: 2, bar: "Set the widget's interval to 3 s in the bar settings, change the state from a terminal",
    expected: "The icon follows within 3 s" },
  { id: "BAR-20", p: 1, bar: "Left click with the panel closed",
    expected: "The panel opens under the icon" },
  { id: "BAR-21", p: 1, bar: "Left click with the panel open",
    expected: "The panel closes" },
  { id: "BAR-22", p: 1, bar: "State `off`; right click",
    expected: "Connects to the last place used (Poland with the default settings); the icon turns to connecting, then connected; the panel stays closed" },
  { id: "BAR-23", p: 1, bar: "State `connected`; right click",
    expected: "Disconnects; the icon turns to the open shield" },
  { id: "BAR-24", p: 2, bar: "State `connecting`; right click",
    expected: "The connect is cancelled; the icon turns to the open shield" },
  { id: "BAR-25", p: 2, bar: "State `paused`; right click",
    expected: "Connects to the last place used, which ends the pause" },
  { id: "BAR-26", p: 2, bar: "State `blocked`; right click",
    expected: "Connects to the last place used; Kill Switch stops blocking once the tunnel is up" },
  { id: "BAR-27", p: 3, bar: "No place used yet (`lastTarget` unset); state `off`; right click",
    expected: "Connects to the fastest server (`nordvpn connect` with no argument)" },
  { id: "BAR-28", p: 3, bar: "Middle click",
    expected: "The state, settings, groups and account are read again; nothing else changes" },
  { id: "BAR-29", p: 2, bar: "Move the widget to a left or right bar (`omarchy bar move imurashka.nordvpn --section ...` on a vertical bar); left click",
    expected: "The icon fits the bar; the panel opens beside it and fits on the screen" },
  { id: "IPC-01", p: 2, bar: "`toggle`, then `toggle`",
    expected: "Opens the panel, then closes it" },
  { id: "IPC-02", p: 3, bar: "`open`, `show`, `close`, `hide`",
    expected: "`open` and `show` open the panel; `close` and `hide` close it; each twice in a row changes nothing the second time" },
  { id: "IPC-03", p: 1, bar: "State `off`; `connect c:DE`",
    expected: "Prints `ok`; connects to Germany; Germany becomes the first recent place and the last place used" },
  { id: "IPC-04", p: 2, bar: "State `off`; `connect \"t:US:New York\"`",
    expected: "Prints `ok`; connects to New York, United States (`nordvpn connect United_States New_York`)" },
  { id: "IPC-05", p: 2, bar: "State `off`; `connect g:Double_VPN`",
    expected: "Prints `ok`; connects through Double VPN" },
  { id: "IPC-06", p: 2, bar: "State `off`; `connect r`",
    expected: "Prints `ok`; connects to the fastest server" },
  { id: "IPC-07", p: 2, bar: "`connect \"\"`",
    expected: "Prints `ok`; connects to the last place used" },
  { id: "IPC-10", p: 1, bar: "State `connected`; `disconnect`",
    expected: "Prints `ok`; disconnects" },
  { id: "IPC-11", p: 2, bar: "`toggleVpn` in states `off`, `connected`, `connecting`, `paused`",
    expected: "Prints `ok`; does what the right click does (BAR-22 to BAR-25)" },
  { id: "IPC-12", p: 2, bar: "Panel closed; `openView settings`",
    expected: "Prints `ok`; the panel opens on the Settings tab" },
  { id: "IPC-13", p: 2, bar: "Panel closed; `openView specialty`, then `openView locations`, then `openView favorites`",
    expected: "Each opens the panel on that tab" },
  { id: "IPC-14", p: 3, bar: "`openView foo`",
    expected: "Prints `unknown view`; the panel does not open" },
  { id: "IPC-15", p: 1, bar: "`status` in states `off`, `connecting`, `connected`, `paused`",
    expected: "Prints `disconnected`, `connecting`, `connected`, `paused`" },
  { id: "BAR-40", p: 2, bar: "The widget in the bar's settings",
    expected: "Name `NordVPN`; the description and the setting `Status check while the panel is closed (seconds)` are true of what the panel does" }
]
