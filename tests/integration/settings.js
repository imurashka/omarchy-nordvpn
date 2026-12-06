.pragma library
.import "common.js" as C

// The Settings tab: seven switches, the protocol and the account, in that
// order. A switch runs `nordvpn set <name> on|off` and shows what
// `nordvpn settings` reads back, not what was clicked.

function open(t) { C.setView(t, "settings") }
function toggle(t, label) { return t.find(function(i) { return i.label === label && i.checked !== undefined && i.visible }) }
function show(t, index) { t.panel.scrollCardIntoView(t.panel.settingsFlick, index); t.wait(150) }
function click(t, label) { show(t, LABELS.indexOf(label)); t.click(toggle(t, label)) }
function autoLine(t) { var a = toggle(t, "Auto-connect"); return a ? a.description : "" }
var LABELS = ["Kill Switch", "Auto-connect", "LAN discovery", "Threat Protection", "Post-quantum encryption", "Notifications", "Tray icon"]

var cases = [
  { id: "SET-01", state: "off", title: "The switches in order, then Protocol and Account, each as the client has it", run: function(t) {
    open(t)
    var order = t.findAll(function(i) { return i.visible && ((i.label !== undefined && i.checked !== undefined) || (i.title !== undefined && i.glyph !== undefined && (i.title === "Protocol" || i.title === "Account"))) })
      .sort(function(a, b) { return a.mapToItem(null, 0, 0).y - b.mapToItem(null, 0, 0).y }).map(function(i) { return i.label || i.title })
    t.eq(order, LABELS.concat(["Protocol", "Account"]), "order")
    t.eq(LABELS.map(function(l) { return toggle(t, l).checked }), [false, false, true, false, false, false, false], "values")
  } },
  { id: "SET-02", state: "off", title: "Each switch's line", run: function(t) {
    open(t)
    var want = { "Kill Switch": "Block the internet whenever the VPN is down", "LAN discovery": "Reach printers, TVs and computers at home while connected",
      "Threat Protection": "Block scam and phishing sites and most ads", "Post-quantum encryption": "NordLynx only; off for dedicated IP and Meshnet",
      "Notifications": "NordVPN's own messages on connect and disconnect", "Tray icon": "NordVPN's icon in the tray, beside this one" }
    var bad = Object.keys(want).filter(function(l) { return toggle(t, l).description !== want[l] })
    t.eq(bad, [], "lines")
  } },
  { id: "SET-03", state: "off", title: "Kill Switch on", run: function(t) {
    open(t); t.clearCalls(); click(t, "Kill Switch")
    t.check(C.called(t, "nordvpn set killswitch on"), "calls " + t.calls())
    t.check(t.until(function() { return toggle(t, "Kill Switch").checked }, 3000), "switch did not follow")
    t.check(t.shows("Kill Switch has been successfully set to 'enabled'."), "no line")
  } },
  { id: "SET-06", state: "off", title: "LAN, Threat Protection, Notifications, Tray; a stale LAN switch shows no failure", run: function(t) {
    open(t); t.clearCalls()
    var want = ["nordvpn set lan-discovery off", "nordvpn set protection on", "nordvpn set notify on", "nordvpn set tray on"]
    ;["LAN discovery", "Threat Protection", "Notifications", "Tray icon"].forEach(function(l, n) {
      click(t, l); C.called(t, want[n]); t.until(function() { return t.vpn.action === "" }, 3000); t.wait(400)
    })
    t.eq(want.filter(function(w) { return t.calls().indexOf(w) === -1 }), [], "missing calls")
    t.eq(["LAN discovery", "Threat Protection", "Notifications", "Tray icon"].map(function(l) { return toggle(t, l).checked }), [false, true, true, true], "switches")
    // The client turned LAN discovery back on, the panel has not read it yet.
    t.setVar("LAN=enabled")
    t.rebuild({ settings: t.settings }); open(t)
    t.setVar("LAN=disabled")
    click(t, "LAN discovery"); t.until(function() { return t.vpn.action === "" }, 3000); t.wait(300)
    t.eq(t.vpn.lastError, "", "a failure shows")
  } },
  { id: "SET-09", state: "off", title: "Post-quantum on", run: function(t) {
    open(t); t.clearCalls(); click(t, "Post-quantum encryption")
    t.check(C.called(t, "nordvpn set post-quantum on"), "calls " + t.calls())
    t.check(t.until(function() { return toggle(t, "Post-quantum encryption").checked }, 3000), "switch")
  } },
  { id: "SET-10", state: "off", vars: ["PROTOCOL=openvpn_udp"], title: "Post-quantum on OpenVPN UDP: off, and the client's error", run: function(t) {
    open(t)
    t.eq(toggle(t, "Post-quantum encryption").checked, false, "switch")
    click(t, "Post-quantum encryption")
    t.until(function() { return t.vpn.lastError !== "" }, 3000)
    t.check(t.shows("Post-quantum encryption is not compatible with OpenVPN UDP. Switch to NordLynx to use this encryption."), "error " + t.vpn.lastError)
  } },
  { id: "SET-11", state: "off", vars: ["SET_FAIL=Something went wrong."], title: "A failed set: urgent line, switch as the client has it", run: function(t) {
    open(t); click(t, "Kill Switch")
    t.until(function() { return t.vpn.lastError !== "" }, 3000)
    var line = t.find(function(i) { return i.text === "Something went wrong." && i.visible })
    t.check(line && C.sameColor(line.color, t.panel.urgent), "no urgent line")
    t.wait(800)
    t.eq(toggle(t, "Kill Switch").checked, false, "switch")
  } },
  { id: "SET-12", state: "off", vars: ["KILLSWITCH=enabled"], title: "The daemon stops: switches keep their values; daemon-down", run: function(t) {
    t.setVar("PROBLEM=daemon"); t.vpn.refreshDetails()
    t.until(function() { return t.vpn.problem === "daemon" }, 3000)
    t.eq([t.vpn.vpnSettings.killSwitch, t.panel.heroLine.text], [true, "Service not running"], "switch, head")
  } },
  { id: "SET-13", state: "off", vars: ["SET_SECONDS=1"], title: "Two switches fast: one command", run: function(t) {
    open(t); t.clearCalls(); click(t, "Kill Switch"); click(t, "Notifications"); t.wait(800)
    t.eq(t.calls().filter(function(c) { return c.indexOf("nordvpn set ") === 0 }), ["nordvpn set killswitch on"], "sets")
  } },
  { id: "SET-14", blocked: "a known limit of the first second after the shell starts, not a behaviour to keep" },

  // Auto-connect
  { id: "SET-20", state: "off", settings: { favorites: [], recent: ["c:PL"], lastTarget: "c:PL" }, title: "Off: the line names the last place", run: function(t) {
    open(t); t.eq(autoLine(t), "Off · turning it on picks Poland", "line")
  } },
  { id: "SET-21", state: "off", settings: { favorites: [], recent: ["c:PL"], lastTarget: "c:PL" }, title: "On to Poland: the line says Poland", run: function(t) {
    open(t); t.clearCalls(); click(t, "Auto-connect")
    t.check(C.called(t, "nordvpn set autoconnect on pl"), "calls " + t.calls())
    t.until(function() { return t.vpn.vpnSettings.autoConnect }, 3000)
    t.eq(autoLine(t), "At startup, to Poland", "line")
  } },
  { id: "SET-22", state: "off", settings: { favorites: [], recent: [], lastTarget: "t:US:New York" }, title: "On to New York", run: function(t) {
    open(t); t.clearCalls(); click(t, "Auto-connect")
    t.check(C.called(t, "nordvpn set autoconnect on United_States New_York"), "calls " + t.calls())
    t.until(function() { return t.vpn.vpnSettings.autoConnect }, 3000)
    t.eq(autoLine(t), "At startup, to New York, United States", "line")
  } },
  { id: "SET-23", state: "off", settings: { favorites: [], recent: [], lastTarget: "g:Double_VPN" }, title: "On to Double VPN", run: function(t) {
    open(t); t.clearCalls(); click(t, "Auto-connect")
    t.check(C.called(t, "nordvpn set autoconnect on Double_VPN"), "calls " + t.calls())
    t.until(function() { return t.vpn.vpnSettings.autoConnect }, 3000)
    t.eq(autoLine(t), "At startup, to Double VPN", "line")
  } },
  { id: "SET-24", state: "off", settings: { favorites: [], recent: [], lastTarget: "r" }, title: "On to the fastest server", run: function(t) {
    open(t); t.clearCalls(); click(t, "Auto-connect")
    t.check(C.called(t, "nordvpn set autoconnect on") && t.calls().indexOf("nordvpn set autoconnect on") !== -1, "calls " + t.calls())
    t.until(function() { return t.vpn.vpnSettings.autoConnect }, 3000)
    t.eq(autoLine(t), "At startup, to the fastest server", "line")
  } },
  { id: "SET-25", state: "off", vars: ["AUTOCONNECT=enabled"], settings: { favorites: [], recent: [], lastTarget: "c:PL" }, title: "Auto-connect off", run: function(t) {
    open(t); t.clearCalls(); click(t, "Auto-connect")
    t.check(C.called(t, "nordvpn set autoconnect off"), "calls " + t.calls())
    t.until(function() { return !t.vpn.vpnSettings.autoConnect }, 3000)
    t.eq(autoLine(t), "Off · turning it on picks Poland", "line")
  } },

  // Protocol
  { id: "SET-30", state: "off", title: "The protocol buttons and their tooltips", run: function(t) {
    open(t)
    var group = t.find(function(i) { return i.options !== undefined && i.value !== undefined && i.visible })
    t.eq(group ? group.options.map(function(o) { return o.label + ": " + o.tooltip }) : [], ["NordLynx: NordLynx: WireGuard, the fastest", "UDP: OpenVPN over UDP", "TCP: OpenVPN over TCP, for networks that block UDP", "Whisper: NordWhisper, for networks that block VPNs"], "buttons")
    t.eq(group ? group.value : "", "nordlynx", "selected")
  } },
  { id: "SET-31", state: "off", title: "Click TCP", run: function(t) {
    open(t); t.clearCalls(); show(t, 7)
    t.click(t.find(function(i) { return i.text === "TCP" && i.visible && i.width > 0 }))
    t.check(C.called(t, "nordvpn set protocol openvpn_tcp"), "calls " + t.calls())
    t.until(function() { return t.vpn.vpnSettings.protocol === "openvpn_tcp" }, 3000)
    t.check(C.called(t, "nordvpn groups"), "groups not read again")
    t.check(t.shows("TCP") && t.find(function(i) { return i.options !== undefined && i.value === "openvpn_tcp" }), "selected or title")
  } },
  { id: "SET-33", state: "off", title: "Click the protocol in use", run: function(t) {
    open(t); show(t, 7)
    t.click(t.find(function(i) { return i.text === "NordLynx" && i.visible && i.width > 0 && i.lineCount !== undefined }))
    t.wait(800)
    t.eq([t.vpn.lastError, t.vpn.vpnSettings.protocol], ["", "nordlynx"], "error, protocol")
  } },

  // Account
  { id: "SET-40", state: "off", title: "Account card: the subscription, Sign out, no email", run: function(t) {
    open(t); show(t, 8)
    t.check(t.shows("Subscription: Active until Aug 14, 2027") && t.button("Sign out"), "card")
    t.check(!t.texts().some(function(s) { return s.indexOf("@") !== -1 }), "an email shows")
  } },
  { id: "SET-41", state: "off", vars: ["SUBSCRIPTION="], title: "No subscription line", run: function(t) {
    open(t); t.check(t.shows("Subscription unknown"), "text")
  } },
  { id: "SET-43", state: "off", title: "Sign out asks first", run: function(t) {
    open(t); t.clearCalls(); show(t, 8); t.click(t.button("Sign out"))
    t.check(t.panel.confirmingSignOut && C.notCalled(t, "terminal"), "no dialog, or it ran")
  } },
  { id: "SET-44", state: "off", vars: ["SUBSCRIPTION=Active %1 until %2"], title: "A subscription text with %1 shows as is", run: function(t) {
    open(t); t.check(t.shows("Subscription: Active %1 until %2"), "text " + t.vpn.subscription)
  } },

  // In the real bar, by hand (`bar`: the steps; tests/README.md)
  { id: "SET-03", p: 1, bar: "Click Kill Switch (off)",
    expected: "Runs `nordvpn set killswitch on`; the switch turns on after the settings are read again; the line the CLI prints shows for 3.5 s" },
  { id: "SET-04", p: 1, bar: "Kill Switch on; disconnect",
    expected: "The head says `Kill Switch is blocking the internet`, the bar icon is urgent, the map's accent turns urgent; a web page does not load" },
  { id: "SET-05", p: 1, bar: "SET-04, then connect",
    expected: "The tunnel comes up; nothing is blocked; the icon is the connected shield" },
  { id: "SET-06", p: 2, bar: "Click LAN discovery, Threat Protection, Notifications, Tray icon in turn",
    expected: "Each runs `nordvpn set lan-discovery`, `protection`, `notify`, `tray` with `on` or `off`, the opposite of what it shows; each switch follows. `set lan-discovery` to the value it already has exits 1 (`LAN discovery is already set to ...`): the panel must not show that as a failure" },
  { id: "SET-07", p: 2, bar: "Tray icon on",
    expected: "NordVPN's own icon shows in the tray; off hides it" },
  { id: "SET-08", p: 2, bar: "Threat Protection on while connected",
    expected: "`nordvpn settings` prints it enabled; the switch is on" },
  { id: "SET-09", p: 1, bar: "Protocol NordLynx; click Post-quantum encryption",
    expected: "Runs `nordvpn set post-quantum on`; the switch turns on" },
  { id: "SET-10", p: 2, bar: "Protocol OpenVPN UDP or NordWhisper",
    expected: "`nordvpn settings` prints no `Post-quantum VPN` line, so the switch shows off; clicking it shows `Post-quantum encryption is not compatible with OpenVPN UDP. Switch to NordLynx to use this encryption.` in the message line" },
  { id: "SET-21", p: 1, bar: "SET-20; click Auto-connect",
    expected: "Runs `nordvpn set autoconnect on pl`; the line says `At startup, to Poland`. The release client prints only `Auto-connect: enabled` in `nordvpn settings`, never the target, so the line must not claim `the fastest server` when it cannot know" },
  { id: "SET-22", p: 2, bar: "Last place used New York; turn Auto-connect on",
    expected: "Runs `nordvpn set autoconnect on United_States New_York`; the line says New York, United States" },
  { id: "SET-23", p: 2, bar: "Last place used Double VPN; turn Auto-connect on",
    expected: "Runs `nordvpn set autoconnect on Double_VPN`, or what the client takes for a group; the line names Double VPN" },
  { id: "SET-25", p: 1, bar: "Auto-connect on; click it",
    expected: "Runs `nordvpn set autoconnect off`; the line goes back to `Off · turning it on picks …`" },
  { id: "SET-26", p: 1, bar: "Auto-connect on to Poland; reboot",
    expected: "The client connects to Poland at startup; the bar icon shows it" },
  { id: "SET-31", p: 1, bar: "Click `TCP`",
    expected: "Runs `nordvpn set protocol openvpn_tcp`; the selected button and the protocol beside the title follow; the groups are read again" },
  { id: "SET-32", p: 1, bar: "Connected; switch the protocol",
    expected: "The client keeps the tunnel on the old protocol and prints `You are connected to the VPN. Please reconnect to apply the setting.`; the panel shows that line and the head stays true to `nordvpn status`; `Reconnect` applies it" },
  { id: "SET-42", p: 2, bar: "An expired subscription",
    expected: "`Subscription: Inactive`" }
]
