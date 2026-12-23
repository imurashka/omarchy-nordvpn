.pragma library
.import "Cli.js" as Cli
.import "Catalog.js" as Catalog

// What the bar icon and the panel say: the state, the line under the title,
// the buttons under the map, the numbers, and the option lists. `vpn` is the
// Service, or any object with its properties. `tr` is the panel's translator:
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

// The pause lengths, for the pause buttons.
function pauseOptions(tr) {
  return Cli.PAUSES.map(function(v) { return { value: v, label: tr.t("pause." + v) } })
}

function tabs(tr) {
  return [
    { value: "favorites", label: tr.t("tab.favorites"), icon: "\u{F04CE}" },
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

// Where the connection is, in words: "Warsaw, Poland" or "Poland", or ""
// while there is no connection.
function placeName(vpn, tr) {
  var s = vpn.status
  if (s.country === "") return ""
  var c = Catalog.findCountryByName(vpn.catalog, s.country)
  var country = c ? countryName(c.code, s.country, tr) : s.country
  return s.city !== "" ? tr.t("cityInCountry", s.city, country) : country
}

// The line under "NordVPN": the last action's error, or a small flag
// (`lead`) and where you are, or the state. Double VPN's server is "United
// Kingdom - Netherlands #10" and the status names the exit; the lead shows
// both flags then.
function heroLine(vpn, pendingTarget, tr) {
  if (vpn.lastError) return { via: "", lead: "", text: errorText(vpn.lastError, tr) }
  var s = vpn.status
  // A connect of the panel's while connected (a switch) says where it goes.
  if (vpn.connecting && pendingTarget) return { via: "", lead: targetFlag(pendingTarget, vpn.catalog), text: tr.t("hero.connectingTo", targetLabel(pendingTarget, tr)) }
  if (vpn.connected && s.country !== "") {
    var c = Catalog.findCountryByName(vpn.catalog, s.country)
    var flag = c ? Catalog.flag(c.code) : ""
    var hops = s.server.split(" - ")
    var entry = hops.length > 1 ? Catalog.findCountryByName(vpn.catalog, hops[0]) : null
    // The flag names the country, so only the city follows it (the tooltip keeps the country).
    var text = flag !== "" && s.city !== "" ? s.city : placeName(vpn, tr)
    var number = s.server.replace(/^.*?(#\d+)$/, "$1")
    // Isolated left to right, so a right-to-left language keeps "#282", not "282#".
    if (number !== s.server) text += " · \u2066" + number + "\u2069"
    // The way in first: "Fastest server ›", or a group's, before where it landed.
    var via = Catalog.viaTarget(vpn)
    return { via: via ? targetFlag(via, vpn.catalog) + " " + targetLabel(via, tr) + " ›" : "", lead: entry && flag !== "" ? Catalog.flag(entry.code) + " › " + flag : flag, text: text }
  }
  return { via: "", lead: "", text: stateText(vpn, tr) }
}

// The buttons under the map, as ids, for the state. While the pause lengths
// are open (`pauseOpen`), the lengths (Cli.PAUSES) instead.
//   off          quick                 connect to the fastest server
//   connecting   cancel
//   connected    reconnect, pause, disconnect   pause opens the lengths
//   paused       resume, disconnect
function mainActions(vpn, pauseOpen) {
  if (vpn.connecting) return ["cancel"]
  if (vpn.connected) return pauseOpen ? Cli.PAUSES.slice() : ["reconnect", "pause", "disconnect"]
  if (vpn.paused) return ["resume", "disconnect"]
  return ["quick"]
}

var MAIN_ICONS = { quick: Catalog.QUICK, reconnect: "\u{F0450}", cancel: "\u{F0156}", pause: "\u{F03E4}", disconnect: "\u{F0425}", resume: "\u{F040A}" }

// One button of mainActions: its text, its glyph, and whether it is the
// state's main one, drawn filled.
function mainAction(id, tr) {
  if (Cli.PAUSES.indexOf(id) !== -1) return { text: tr.t("pause." + id), icon: "", primary: false }
  return { text: tr.t("main." + id), icon: MAIN_ICONS[id] || "", primary: id === "quick" || id === "resume" }
}

// The line over the buttons.
function mainCaption(vpn, pauseOpen, tr) {
  if (vpn.connecting) return tr.t(vpn.cancelWaits ? "main.cancelWaits" : "main.connectingHelp")
  if (vpn.connected) return pauseOpen ? tr.t("main.pauseHow") : (vpn.status.ip !== "" ? tr.t("main.ip", vpn.status.ip) : "")
  if (vpn.paused) return tr.t("main.pausedHelp")
  // Kill Switch lets nothing out, so no address is visible; the head says why.
  if (vpn.blocked) return ""
  return tr.t("main.offHelp")
}

// The numbers: uptime, traffic and load, "—" while there is no connection,
// so the card looks the same in every state. `meter` is the load as a
// fraction, 0 while unknown.
function stats(vpn, tr) {
  var s = vpn.status
  var live = vpn.connected || vpn.paused
  return [
    { label: tr.t("stat.uptime"), value: live && s.uptime >= 0 ? clock(s.uptime, tr) : "—" },
    { label: tr.t("stat.down"), value: live && s.received ? s.received : "—" },
    { label: tr.t("stat.up"), value: live && s.sent ? s.sent : "—" },
    { label: tr.t("stat.load"), value: live && vpn.serverLoad >= 0 ? tr.t("stat.loadValue", tr.num(vpn.serverLoad)) : "—", meter: live && vpn.serverLoad >= 0 ? vpn.serverLoad / 100 : 0 }
  ]
}

function tooltip(vpn, tr) {
  if (!vpn.connected) return stateText(vpn, tr)
  var via = Catalog.viaTarget(vpn)
  return tr.t("tooltip.connected", (via ? targetLabel(via, tr) + " › " : "") + (placeName(vpn, tr) || vpn.status.server))
}

// The Auto-connect card's line: where it connects to, or where it would.
// The release client prints only "Auto-connect: enabled", never the target
// (research #55), so the line names the target the panel set (`chosen`),
// and says nothing of a target set elsewhere.
function autoConnectText(settings, lastTarget, tr, chosen) {
  if (settings.autoConnect) {
    var where = settings.autoConnectCity !== "" ? tr.t("cityInCountry", settings.autoConnectCity, settings.autoConnectCountry)
      : (settings.autoConnectCountry || settings.autoConnectGroup.replace(/_/g, " "))
    if (where !== "") return tr.t("setting.autoconnect.to", where)
    if (!chosen) return ""
    return chosen.kind === "recommended" ? tr.t("setting.autoconnect.fastest") : tr.t("setting.autoconnect.to", targetLabel(chosen, tr))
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

// An error of the consent step or the sign-in (Service.lastError): a key
// of this panel's texts ("signin.timeout") in the user's language, else
// the client's own words as they are.
function errorText(error, tr) {
  return /^(consent|signin)\.[A-Za-z]+$/.test(error) ? tr.t(error) : String(error || "")
}

function keyHints(view, tr) {
  var text = tr.t("keys." + view)
  // Keep the catalog's right-to-left mark outside the pairs, so it
  // still sets the reading direction of the whole line.
  var direction = text.charAt(0) === "\u200F" ? "\u200F" : ""
  return direction + text.slice(direction.length).split(" · ").map(function(hint) {
    return "\u2068" + hint + "\u2069"
  }).join(" · ")
}
