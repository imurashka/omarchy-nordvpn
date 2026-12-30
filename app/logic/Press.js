.pragma library
.import "Catalog.js" as Catalog
.import "Cli.js" as Cli
.import "Labels.js" as Labels
.import "Servers.js" as Servers
.import "Settings.js" as Settings
.import "Target.js" as Target

// What a press does in Settings and on what changes the protocol, as a step that
// the panel takes (Panel.take), or null for nothing. NordVPN's app asks before
// some of them, and so does the panel. A step is one or two of these:
//   call     a call of the Service: its name, then the arguments
//   want     the switch of the page's list, on or off with no entry (Settings.js)
//   open     the page of Settings that opens
//   edit     the row whose field gets the keyboard
//   url      the page that opens in the browser
//   ask      a question:
//     text()    what it says, read again while it is open
//     button    the key of the yes in texts/
//     yes()     the step of the yes
//     field     the row whose field has the keyboard after it; it may be left out
//     waits()   true while it takes no yes; it may be left out
//     stands()  false once there is nothing to ask any more; it may be left out
// `vpn`, `ui` and `tr` are as in Settings.js.

function call() { return { call: Array.prototype.slice.call(arguments) } }
function filled(vpn) { return vpn.vpnSettings.allowedPorts.length + vpn.vpnSettings.allowedSubnets.length > 0 }

// A row of Settings. `protocol` is the one under the cursor, on that row.
function setting(id, vpn, ui, tr, protocol) {
  var kind = Settings.kind(id), entry = Settings.entry(id), set = vpn.vpnSettings
  // Before off(): the next text can be typed while the last is saved.
  if (kind === "field") return { edit: id }
  if (kind === "info" || Settings.off(id, vpn, ui)) return null
  if (kind === "opens") return { open: id }
  if (kind === "protocol") return pickProtocol(protocol, vpn, ui, tr)
  if (entry) return entry.list === "dns" ? call("changeList", "dns", { remove: entry.value })
    : call("changeList", "allowlist", { kind: entry.list, remove: entry.value })
  if (Settings.ROWS[id].url) return { url: Settings.ROWS[id].url }
  if (id === "account") return signOut(vpn, tr)
  if (id === "defaults") return defaults(vpn, tr)
  if (id === "dns-use") return switchDns(vpn, ui, tr)
  if (id === "allowlist-use") return switchAllowlist(vpn, ui, tr)
  // On gives no place, as the switch in NordVPN's app: the fastest server.
  if (id === "autoconnect" && !Cli.optionOn(set, id)) return call("setAutoConnect", { kind: "recommended" })
  if (Cli.deletesOwn(set, id)) return switchAsks(id, vpn, tr)
  return call("setOption", id, !Cli.optionOn(set, id))
}

// Kill Switch stays on after a sign-out and after the defaults, and both
// drop the VPN: the computer is offline until the next connect. With no VPN
// up they drop nothing, so the question does not say it (NordVPN's app does
// the same for the defaults).
function signOut(vpn, tr) {
  return { ask: {
    text: function() { return tr.t((vpn.connected ? "account.signOutConfirm" : "account.signOutConfirmOff") + (vpn.vpnSettings.killSwitch ? "KillSwitch" : "")) },
    button: "account.signOut",
    yes: function() { return call("logout") }
  } }
}
function defaults(vpn, tr) {
  return { ask: {
    text: function() {
      return tr.t(!vpn.connected ? "defaults.confirmOff" : "defaults.confirm" + (vpn.vpnSettings.killSwitch ? "KillSwitch" : ""))
        + (vpn.vpnSettings.dns.length > 0 ? "\n\n" + tr.t("defaults.dns") : "")
        + (filled(vpn) ? "\n\n" + tr.t("defaults.allowlist") : "")
    },
    button: "defaults.restore",
    yes: function() { return call("restoreDefaults") }
  } }
}

// A switch that deletes something of the user's (Cli.deletesOwn).
function switchAsks(id, vpn, tr) {
  return { ask: {
    text: function() { return tr.t("setting." + id + ".confirm") },
    button: "setting." + id + ".confirmYes",
    stands: function() { return Cli.deletesOwn(vpn.vpnSettings, id) },
    yes: function() { return call("setOption", id, true) }
  } }
}

// Custom DNS off deletes the servers, and on it turns Real-time protection
// off. NordVPN's app asks before both.
function switchDns(vpn, ui, tr) {
  if (vpn.vpnSettings.dns.length > 0) return clearList("dns", tr, function() { return vpn.vpnSettings.dns.length > 0 })
  if (Settings.listOn("dns", vpn, ui)) return { want: false }
  if (!vpn.vpnSettings.protection) return { want: true }
  return { ask: {
    text: function() { return tr.t("setting.dns-use.confirmOn") },
    button: "setting.lan-discovery.confirmYes",
    stands: function() { return vpn.vpnSettings.protection },
    yes: function() { return { want: true, call: ["setOption", "protection", false] } }
  } }
}
// The allowlist off deletes everything on it; NordVPN's app asks before.
function switchAllowlist(vpn, ui, tr) {
  return filled(vpn) ? clearList("allowlist", tr, function() { return filled(vpn) }) : { want: !ui.wanted }
}
function clearList(list, tr, stands) {
  return { ask: {
    text: function() { return tr.t("setting." + list + "-use.confirmOff") },
    button: "setting.protection.confirmYes",
    stands: stands,
    yes: function() { return { want: false, call: ["changeList", list, { clear: true }] } }
  } }
}

