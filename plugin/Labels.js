.pragma library
.import "Cli.js" as Cli
.import "Catalog.js" as Catalog

// What the bar icon and the panel say: the state, the place under the map,
// the numbers, and the option lists. `vpn` is the Service, or any object
// with its properties. `tr` is the panel's translator:
//   tr.t(key, a, b...)         the string, with %1, %2... filled in
//   tr.tn(key, count, a, b...) the plural form for count, filled in
//   tr.num(n)                  a number in the user's language

var GLOBE = Catalog.GLOBE

// %1, %2... in a string, filled with values in one pass, so a value that
// holds "%2" itself stays as it is (String.arg would fill it again).
function fill(s, values) {
  return String(s).replace(/%(\d+)/g, function(m, n) {
    var v = values[Number(n) - 1]
    return v === undefined ? m : String(v)
  })
}

// Each of Cli.PROTOCOLS: its short name and the key of its tooltip.
var PROTOCOL_LABELS = {
  nordlynx: { label: "NordLynx", tip: "protocol.nordlynx" },
  openvpn_udp: { label: "UDP", tip: "protocol.udp" },
  openvpn_tcp: { label: "TCP", tip: "protocol.tcp" },
  nordwhisper: { label: "Whisper", tip: "protocol.whisper" }
}

function protocols(tr) {
  return Cli.PROTOCOLS.map(function(p) { return { value: p, label: PROTOCOL_LABELS[p].label, tooltip: tr.t(PROTOCOL_LABELS[p].tip) } })
}

function protocolName(value) {
  return PROTOCOL_LABELS.hasOwnProperty(value) ? PROTOCOL_LABELS[value].label : "—"
}

function protocolIndex(value) {
  return Math.max(0, Cli.PROTOCOLS.indexOf(value))
}

// A duration as a clock, "4:05" or "1:02:03", in the user's digits.
function clock(seconds, tr) {
  var s = Math.max(0, Math.floor(seconds))
  var h = Math.floor(s / 3600)
  var m = Math.floor((s % 3600) / 60)
  var sec = s % 60
  function two(n) { return (n < 10 ? tr.num(0) : "") + tr.num(n) }
  return h > 0 ? tr.num(h) + ":" + two(m) + ":" + two(sec) : tr.num(m) + ":" + two(sec)
}

// The pause chips, or one resume chip while paused.
function pauseOptions(paused, tr) {
  if (paused) return [{ value: "resume", label: tr.t("pause.resume"), icon: "\u{F040C}" }]
  return Cli.PAUSES.map(function(v) { return { value: v, label: tr.t("pause." + v) } })
}

function tabs(tr) {
  return [
    { value: "locations", label: tr.t("tab.locations"), icon: GLOBE },
    { value: "specialty", label: tr.t("tab.specialty"), icon: "\u{F0F58}" },
    { value: "settings", label: tr.t("tab.settings"), icon: "\u{F0493}" }
  ]
}

// A country's name in the UI language (`country.<CODE>`), or the English
// name the catalog has when there is no such string.
function countryName(code, name, tr) {
  var key = "country." + code
  var local = code ? tr.t(key) : key
  return local !== key ? local : name
}

function targetLabel(t, tr) {
  if (!t || t.kind === "recommended") return tr.t("quick.title")
  if (t.kind === "country") return countryName(t.code, t.name, tr)
  if (t.kind === "city") return tr.t("cityInCountry", t.city, countryName(t.code, t.name, tr))
  if (t.kind === "group") return Catalog.groupLabel(t.group)
  return ""
}

function targetFlag(t, catalog) {
  if (!t || t.kind === "recommended") return Catalog.QUICK
  if (t.kind === "group") return Catalog.groupIcon(t.group)
  var c = Catalog.findCountry(catalog, t.code)
  return c ? Catalog.flag(c.code) || GLOBE : GLOBE
}

function barGlyph(vpn) {
  if (vpn.installed && vpn.problem === "daemon") return "\u{F0ADD}"
  if (vpn.installed && vpn.problem === "access") return "\u{F0BC5}"
  if (vpn.blocked) return "\u{F0ECC}"
  if (vpn.connecting) return "\u{F11A2}"
  if (vpn.paused) return "\u{F199B}"
  if (vpn.connected) return "\u{F099D}"
  return "\u{F099C}"
}

function stateText(vpn, tr) {
  if (!vpn.installed) return tr.t("state.notInstalled")
  if (vpn.problem === "daemon") return tr.t("state.daemonDown")
  if (vpn.problem === "access") return tr.t("state.noAccess")
  if (vpn.loggedIn === false) return tr.t("state.signedOut")
  if (vpn.connecting) return tr.t("state.connecting")
  if (vpn.paused) return vpn.status.pauseLeft >= 0 ? tr.t("state.pausedLeft", clock(vpn.status.pauseLeft, tr)) : tr.t("state.paused")
  if (vpn.connected) return tr.t("state.connected")
  if (vpn.blocked) return tr.t("state.blocked")
  return tr.t("state.disconnected")
}

