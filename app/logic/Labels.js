.pragma library
.import "Cli.js" as Cli
.import "Catalog.js" as Catalog
.import "Target.js" as Target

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

// The first n of a list on one line, and how many there are when that is not all.
// The number stays with its "…" when the line wraps.
function some(list, n) {
  return list.slice(0, n).join(", ") + (list.length > n ? " …\u00a0(" + list.length + ")" : "")
}

// Each of Cli.PROTOCOLS: its short name, NordVPN's name and the key of its tooltip.
var PROTOCOL_LABELS = {
  nordlynx: { label: "NordLynx", full: "NordLynx", tip: "protocol.nordlynx" },
  openvpn_udp: { label: "UDP", full: "OpenVPN (UDP)", tip: "protocol.udp" },
  openvpn_tcp: { label: "TCP", full: "OpenVPN (TCP)", tip: "protocol.tcp" },
  nordwhisper: { label: "Whisper", full: "NordWhisper", tip: "protocol.whisper" }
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

// A size as NordVPN writes it, "1.81 GiB", in the user's digits.
function size(text, tr) {
  return text.replace(/\d/g, function(digit) { return tr.num(digit) })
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
  if (t.kind === "server") return serverLabel(t, tr)
  if (t.kind === "pair") return pairLabel(t, tr)
  if (t.kind !== "group") return ""
  if (!t.name) return Catalog.groupLabel(t.group)
  // A city stands without its country here: the head has no room for all three.
  return placeInGroup(t, t.city || countryName(t.code, t.name, tr), tr)
}

// A place in a server group: "Obfuscated › Berlin". In Double VPN the same arrow
// goes from the entry to the exit, so there it is never after the group's name.
// `t.entryCode` is the only entry this place has, if it has one (Panel.located).
function placeInGroup(t, place, tr) {
  if (t.group === "Double_VPN") return wayTo(t.entryCode ? countryName(t.entryCode, t.entryName, tr) : "", place, tr)
  return tr.t("placeInGroup", Catalog.groupLabel(t.group), place)
}

// The way through Double VPN: "Canada › New York", and "Any country › Sweden" when
// NordVPN picks the entry.
function wayTo(entry, place, tr) {
  return tr.t("placeInGroup", entry || tr.t("entries.anyCountry"), place)
}

// A pair of Double VPN: "Sweden › Netherlands", the entry first, as in the head.
function pairLabel(t, tr) {
  return tr.t("placeInGroup", countryName(t.entryCode, t.entryName, tr), countryName(t.code, t.name, tr))
}

// One server: "Poland #318", and of Double VPN "Sweden › Netherlands #18".
function serverLabel(t, tr) {
  return (t.entryCode ? pairLabel(t, tr) : countryName(t.code, t.name, tr)) + " " + serverNumber(t.number)
}

// Isolated left to right, so a right-to-left language keeps "#282", not "282#".
function serverNumber(number) { return "\u2066#" + number + "\u2069" }

// The names of a target from the whole one to the shortest, for a line that
// shows the first that fits: a city goes without its country, and then a place
// in a group has the icon of the group for its name, as its row has. In Double
// VPN the entry that NordVPN picks goes last.
function targetNames(t, tr) {
  if (!t || t.kind !== "group" || !t.name) return bareNames(t, tr)
  var icon = Catalog.groupIcon(t.group) + " ", country = countryName(t.code, t.name, tr)
  var whole = placeInGroup(t, t.city ? tr.t("cityInCountry", t.city, country) : country, tr)
  var bare = bareNames(t, tr)
  if (t.group === "Double_VPN") return [Catalog.groupLabel(t.group) + " · " + whole, icon + bare[0], icon + bare[1]]
  return (t.city ? [whole] : []).concat([bare[0], icon + bare[1]])
}

// The same for a line that has the flag of the target before it, or the icon of its
// group: the label, and a shorter one if there is one. Two countries that were
// chosen have two flags then, as in the head of a connection.
function bareNames(t, tr) {
  var label = targetLabel(t, tr)
  if (!t || !t.name) return [label]
  if (t.kind === "group") return [label, t.city || countryName(t.code, t.name, tr)]
  if (t.kind === "city") return [label, t.city]
  if (!t.entryCode) return [label]
  return [label, tr.t("placeInGroup", Catalog.flag(t.entryCode), Catalog.flag(t.code)) + (t.kind === "server" ? " " + serverNumber(t.number) : "")]
}

function targetFlag(t) {
  if (!t || t.kind === "recommended") return Catalog.QUICK
  if (t.group) return Catalog.groupIcon(t.group)
  return Catalog.flag(t.code) || GLOBE
}

// Service.problem, as a state.
var PROBLEMS = { starting: "starting", silent: "noAnswer", daemon: "daemonDown", access: "noAccess" }

// The state of NordVPN, in one word. The bar icon, the tooltip, the head, the
// buttons and the caption all start from it, so they say the same.
//   notInstalled, starting, noAnswer, daemonDown, noAccess   nobody knows how the VPN is
//   signedOut
//   connecting, paused, connected, disconnected
//   blocked   off, with Kill Switch on: no internet
function stateId(vpn) {
  if (!vpn.installed) return "notInstalled"
  if (vpn.problem) return PROBLEMS[vpn.problem]
  if (vpn.loggedIn === false) return "signedOut"
  if (vpn.connecting) return "connecting"
  if (vpn.paused) return "paused"
  if (vpn.connected) return "connected"
  return vpn.blocked ? "blocked" : "disconnected"
}

var GLYPHS = {
  starting: "\u{F0499}", noAnswer: "\u{F0ECD}", daemonDown: "\u{F0ADD}", noAccess: "\u{F0BC5}",
  connecting: "\u{F11A2}", paused: "\u{F199B}", connected: "\u{F099D}", blocked: "\u{F0ECC}"
}

function barGlyph(vpn) {
  if (vpn.protectionUnknown) return GLYPHS.starting
  return GLYPHS[stateId(vpn)] || "\u{F099C}"
}

// The VPN is up and carries nothing, since NordVPN's routing is off
// (Service.notRouted): the key of what that means, or "". NordVPN's firewall drops what
// does not go into the tunnel; with it off too, sites see the real address.
function routingWarning(vpn) {
  if (!vpn.notRouted) return ""
  return vpn.vpnSettings.firewall ? "state.routingOff" : "state.routingOffNoFirewall"
}

// NordVPN answers, but its settings cannot be read, so Kill Switch, the
// firewall and routing may be on or off (Service.settingsUnread): the key of that, or "".
function settingsWarning(vpn) { return vpn.settingsUnread ? "state.settingsUnread" : "" }

// Does the state need the user: the icon is in the urgent color then. Kill
// Switch blocks the internet in a pause and signed out too.
function urgent(vpn) {
  return ["noAnswer", "daemonDown", "noAccess"].indexOf(stateId(vpn)) !== -1 || !!vpn.blocked || !!vpn.notRouted
}

// What color the state has: "urgent", "safe" when the VPN is up and known to protect,
// or "" for neither.
function tone(vpn) {
  return urgent(vpn) ? "urgent" : vpn.connected && !vpn.protectionUnknown ? "safe" : ""
}

// Every line that the head can have under its title but a place, for a sample of its height.
var HEAD_LINES = ["state.notInstalled", "state.starting", "state.noAnswer", "state.daemonDown", "state.noAccess", "state.signedOut", "state.connecting",
  "state.paused", "state.pausedLeft", "state.connected", "state.disconnected", "state.blocked", "state.routingOff", "state.routingOffNoFirewall", "state.settingsUnread",
  "hero.connectingTo"]

function stateText(vpn, tr) {
  var id = stateId(vpn)
  if (id === "paused" && vpn.status.pauseLeft >= 0) return tr.t("state.pausedLeft", clock(vpn.status.pauseLeft, tr))
  // Never "Secured" then.
  return tr.t(routingWarning(vpn) || (vpn.protectionUnknown ? "state.settingsUnread" : "state." + id))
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

// The line under "NordVPN": a small flag (`lead`) and where you are, or the
// state. `named` is a longer way to begin it, { via, lead }, and `texts` are the text
// and shorter forms of it.
// Double VPN's server is "United Kingdom - Netherlands #10" and the status names
// the exit; the lead shows both flags then.
function heroLine(vpn, pendingTarget, tr) {
  var s = vpn.status
  // A connect of the panel's while connected (a switch) says where it goes.
  if (vpn.connecting && pendingTarget) {
    var texts = bareNames(pendingTarget, tr).map(function(name) { return tr.t("hero.connectingTo", name) })
    return { lead: targetFlag(pendingTarget), text: texts[0], texts: texts }
  }
  if (vpn.connected && s.country !== "") {
    var c = Catalog.findCountryByName(vpn.catalog, s.country)
    var flag = c ? Catalog.flag(c.code) : ""
    var entry = Catalog.findCountryByName(vpn.catalog, Target.entryOf(s))
    // The flag names the country, so only the city follows it (the tooltip keeps the country).
    var text = flag !== "" && s.city !== "" ? s.city : placeName(vpn, tr)
    var number = /#(\d+)$/.exec(s.server)
    if (number) text += " · " + serverNumber(number[1])
    // The way in stands first, where there is room for all of it (`named`): "Fastest
    // server ›", or a group's, before where it landed. For Double VPN it is the entry
    // with its name, and without the room its flag. The arrow is the one of the text,
    // which turns it around in a language that is read from the right: flags and Latin
    // names alone would stand from left to right there.
    var both = entry && flag !== ""
    var via = both ? null : Target.viaTarget(vpn)
    function before(sign, name) { return tr.t("placeInGroup", sign + " " + name, "").trim() }
    var line = { lead: both ? tr.t("placeInGroup", Catalog.flag(entry.code), flag) : flag, text: text }
    if (both) line.named = { via: before(Catalog.flag(entry.code), countryName(entry.code, entry.name, tr)), lead: flag }
    else if (via) line.named = { via: before(targetFlag(via), targetLabel(via, tr)), lead: flag }
    return line
  }
  var state = { lead: "", text: stateText(vpn, tr) }
  // "Kill Switch is blocking the internet" has no room beside Update in some languages.
  if (stateId(vpn) === "blocked") state.texts = [state.text, tr.t("state.disconnected")]
  return state
}

// What the panel says over the map, or null for nothing: the last action's error,
// else what a change of a setting still needs, else NordVPN's warning about one.
//   { of, title, text, urgent, page }
//   of     the property of the service that holds it, for its close button
//   title  what did not work, by the command, since NordVPN's reasons are many;
//          for the others the name of the setting
//   page   NordVPN's page for it (Cli.errorPage), or null
function notice(vpn, tr) {
  function note(of, setting, text, urgent) { return { of: of, title: tr.t(setting), text: tr.t(text), urgent: urgent, page: null } }
  if (vpn.lastError) {
    var command = ["connect", "disconnect", "pause", "logout"].indexOf(vpn.lastErrorOf) !== -1 ? vpn.lastErrorOf : "setting"
    // After no answer NordVPN may still do it. Restore can work in part.
    var title = vpn.lastError === "signin.timeout" ? "state.noAnswer" : vpn.lastErrorOf === "defaults" ? "defaults.title" : "error." + command
    return { of: "lastError", title: tr.t(title), text: errorText(vpn.lastError, tr), urgent: true, page: Cli.errorPage(vpn.lastError) }
  }
  if (vpn.routingNote && vpn.connected) return note("routingNote", "setting.routing", "setting.routing.reconnect", false)
  if (vpn.restartNote) return note("restartNote", "setting.fwmark", "setting.fwmark.restart", false)
  return vpn.subnetNote ? note("subnetNote", "setting.allowlist", "setting.allowlist-subnet.large", true) : null
}

// What a search says when only another protocol has what it looks for: the
// server group of the target, or the one server.
function notWith(target, protocol, tr) {
  var group = Target.groupLostWith(protocol, target)
  return tr.t("search.noneWith", group !== "" ? Catalog.groupLabel(group) : targetLabel(target, tr), PROTOCOL_LABELS[protocol].full)
}

// The question before a new protocol while the VPN is up or paused. `lost` is
// the server group or the server that protocol does not have (Press.lostWith).
function protocolQuestion(protocol, lost, tr) {
  return lost ? tr.t(lost.server ? "protocol.confirmServer" : "protocol.confirmWithout", lost.name, PROTOCOL_LABELS[protocol].full) : tr.t("protocol.confirm")
}

// The buttons under the map, as ids, for the state.
//   off          quick                 connect to the fastest server
//   connecting   cancel
//   connected    reconnect, pause, disconnect   pause opens the lengths
//   paused       resume, disconnect
//   signed out, or nobody knows how the VPN is   none
function mainActions(vpn) {
  var id = stateId(vpn)
  if (id === "connecting") return ["cancel"]
  if (id === "connected") return ["reconnect", "pause", "disconnect"]
  if (id === "paused") return ["resume", "disconnect"]
  return id === "disconnected" || id === "blocked" ? ["quick"] : []
}

var MAIN_ICONS = { quick: Catalog.QUICK, reconnect: "\u{F0450}", cancel: "\u{F0156}", pause: "\u{F03E4}", disconnect: "\u{F0425}", resume: "\u{F040A}" }

// One button of mainActions: its text, its glyph, and whether it is the
// state's main one, drawn filled.
function mainAction(id, tr) {
  if (Cli.PAUSES.indexOf(id) !== -1) return { text: tr.t("pause." + id), icon: "", primary: false }
  return { text: tr.t("main." + id), icon: MAIN_ICONS[id] || "", primary: id === "quick" || id === "resume" }
}

// Every line that can stand over the buttons, for a sample of its height.
var CAPTIONS = ["quick.title", "main.ip", "main.connectingHelp", "main.cancelWaits", "main.pausedHelp", "main.resumeTo", "main.pauseHow", "setting.reconnect",
  "state.blocked", "state.routingOff", "state.routingOffNoFirewall", "state.settingsUnread"]

// The line over the buttons. Over Quick connect it says where that goes, as
// NordVPN's app does over its button. In a pause that began before the panel did,
// NordVPN does not say what was paused, so it names where Resume now goes
// (`resumeTarget`). What is wrong comes first: a Kill Switch or a routing that
// blocks, as last read, then that a new setting waits for a reconnect, whose
// button is right under it (in a pause Resume now, which does it too), and then
// that the settings cannot be read.
//
//   { texts, tone }
//   texts  its forms, the whole one first: a place can be too long for it
//   tone   "urgent" when the VPN protects nothing, "bright" when a change waits for the
//          button under it, or ""
function mainCaptions(vpn, pauseOpen, tr, resumeTarget) {
  var key = captionKey(vpn, pauseOpen)
  return {
    texts: key === "main.resumeTo" ? targetNames(resumeTarget, tr).map(function(name) { return tr.t(key, name) })
      : [key === "" ? "" : key === "main.ip" ? tr.t(key, vpn.status.ip) : tr.t(key)],
    tone: key !== "" && key === routingWarning(vpn) ? "urgent" : key === "setting.reconnect" ? "bright" : ""
  }
}

function captionKey(vpn, pauseOpen) {
  var id = stateId(vpn)
  var reconnect = vpn.reconnectNote ? "setting.reconnect" : ""
  if (id === "connecting") return vpn.cancelWaits ? "main.cancelWaits" : "main.connectingHelp"
  if (id === "connected") return pauseOpen ? "main.pauseHow" : routingWarning(vpn) || reconnect || settingsWarning(vpn) || (vpn.status.ip !== "" ? "main.ip" : "")
  // The head says how long the pause is; with Kill Switch on nothing gets out until then.
  if (id === "paused") return vpn.blocked ? "state.blocked" : reconnect || settingsWarning(vpn) || (vpn.lastConnected ? "main.pausedHelp" : "main.resumeTo")
  return id === "disconnected" || id === "blocked" ? settingsWarning(vpn) || "quick.title" : ""
}

// The numbers: uptime, traffic and load, "—" while there is no connection,
// so the card looks the same in every state. `meter` is the load as a
// fraction, 0 while unknown.
function stats(vpn, tr) {
  var s = vpn.status
  var live = vpn.connected || vpn.paused
  return [
    { label: tr.t("stat.uptime"), value: live && s.uptime >= 0 ? clock(s.uptime, tr) : "—" },
    { label: tr.t("stat.down"), value: live && s.received ? size(s.received, tr) : "—" },
    { label: tr.t("stat.up"), value: live && s.sent ? size(s.sent, tr) : "—" },
    { label: tr.t("stat.load"), value: live && vpn.serverLoad >= 0 ? tr.t("stat.loadValue", tr.num(vpn.serverLoad)) : "—", meter: live && vpn.serverLoad >= 0 ? vpn.serverLoad / 100 : 0 }
  ]
}

function tooltip(vpn, tr) {
  var id = stateId(vpn)
  var unread = ["connected", "paused", "disconnected", "blocked"].indexOf(id) !== -1 && vpn.settingsUnread ? "\n" + tr.t(settingsWarning(vpn)) : ""
  if (id !== "connected") return stateText(vpn, tr) + (vpn.blocked && id !== "blocked" ? "\n" + tr.t("state.blocked") : "") + unread
  return tr.t("tooltip.connected", connectionName(vpn, tr))
    + (vpn.notRouted ? "\n" + tr.t(routingWarning(vpn)) : "") + unread + connectionDetails(vpn, tr)
}

// The lines under the name of the connection in the tooltips: the host name of
// the server, and the encryption that this connection has on top. It has what
// was set when it was made, not what Settings says now.
function connectionDetails(vpn, tr) {
  var s = vpn.status
  return [s.host, s.postQuantum ? tr.t("setting.post-quantum") : "", s.ech ? tr.t("setting.ech") : ""]
    .map(function(line) { return line !== "" ? "\n" + line : "" }).join("")
}

// The whole connection in names, for the tooltips: "Fastest server › Warsaw,
// Poland", "Double VPN · Sweden › Amsterdam, Netherlands".
function connectionName(vpn, tr) {
  var via = Target.viaTarget(vpn)
  var place = placeName(vpn, tr) || vpn.status.server
  var entry = Catalog.findCountryByName(vpn.catalog, Target.entryOf(vpn.status))
  if (entry) return (via ? targetLabel(via, tr) + " · " : "") + wayTo(countryName(entry.code, entry.name, tr), place, tr)
  return via ? tr.t("placeInGroup", targetLabel(via, tr), place) : place
}

// The setup tile's line: what is wrong and what the installer does about it,
// or "" when nothing needs setting up.
function setupHelp(vpn, tr) {
  var id = stateId(vpn)
  return ["notInstalled", "daemonDown", "noAccess"].indexOf(id) !== -1 ? tr.t("setup." + id) : ""
}

// The line under the map while NordVPN does not answer, or "": what it means
// and what to do. Setup would not help: the service does run.
function noAnswerHelp(vpn, tr) {
  return stateId(vpn) === "noAnswer" ? tr.t("state.noAnswerHelp") : ""
}

// An error (Service.lastError): a key of this panel's texts
// ("signin.timeout") in the user's language, else the client's own words as
// they are: Omarchy's t() gives back what is no key.
function errorText(error, tr) {
  return tr.t(String(error || ""))
}

// "UDP|TCP", as NordVPN writes it, is "TCP+UDP" here.
function portProtocols(value) { return value === "UDP|TCP" ? "TCP+UDP" : value }

// The keys that work now, one line. `instead` gives another hint for a key where
// the cursor is, or "" for none (rowHints). `tabKeys` are the keys that change the
// tab there, Alt with a digit when it is left out.
function keyHints(view, tr, instead, tabKeys) {
  var text = tr.t("keys." + view, tabKeys || "Alt+1–4")
  // Keep the catalog's right-to-left mark outside the pairs, so it
  // still sets the reading direction of the whole line.
  var direction = text.charAt(0) === "\u200F" ? "\u200F" : ""
  return direction + text.slice(direction.length).split(" · ").map(function(hint) {
    for (var key in instead || {}) if (hint.replace(/[\u2066-\u2069]/g, "").indexOf(key + " ") === 0) return instead[key]
    return hint
  }).filter(function(hint) { return hint !== "" }).map(function(hint) {
    return "\u2068" + hint + "\u2069"
  }).join(" · ")
}

// What the arrow does on a row that opens, also on one under an open row, else on
// an open row and what stands under it. It is turned around where one reads from
// the right. The fastest server has no star, and Delete takes out only what is in a
// list of its own (`list`), so not a city under a favorite.
function rowHints(row, rightToLeft, tr) {
  if (!row || row.type === "header") return {}
  var hints = {}
  if (row.expandable && !row.expanded) hints["↑↓"] = tr.t("keys.open", rightToLeft ? "←" : "→")
  else if (row.expanded || row.depth > 0) hints["↑↓"] = tr.t("keys.close", rightToLeft ? "→" : "←")
  if (row.type === "quick") hints["Ctrl+S"] = ""
  if (!row.list) hints["Delete"] = ""
  return hints
}