// One more subnet of the allowlist. NordVPN refuses a private one while LAN
// discovery is on, and its app then offers to turn that off and no more. A
// subnet deletes those inside it: the app asks before, and so does the panel.
// It asks before a very large one too, which takes much of the internet out
// of the VPN and Kill Switch; NordVPN only warns when it is on the list.
// After a yes and a Cancel the keyboard is in the field with the text.
function subnet(value, vpn, tr) {
  if (vpn.vpnSettings.lanDiscovery && Cli.PRIVATE_SUBNET.test(value)) return { ask: {
    field: "allowlist-subnet",
    text: function() { return tr.t("setting.allowlist-subnet.confirmPrivate") },
    button: "setting.protection.confirmYes",
    stands: function() { return vpn.vpnSettings.lanDiscovery },
    yes: function() { return call("setOption", "lan-discovery", false) }
  } }
  function covered() { return Cli.coveredSubnets(value, vpn.vpnSettings.allowedSubnets) }
  var told = covered(), large = Cli.largeRange(value)
  if (told.length === 0 && large === "") return call("changeList", "allowlist", { kind: "subnet", add: value })
  return { ask: {
    field: "allowlist-subnet",
    // Many of them would leave no room for the buttons.
    text: function() {
      told = covered()
      // Isolated left to right, for a language that is read from the right.
      return (large === "" ? [] : ["\u2066" + large + "\u2069", tr.t("setting.allowlist-subnet.confirmLarge")])
        .concat(told.length === 0 ? [] : [tr.t("setting.allowlist-subnet.confirmOverlap"), Labels.some(told, 6)]).join("\n\n")
    },
    button: large === "" ? "setting.allowlist-subnet.confirmYes" : "setting.dns-add.add",
    stands: function() { return large !== "" || covered().length > 0 },
    yes: function() { return call("changeList", "allowlist", { kind: "subnet", add: value, told: told }) }
  } }
}

// A protocol. The VPN that is up or paused takes a new one only with a
// reconnect, so that asks first; nothing is set before the yes. With
// post-quantum encryption on NordVPN refuses every other one, so there is
// nothing to ask, unless it is being turned off right now.
function pickProtocol(value, vpn, ui, tr) {
  if (Settings.off("protocol", vpn, ui) || value === vpn.vpnSettings.protocol) return null
  var refused = vpn.vpnSettings.postQuantum && !vpn.saving("post-quantum")
  return (vpn.connected || vpn.paused) && !refused ? askProtocol(value, vpn, ui, tr) : call("setProtocol", value)
}

// Reconnect and Resume now. When the protocol was changed elsewhere and does not
// have the group or the server, NordVPN would refuse the connect, and that also
// ends a pause. So it asks first.
function reconnect(vpn, ui, tr) {
  if (vpn.connecting) return null
  var set = vpn.vpnSettings.protocol
  return lostWith(set, vpn, ui, tr) ? askProtocol(set, vpn, ui, tr) : call("connectTo", ui.target())
}

// A protocol with the VPN up or paused, or the one that is set already, when
// it does not have the server group or the server of the connection
// (reconnect). The yes goes to the same place, without what is lost.
// While a connect from elsewhere runs NordVPN takes no other, so the
// question waits for its end and says so. It ends with the VPN, and when the
// protocol or the connection it asks about is another one.
function askProtocol(value, vpn, ui, tr) {
  var set = vpn.vpnSettings.protocol
  function lost() { return lostWith(value, vpn, ui, tr) }
  return { ask: {
    text: function() { return vpn.connecting ? tr.t("state.connecting") : Labels.protocolQuestion(value, lost(), tr) },
    button: "protocol.reconnect",
    waits: function() { return vpn.connecting },
    stands: function() {
      if (vpn.vpnSettings.protocol !== set) return false
      return vpn.connecting || ((vpn.connected || vpn.paused) && (value !== set || lost() !== null))
    },
    yes: function() {
      var gone = lost(), target = gone ? gone.instead : ui.target()
      return value === set ? call("connectTo", target) : call("setProtocol", value, target)
    }
  } }
}

// What a protocol does not have of the place that Reconnect and Resume now go
// to: its server group, or the one server, with the place to go to in its
// stead. Null when it has all of it. NordVPN is asked for a server that the
// list does not know.
//   { name, server, instead }
function lostWith(protocol, vpn, ui, tr) {
  var t = ui.target()
  var group = Target.groupLostWith(protocol, t)
  if (group !== "") return { name: Catalog.groupLabel(group), server: false, instead: vpn.lastConnected ? Target.statusPlace(vpn.lastConnected, vpn.catalog) : Target.barePlace(t) }
  var known = t.kind === "server" ? Servers.server(vpn.servers, t.server, protocol) : null
  if (!known || known.works) return null
  var city = { kind: "city", code: t.code, name: t.name, city: known.city }
  return { name: Labels.targetLabel(t, tr), server: true, instead: t.group ? Target.inGroup(t.group, city) : city }
}