// The hero's line under its title: the state, and the protocol once the
// settings are known.
function heroMeta(vpn, ready, tr) {
  var state = stateText(vpn, tr)
  return ready && vpn.vpnSettings.known ? state + " · " + protocolName(vpn.vpnSettings.protocol) : state
}

// The big line under the map: where you are, where you're going, or where
// the switch will take you.
function place(vpn, pendingTarget, lastTarget, tr) {
  var s = vpn.status
  if ((vpn.connected || vpn.paused || vpn.connecting) && s.country !== "") {
    var c = Catalog.findCountryByName(vpn.catalog, s.country)
    var country = c ? countryName(c.code, s.country, tr) : s.country
    var first = []
    if (s.city !== "") first.push(country)
    if (s.group !== "") first.push(s.group)
    // The server and its address go on a line of their own, so a pause box
    // beside them never cuts them off.
    var second = []
    if (s.server !== "") second.push(s.server.replace(/^.*?(#\d+)$/, "$1"))
    if (s.ip !== "") second.push(s.ip)
    return { flag: c ? Catalog.flag(c.code) : GLOBE, title: s.city !== "" ? s.city : country, caption: first.join(" · "), detail: second.join(" · ") }
  }
  if (vpn.connecting && pendingTarget) return { flag: targetFlag(pendingTarget, vpn.catalog), title: targetLabel(pendingTarget, tr), caption: tr.t("place.connecting"), detail: "" }
  return { flag: targetFlag(lastTarget, vpn.catalog), title: targetLabel(lastTarget, tr), caption: tr.t("place.next"), detail: "" }
}

// The numbers: uptime, traffic and load while connected; the switches that
// matter while not. `meter` is the load as a fraction, -1 while unknown.
function stats(vpn, tr) {
  var s = vpn.status
  var v = vpn.vpnSettings
  if (vpn.connected || vpn.paused) return [
    { label: tr.t("stat.uptime"), value: s.uptime >= 0 ? clock(s.uptime, tr) : "—" },
    { label: tr.t("stat.down"), value: s.received || "—" },
    { label: tr.t("stat.up"), value: s.sent || "—" },
    { label: tr.t("stat.load"), value: vpn.serverLoad >= 0 ? tr.t("stat.loadValue", tr.num(vpn.serverLoad)) : "—", meter: vpn.serverLoad >= 0 ? vpn.serverLoad / 100 : -1 }
  ]
  function onOff(label, on) { return { label: tr.t(label), value: on ? tr.t("on") : tr.t("off"), hot: on } }
  return [
    onOff("stat.killswitch", v.killSwitch),
    onOff("stat.autoconnect", v.autoConnect),
    onOff("stat.protection", v.protection),
    onOff("stat.lan", v.lanDiscovery)
  ]
}

function tooltip(vpn, placeTitle, tr) {
  return vpn.connected ? tr.t("tooltip.connected", placeTitle) : stateText(vpn, tr)
}

function powerTooltip(vpn, lastTarget, tr) {
  return vpn.connected || vpn.connecting ? tr.t("power.off") : tr.t("power.on", targetLabel(lastTarget, tr))
}

// A favorite tile's tooltip: what a click does.
function tileTooltip(row, current, tr) {
  if (current) return tr.t("tile.disconnect")
  if (!row) return ""
  return tr.t("tile.connect", row.type === "city" ? tr.t("cityInCountry", row.title, row.country) : row.title)
}

// The Auto-connect card's line: where it connects to, or where it would.
function autoConnectText(settings, lastTarget, tr) {
  if (settings.autoConnect) {
    var where = settings.autoConnectCity !== "" ? tr.t("cityInCountry", settings.autoConnectCity, settings.autoConnectCountry)
      : (settings.autoConnectCountry || settings.autoConnectGroup.replace(/_/g, " "))
    return where !== "" ? tr.t("setting.autoconnect.to", where) : tr.t("setting.autoconnect.fastest")
  }
  return tr.t("setting.autoconnect.off", targetLabel(lastTarget, tr))
}

// The setup tile's line: what is wrong and what the installer does about it,
// or "" when nothing needs setting up.
function setupHelp(vpn, tr) {
  if (!vpn.installed) return tr.t("setup.notInstalled")
  if (vpn.problem === "daemon") return tr.t("setup.daemonDown")
  if (vpn.problem === "access") return tr.t("setup.noAccess")
  return ""
}

function keyHints(view, tr) {
  return tr.t("keys." + view)
}
