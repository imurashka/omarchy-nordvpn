.pragma library

// What the nordvpn CLI prints, parsed, and what the panel asks it to do,
// checked. Nothing here runs a process or touches QML, so tests/ can load
// it in node.

var MAX_TEXT = 200
// NordVPN's longest reason has 206 characters and the names of two settings.
var MAX_REASON = 400
var MAX_NAME = 80

function stripAnsi(text) {
  return String(text || "").replace(/\u001b\[[0-9;]*[A-Za-z]/g, "")
}

// Keeps untrusted text short and free of control characters before the
// panel shows it.
function clean(text, max) {
  var s = stripAnsi(text).replace(/[\u0000-\u001f\u007f]/g, " ").trim()
  var limit = max || MAX_TEXT
  return s.length > limit ? s.slice(0, limit) : s
}

// "Key: value" lines, as `nordvpn status` and `nordvpn settings` print them.
function parseKeyValues(text) {
  var out = {}
  var lines = stripAnsi(text).split(/\r?\n/)
  for (var i = 0; i < lines.length && i < 200; i++) {
    var line = lines[i]
    var at = line.indexOf(":")
    if (at <= 0) continue
    var key = line.slice(0, at).trim()
    if (key === "" || key.length > 60) continue
    out[key] = clean(line.slice(at + 1))
  }
  return out
}

function isEnabled(value) {
  return /^(enabled|on|true)$/i.test(String(value || "").trim())
}

// "1 hour 5 minutes 3 seconds", the durafmt text `nordvpn status` prints
// after Uptime.
function parseUptime(text) {
  var units = { year: 31536000, week: 604800, day: 86400, hour: 3600, minute: 60, second: 1 }
  var total = 0
  var found = false
  var re = /(\d+)\s*(year|week|day|hour|minute|second)s?\b/gi
  var m
  while ((m = re.exec(String(text || ""))) !== null) {
    total += parseInt(m[1], 10) * units[m[2].toLowerCase()]
    found = true
  }
  return found ? total : -1
}

// "04:59" or "01:02:03", the clock `nordvpn status` prints after
// "Pause time left".
function parseClock(text) {
  var parts = String(text || "").trim().split(":")
  if (parts.length < 2 || parts.length > 3) return -1
  var total = 0
  for (var i = 0; i < parts.length; i++) {
    if (!/^\d{1,3}$/.test(parts[i])) return -1
    total = total * 60 + parseInt(parts[i], 10)
  }
  return total
}

// The four words `nordvpn status` has for the state.
var STATES = ["connected", "connecting", "paused", "disconnected"]

// `known` is false for a text with no state, or with a word that is new here:
// the state is "unknown" then, never "disconnected".
function parseStatus(text) {
  var kv = parseKeyValues(text)
  var raw = String(kv["Status"] || "").toLowerCase()
  var known = STATES.indexOf(raw) !== -1
  var transfer = String(kv["Transfer"] || "")
  var tm = /^(.+?) received, (.+?) sent$/.exec(transfer)
  return {
    known: known,
    state: known ? raw : "unknown",
    server: clean(kv["Server"] || "", MAX_NAME),
    host: clean(kv["Hostname"] || "", MAX_NAME),
    ip: clean(kv["IP"] || "", 64),
    country: clean(kv["Country"] || "", MAX_NAME),
    city: clean(kv["City"] || "", MAX_NAME),
    group: clean(kv["Group"] || "", MAX_NAME),
    // Of the tunnel that is up: a new setting waits for the next connect.
    protocol: protocolValue(kv["Protocol"]),
    postQuantum: isEnabled(kv["Post-quantum VPN"]),
    ech: isEnabled(kv["ECH"]),
    received: tm ? clean(tm[1], 30) : "",
    sent: tm ? clean(tm[2], 30) : "",
    uptime: kv["Uptime"] !== undefined ? parseUptime(kv["Uptime"]) : -1,
    pauseLeft: kv["Pause time left"] !== undefined ? parseClock(kv["Pause time left"]) : -1
  }
}

// Why a failed `nordvpn status` failed, from what the CLI printed (it prints
// these to stdout; stderr is read too): "daemon" when nordvpnd is not
// running, "access" when the user may not use its socket (not in the
// `nordvpn` group, or not logged in again since), else "". The texts are
// those of nordvpn-linux 6.2.1, cli/cli.go and cli/messages.go. "We couldn't
// reach System Daemon." is "": the client says it of any other failure, a
// frozen daemon first of all, which does run.
function statusProblem(text) {
  var s = stripAnsi(text)
  if (/couldn't find \S*nordvpnd\.sock|background service isn't running/i.test(s)) return "daemon"
  if (/permission denied|couldn't access \S*nordvpnd\.sock/i.test(s)) return "access"
  return ""
}

// A subnet of the allowlist that LAN discovery deletes. The daemon looks at the
// address only: a private or a link-local one, IPv4 as all of them
// (nordvpn-linux 6.2.1, daemon/rpc_set_lan_discovery.go).
var PRIVATE_SUBNET = /^(10|172\.(1[6-9]|2\d|3[01])|192\.168|169\.254)\./

// The lines under "Allowlisted ports:" and "Allowlisted subnets:".
//   ports    { from, to, protocols }, a single port with from === to, and
//            protocols ["UDP", "TCP"], ["UDP"] or ["TCP"]
//   subnets  as they were typed, which is how NordVPN removes them
function parseAllowlist(text) {
  var out = { ports: [], subnets: [] }
  linesOf(text).forEach(function(line) {
    var port = /^\s+(\d{1,5})(?:\s+-\s+(\d{1,5}))?\s+\((UDP\|TCP|UDP|TCP)\)\s*$/.exec(line)
    var subnet = /^\s+(\d{1,3}(?:\.\d{1,3}){3}\/\d{1,2})\s*$/.exec(line)
    if (port) out.ports.push({ from: Number(port[1]), to: Number(port[2] || port[1]), protocols: port[3].split("|") })
    else if (subnet) out.subnets.push(subnet[1])
  })
  return out
}

function parseSettings(text) {
  var kv = parseKeyValues(text)
  var allowlist = parseAllowlist(text)
  return {
    known: kv["Protocol"] !== undefined,
    protocol: protocolValue(kv["Protocol"]),
    killSwitch: isEnabled(kv["Kill Switch"]),
    // Kill Switch works only with it on.
    firewall: kv["Firewall"] === undefined || isEnabled(kv["Firewall"]),
    // "0xe1f1", or "" without the line. A new one is here before the daemon uses it.
    firewallMark: /^0x[0-9a-f]{1,8}$/.test(kv["Firewall Mark"] || "") ? kv["Firewall Mark"] : "",
    // Off, a connected VPN carries nothing, so only a line that says so counts.
    routing: kv["Routing"] === undefined || isEnabled(kv["Routing"]),
    arpIgnore: isEnabled(kv["ARP Ignore"]),
    // null without the line: NordVPN prints it with NordWhisper only.
    ech: kv["ECH"] === undefined ? null : isEnabled(kv["ECH"]),
    autoConnect: isEnabled(kv["Auto-connect"]),
    lanDiscovery: isEnabled(kv["LAN Discovery"]),
    protection: isEnabled(kv["Real-time protection"]),
    postQuantum: isEnabled(kv["Post-quantum VPN"]),
    notify: isEnabled(kv["Notify"]),
    tray: isEnabled(kv["Tray"]),
    analytics: isEnabled(kv["User Consent"]),
    // "enabled", "disabled", "undefined" (not asked yet), or "" without the line.
    consent: kv["User Consent"] || "",
    // DNS servers of the user's own, in their order: "1.1.1.1, 8.8.8.8", else "disabled".
    dns: (kv["DNS"] || "").split(/,\s*/).filter(function(s) { return /^\d{1,3}(\.\d{1,3}){3}$/.test(s) }),
    allowedPorts: allowlist.ports,
    allowedSubnets: allowlist.subnets
  }
}

// The value `nordvpn set protocol` takes, from the display name
// `nordvpn settings` prints ("NordLynx", "OpenVPN (UDP)", "NordWhisper").
function protocolValue(display) {
  var s = String(display || "").toLowerCase()
  if (s.indexOf("lynx") !== -1) return "nordlynx"
  if (s.indexOf("whisper") !== -1) return "nordwhisper"
  if (s.indexOf("openvpn") !== -1 && s.indexOf("tcp") !== -1) return "openvpn_tcp"
  if (s.indexOf("openvpn") !== -1) return "openvpn_udp"
  return ""
}

// `nordvpn account`: logged in when it prints the account block. `details` are
// the lines that have a row on the page Account details, by the id of the row;
// "" for a line that is not there. The links to the terms are Service.legalUrls.
function parseAccount(text, exitCode) {
  var plain = stripAnsi(text)
  if (/not logged in/i.test(plain)) return { loggedIn: false, email: "", subscription: "", details: {} }
  if (exitCode !== 0 || !/Account information/i.test(plain)) return { loggedIn: null, email: "", subscription: "", details: {} }
  var kv = parseKeyValues(plain)
  function line(key) { return clean(kv[key] || "", 80) }
  return {
    loggedIn: true, email: kv["Email address"] || "", subscription: line("Subscription"),
    details: {
      "account-created": line("Account created"),
      "dedicated-ip": line("Dedicated IP"),
      "dedicated-server": line("Dedicated Server"),
      mfa: line("Multi-factor authentication (MFA)")
    }
  }
}

// One name per line, as `nordvpn groups` and `nordvpn countries` print them
// when not on a terminal.
function parseList(text) {
  var out = []
  var lines = stripAnsi(text).split(/[\r\n\t,]+/)
  for (var i = 0; i < lines.length && out.length < 500; i++) {
    var s = lines[i].trim()
    if (/^[A-Za-z][A-Za-z0-9_'.-]{0,79}$/.test(s) && out.indexOf(s) === -1) out.push(s)
  }
  return out
}

// The lines of an answer. None is so long that a search in it stops the shell:
// some of them take the square of its length.
function linesOf(text) {
  return stripAnsi(text).split(/\r?\n/).map(function(line) { return line.slice(0, 1000) })
}

function firstLine(text) {
  var lines = linesOf(text)
  for (var i = 0; i < lines.length; i++) {
    var s = clean(lines[i])
    if (s !== "") return s
  }
  return ""
}

// What NordVPN says after a reason and is none itself: where to ask for help,
// and two offers of a dedicated server.
var ASIDES = /(If the issue persists,|Enjoy your own IP with|Use it with port forwarding)[^.]*\.\s*/g

// Why a command failed, in NordVPN's words: the first line that tells it. A
// connect prints "Connecting to Poland #1281 (pl1281.nordvpn.com)" before
// it. No link comes through: those for a subscription hold a pass for the
// user's Nord Account.
function reason(text) {
  var lines = linesOf(text)
  for (var i = 0; i < lines.length; i++) {
    if (/^\s*Connecting to /.test(lines[i]) && !/already in progress/i.test(lines[i])) continue
    var s = lines[i].replace(/\S+:\/\/\S*/g, "").trim().replace(/\s*:$/, ".")
    s = clean(s.replace(ASIDES, ""), MAX_REASON)
    if (s !== "") return s
  }
  return ""
}

// NordVPN's page for an error: where its app sends the user
// after it. The fixed public addresses of the app (nordvpn-linux 6.2.1,
// gui/lib/internal/urls.dart) without its campaign names, never one that a
// command printed: those can hold a pass for the user's Nord Account.
var DEDICATED_IP_URL = "https://my.nordaccount.com/plans/dedicated-ip/"
var ERROR_PAGES = [
  { error: /too many connection attempts/i, label: "errorPage.guide", url: "https://support.nordvpn.com/hc/en-us/articles/47181405478417" },
  { error: /^pause\.failed$|couldn[’']t connect you to the VPN|having trouble reaching our servers/i, label: "errorPage.support", url: "https://support.nordvpn.com/" },
  // After the purchase NordVPN's nordvpn:// handler tells its client.
  { error: /account has expired/i, label: "errorPage.renew", url: "https://my.nordaccount.com/plans/?product_group=nordvpn&login_target=nordvpn&redirect_uri=nordvpn://claim-online-purchase" },
  { error: /don[’']t have a dedicated IP subscription/i, label: "errorPage.dedicatedIp", url: DEDICATED_IP_URL },
  { error: /select the preferred server location for your dedicated IP/i, label: "errorPage.location", url: DEDICATED_IP_URL }
]

// { label, url } for an error (Service.lastError), `label` a key of this
// panel's texts, or null.
function errorPage(error) {
  return ERROR_PAGES.filter(function(p) { return p.error.test(String(error || "")) })[0] || null
}

// The status poll's interval in milliseconds: every second while the panel
// is open, so uptime and transfer move; every 1.5 s while a connect or
// disconnect runs; otherwise the widget's `refreshIntervalSec` setting,
// 3 to 600 seconds, 10 when it is unset or not a number. In a pause
// (`pauseLeft`, its seconds, else -1) not later than 2 s before its end, and
// then every 1.5 s: only the moment of the end tells how it ended (Pause.js).
function pollInterval(panelOpen, busy, setting, pauseLeft) {
  if (panelOpen) return 1000
  if (busy) return 1500
  var n = parseInt(String(setting === undefined || setting === null ? 10 : setting), 10)
  var ms = (isFinite(n) ? Math.max(3, Math.min(600, n)) : 10) * 1000
  return pauseLeft >= 0 ? Math.min(ms, Math.max(1500, (pauseLeft - 2) * 1000)) : ms
}

// How long the polls leave `nordvpn account` alone after it has failed `fails`
// times in a row, in milliseconds. NordVPN's daemon keeps a good answer for a
// minute and a failed one not at all, so each question goes to Nord's API. The
// daemon's own tries wait up to 10 s after each of the first three failures and
// up to a minute then (nordvpn-linux 6.2.1, network/exponentialbackoff.go).
function accountWait(fails) { return fails > 3 ? 60000 : 10000 }

// The switches of `nordvpn set`, by the name the CLI takes, and the field of
// parseSettings that holds each.
var OPTIONS = {
  "killswitch": "killSwitch",
  "autoconnect": "autoConnect",
  "lan-discovery": "lanDiscovery",
  "protection": "protection",
  "post-quantum": "postQuantum",
  "firewall": "firewall",
  "routing": "routing",
  "arp-ignore": "arpIgnore",
  "ech": "ech",
  "notify": "notify",
  "tray": "tray",
  "analytics": "analytics"
}
var PROTOCOLS = ["nordlynx", "openvpn_udp", "openvpn_tcp", "nordwhisper"]
var PAUSES = ["5m", "15m", "30m", "1h", "24h"]

function optionOn(settings, name) {
  var field = OPTIONS.hasOwnProperty(name) ? OPTIONS[name] : ""
  return field !== "" && !!settings && settings[field] === true
}

// Does NordVPN delete something of the user's when this switch goes on? Its
// daemon does it without a question; its app asks first, and so does the panel.
function deletesOwn(settings, name) {
  if (optionOn(settings, name)) return false
  return (name === "protection" && settings.dns.length > 0)
    || (name === "lan-discovery" && settings.allowedSubnets.some(function(s) { return PRIVATE_SUBNET.test(s) }))
}

// The arguments after `nordvpn` for a change the panel or its IPC asks for,
// or null for any value the CLI must not get.
function optionArgs(name, enabled) {
  return OPTIONS.hasOwnProperty(name) ? ["set", name, enabled ? "on" : "off"] : null
}

function protocolArgs(value) {
  return PROTOCOLS.indexOf(value) !== -1 ? ["set", "protocol", value] : null
}

// A firewall mark as NordVPN prints it ("0xe1f1"), from what was typed, or ""
// for no mark. NordVPN's app asks for the 0x too: the client reads "4660" as
// 0x4660, which is no 4660. The client cannot set zero.
function firewallMark(text) {
  var m = /^0x0*([1-9a-f][0-9a-f]{0,7})$/.exec(String(text || "").trim().replace(/[A-F]/g, function(c) { return c.toLowerCase() }))
  return m ? "0x" + m[1] : ""
}
function firewallMarkArgs(text) {
  var mark = firewallMark(text)
  return mark !== "" ? ["set", "fwmark", mark] : null
}

// The DNS servers of the user's own. The client takes the whole list each time,
// three at most, and the same one twice, which the panel shows once.
var MAX_DNS = 3
function distinct(list) {
  return list.filter(function(value, index) { return list.indexOf(value) === index })
}

// What was typed as one more server for `servers`, by the rule of NordVPN's app
// (gui/lib/constants.dart, ipv4Regex): { value }, or { error }, a key of texts/.
function newDnsServer(text, servers) {
  var s = String(text || "").trim()
  if (!/^(25[0-5]|2[0-4]\d|1\d\d|[1-9]?\d)(\.(25[0-5]|2[0-4]\d|1\d\d|[1-9]?\d)){3}$/.test(s)) return { error: "setting.dns-add.invalid" }
  return servers.indexOf(s) !== -1 ? { error: "setting.dns-add.duplicate" } : { value: s }
}

// A server of the user's own that answers nothing while the VPN is up: NordVPN's
// firewall drops port 53 to private and link-local addresses, unless that port is
// on the allowlist (nordvpn-linux 6.2.1, daemon/firewall/nft/nft.go).
function dnsBlocked(server, settings) {
  return settings.firewall && PRIVATE_SUBNET.test(server)
    && !settings.allowedPorts.some(function(p) { return p.from <= 53 && p.to >= 53 })
}

// The command for a change of the list: { add } or { remove }, one server, or
// { clear: true }. null when there is nothing to change or no room.
function dnsArgs(servers, change) {
  var list = distinct(servers)
  if (change.add) {
    if (list.length >= MAX_DNS || newDnsServer(change.add, list).error) return null
    list.push(change.add)
  } else if (change.clear) list = []
  else list = list.filter(function(s) { return s !== change.remove })
  if (list.length === distinct(servers).length) return null
  return ["set", "dns"].concat(list.length > 0 ? list : ["off"])
}

// The allowlist: ports and subnets that go past the VPN. Ports are one value,
// "53/UDP|TCP" or "3000-3010/TCP"; the protocols are written as NordVPN does.
var PORT_PROTOCOLS = ["UDP|TCP", "TCP", "UDP"]
function portsValue(ports) {
  return ports.from + (ports.to > ports.from ? "-" + ports.to : "") + "/" + ports.protocols.join("|")
}
function portsOf(value) {
  var m = /^(\d{1,5})(?:-(\d{1,5}))?\/(UDP\|TCP|UDP|TCP)$/.exec(value)
  return m ? { from: Number(m[1]), to: Number(m[2] || m[1]), protocols: m[3].split("|") } : null
}

// The protocols that some of these ports still lack on the list. NordVPN keeps
// single ports and prints no port twice, so counting them is enough.
function missingProtocols(ports, list) {
  return ports.protocols.filter(function(protocol) {
    var there = 0
    list.forEach(function(p) {
      if (p.protocols.indexOf(protocol) !== -1) there += Math.max(0, Math.min(p.to, ports.to) - Math.max(p.from, ports.from) + 1)
    })
    return there < ports.to - ports.from + 1
  })
}

// What was typed as a port or a range ("53", "3000-3010") for the ports of the
// list, by the rules of NordVPN's app (gui/lib/settings/allow_list): { value },
// or { error }, a key of texts/.
function newPorts(text, protocols, list) {
  var m = /^(\d{1,5})(?:\s*[-\u2013]\s*(\d{1,5}))?$/.exec(String(text || "").trim())
  var from = m ? Number(m[1]) : 0, to = m ? Number(m[2] || m[1]) : 0
  if (from < 1 || to < 1 || from > 65535 || to > 65535) return { error: "setting.allowlist-port.invalid" }
  if (from > to) return { error: "setting.allowlist-port.order" }
  var ports = { from: from, to: to, protocols: protocols.split("|") }
  return missingProtocols(ports, list).length === 0 ? { error: "setting.allowlist.duplicate" } : { value: portsValue(ports) }
}

// { ip, size } of "192.0.2.0/24", the address as a number, or null.
function subnetOf(text) {
  var m = /^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})\/(\d{1,2})$/.exec(text)
  if (!m || /(^|[.\/])0\d/.test(text) || Number(m[5]) > 32) return null
  var ip = 0
  for (var i = 1; i < 5; i++) {
    if (Number(m[i]) > 255) return null
    ip = ip * 256 + Number(m[i])
  }
  return { ip: ip, size: Number(m[5]) }
}
// Is the subnet `inner` a part of `outer`, or the same?
function holds(outer, inner) {
  if (!outer || !inner || outer.size > inner.size) return false
  var span = Math.pow(2, 32 - outer.size)
  return Math.floor(outer.ip / span) === Math.floor(inner.ip / span)
}

// What was typed as one more subnet, as newPorts. One inside a subnet of the
// list is on it already.
function newSubnet(text, list) {
  var s = String(text || "").trim()
  var subnet = subnetOf(s)
  if (!subnet) return { error: "setting.allowlist-subnet.invalid" }
  return list.some(function(o) { return holds(subnetOf(o), subnet) }) ? { error: "setting.allowlist.duplicate" } : { value: s }
}

// The subnets of the list inside a new one, which NordVPN deletes.
function coveredSubnets(value, list) {
  var subnet = subnetOf(value)
  return distinct(list).filter(function(o) { return holds(subnet, subnetOf(o)) })
}

// The first and the last address of a subnet that NordVPN calls too large, /8
// or wider ("11.0.0.0 - 11.255.255.255"), or "" for a smaller one.
function largeRange(value) {
  var subnet = subnetOf(value)
  if (!subnet || subnet.size > 8) return ""
  var span = Math.pow(2, 8 - subnet.size)
  var first = Math.floor(Math.floor(subnet.ip / Math.pow(2, 24)) / span) * span
  return first + ".0.0.0 - " + (first + span - 1) + ".255.255.255"
}

// LAN discovery refuses these, as it deletes them when it goes on.
function isPrivateSubnet(value) { return PRIVATE_SUBNET.test(value) }

// The command for one change of the allowlist: { add } or { remove }, with
// `kind` "port" or "subnet", or { clear: true }. `told` are the subnets that
// the user knows an { add } deletes. null when there is nothing to change, or
// when it would delete another one.
function allowlistArgs(settings, change) {
  if (change.clear) return ["allowlist", "remove", "all"]
  var value = change.add || change.remove
  var head = ["allowlist", change.add ? "add" : "remove"]
  if (change.kind === "subnet") {
    if (!subnetOf(value)) return null
    if (change.add && coveredSubnets(value, settings.allowedSubnets).some(function(s) { return (change.told || []).indexOf(s) === -1 })) return null
    if (change.remove && settings.allowedSubnets.indexOf(value) === -1) return null
    return head.concat("subnet", value)
  }
  var ports = portsOf(value)
  if (!ports) return null
  var protocols = ports.protocols
  if (change.add) {
    // `add port` for both is refused when the list has one of them, and does
    // not add the other.
    protocols = missingProtocols(ports, settings.allowedPorts)
    if (protocols.length === 0) return null
  } else if (!settings.allowedPorts.some(function(p) {
    return p.from <= ports.to && p.to >= ports.from && p.protocols.some(function(name) { return protocols.indexOf(name) !== -1 })
  })) return null
  head = head.concat(ports.to > ports.from ? ["ports", String(ports.from), String(ports.to)] : ["port", String(ports.from)])
  return protocols.length > 1 ? head : head.concat("protocol", protocols[0])
}

// Is the entry of an { add } (dnsArgs, allowlistArgs) on the list "dns" or
// "allowlist" already?
function hasEntry(settings, list, change) {
  if (list === "dns") return settings.dns.indexOf(change.add) !== -1
  if (change.kind === "subnet") return settings.allowedSubnets.some(function(s) { return holds(subnetOf(s), subnetOf(change.add)) })
  var ports = portsOf(change.add)
  return !!ports && missingProtocols(ports, settings.allowedPorts).length === 0
}

// One change of a list by the settings just read, or null when they were not:
// { args, input } to run, or { error }, "" when what was asked is so already.
function changeCommand(settings, list, change) {
  if (!settings) return { error: "signin.timeout" }
  // Real-time protection went on elsewhere: a server would turn it off, and
  // the user was not asked.
  var args = list !== "dns" ? allowlistArgs(settings, change) : change.add && settings.protection ? null : dnsArgs(settings.dns, change)
  if (!args) return { error: change.add && !hasEntry(settings, list, change) ? "list.changed" : "" }
  // NordVPN asks before a subnet deletes others. The user has said yes in
  // the panel; without that it is a no, so one that has come to the list
  // since the read stays.
  return { args: args, input: change.kind === "subnet" && change.add ? ((change.told || []).length > 0 ? "y\n" : "n\n") : "" }
}

function pauseArgs(duration) {
  return PAUSES.indexOf(duration) !== -1 ? ["pause", duration] : null
}

// What a finished `nordvpn connect`, `disconnect`, `pause`, `set`, `allowlist` or `logout`
// means for the panel: the error to show (NordVPN's words, or a key of this
// panel's texts), whether a connect got through, whether a `set` changed
// something and whether the VPN that is up needs a reconnect to use it, or
// NordVPN's service a restart, whether it warned of a very large subnet,
// whether settings and the account need reading again, and whether a logout
// left the access token valid.
function actionResult(args, exitCode, out, err) {
  var text = stripAnsi(out + " " + err)
  var isSet = args[0] === "set"
  var isLogout = args[0] === "logout"
  var isConnect = args[0] === "connect"
  // A second connect while one runs is refused with exit code 0, and a
  // cancelled one ends with 0 too. So does `set killswitch` with NordVPN's
  // firewall off: "Firewall must be enabled to use 'Kill Switch'."
  // And `set firewall off` with Kill Switch on, `set routing off` with Meshnet
  // on: "Firewall is currently used by Kill Switch. Disable it first."
  var inUse = isSet && /is currently used by/i.test(text)
  var refused = (isConnect && /already in progress/i.test(text)) || (isSet && /must be enabled to use/i.test(text)) || inUse
  // "LAN discovery is already set to ..." exits 1 in 6.2.1, and so does
  // "You're not logged in." on a logout: what was asked is so already.
  var already = isSet && /is already set to/i.test(text)
  var failed = refused || (exitCode !== 0 && !already && !(isLogout && /not logged in/i.test(text)))
  // NordVPN's app has a sentence of its own for this one, and every new user
  // can meet it: post-quantum encryption is on in a new installation.
  var postQuantum = isSet && args[1] === "protocol" && /not compatible with post-quantum encryption/i.test(text)
  var own = postQuantum ? "protocol.postQuantumOn" : inUse ? { firewall: "firewall.killSwitchOn", routing: "routing.meshnetOn" }[args[1]] : ""
  return {
    error: !failed ? "" : own || reason(err) || reason(out) || "nordvpn exited with " + exitCode,  // i18n: ignore
    landed: isConnect && !failed && !/canceled/i.test(text),
    changed: isSet && !failed && !already,
    needsReconnect: isSet && !failed && /reconnect to apply/i.test(text),
    needsRestart: isSet && !failed && /restart the daemon to apply/i.test(text),
    largeSubnet: args[0] === "allowlist" && !failed && /range may be unsafe/i.test(text),
    rereadSettings: isSet || args[0] === "allowlist",
    // Any command that says "not logged in" was signed out behind the panel's back.
    rereadAccount: isLogout || /not logged in/i.test(text),
    // After a token sign-in: "Your access token is still valid ..." (docs/nordvpn-cli.md).
    tokenStillValid: isLogout && !failed && /still valid/i.test(text)
  }
}

// The page `nordvpn login` prints after "Continue in the browser:", or ""
// unless it is https on nordvpn.com or nordaccount.com (or
// a subdomain), printable ASCII with no space, 1000 characters at most: it
// goes to xdg-open.
function loginUrl(text) {
  var m = /Continue in the browser:[ \t]*(\S+)/.exec(stripAnsi(text))
  var url = m ? m[1] : ""
  if (url.length > 1000 || /[^\x21-\x7e]/.test(url)) return ""
  return /(^|\.)(nordvpn|nordaccount)\.com$/i.test(httpsHost(url)) ? url : ""
}

// The host of an https address, or "". Letters, digits, dots and hyphens
// only: a browser reads a backslash as a slash, so "https://evil\.nordvpn.com"
// would open evil.
function httpsHost(url) {
  var m = /^https:\/\/([A-Za-z0-9.-]+)(?:[\/?#]|$)/i.exec(url)
  return m ? m[1] : ""
}

// NordVPN's analytics consent question: its first line or its prompt, in the
// words of 6.2 or of 6.1.1. Every `login` form asks it first while the consent
// is undefined.
function asksConsent(out) {
  return /choose whether to help improve NordVPN|Your choice: \[y\/n\]|We value your privacy|Do you allow us to collect/i.test(stripAnsi(out))
}

// The paste field's access token, checked before anything runs:
//   32-256 letters and digits   { token }
//   anything else               { error: "signin.notSecret" }
// So nothing but a token reaches the terminal of the login, where a line break
// or a Ctrl key would mean something.
function accessToken(text) {
  var s = String(text || "").trim()
  // The tokens of today are 64 hex characters; a longer or shorter token of letters and digits passes too.
  if (/^[A-Za-z0-9]{32,256}$/.test(s)) return { token: s }
  return { error: "signin.notSecret" }
}

// The login with an access token. With no token in its arguments NordVPN asks
// for it at a hidden prompt, which it does only in a terminal: script(1) of
// util-linux gives it one, whose echo is off from the start (-E never), keeps
// no record (/dev/null) and ends with the client's exit code (-e). It runs the
// command with $SHELL -c, so LOGIN_ENV names a plain shell. The spinner of the
// client would stand between its texts. The prompt does not end when its input
// does, so setpriv ends the login with the shell of the panel.
var TOKEN_LOGIN = ["setpriv", "--pdeathsig", "KILL", "script", "-qe", "-E", "never", "-c", "nordvpn login --token", "/dev/null"]
var LOGIN_ENV = { SHELL: "/bin/sh", DISABLE_TUI_LOADER: "1" }

// What the client prints only in a terminal and is no answer: its prompt, and
// that there is a newer NordVPN.
var TERMINAL_ASIDES = /^.*Enter access token:[ \r]*$|^NordVPN \S+ is available\.\r?$|^See what.s changed: .*$/gm

// The client waits for the token: its prompt is the last thing it printed.
function asksToken(out) {
  return /Enter access token: *$/.test(stripAnsi(out))
}

// What a running login needs, after each piece of what it prints; `waiting`:
// there is a pasted token that it has not got yet.
//   "consent"   it asks the consent question: stop it, never answer
//   "flood"     it prints without end: stop it
//   "token"     it asks for the token: write it, once
//   ""          nothing
function loginStep(out, waiting) {
  if (asksConsent(out)) return "consent"
  if (out.length > 20000) return "flood"
  return waiting && asksToken(out) ? "token" : ""
}

// What a finished `nordvpn login` or `login --token` means for the panel:
//   { consent: true }   it asked the consent question (re-read the settings, no error)
//   { signedIn: true }  signed in, or "You're already logged in." (read the account)
//   { url }             the page to open in the browser
//   { error }           a `signin.*` key (Labels.errorText) or the client's first line
// `secret` is the pasted token, "" for `login`.
function signinResult(exitCode, out, consentAsked, secret) {
  if (consentAsked) return { consent: true }
  var s = stripAnsi(out).replace(TERMINAL_ASIDES, "")
  if (/already logged in/i.test(s)) return { signedIn: true }
  if (secret) {
    // It says nothing and ends well when NordVPN's API has failed.
    if (exitCode === 0) return s.trim() !== "" ? { signedIn: true } : { error: "signin.timeout" }
    if (/access token is not valid|username or password is not correct|couldn[’']t log you in/i.test(s)) return { error: "signin.badToken" }
  } else {
    var url = exitCode === 0 ? loginUrl(s) : ""
    if (url !== "") return { url: url }
  }
  // The client writes a typographic apostrophe here, and a read can end in it.
  if (/you.{1,3}re offline/i.test(s)) return { error: "signin.offline" }
  // The client never repeats what was pasted; if one did, no part of it must
  // show, also where the line is cut.
  var line = secret && s.indexOf(secret) !== -1 ? "" : firstLine(s)
  return { error: line || "nordvpn exited with " + exitCode }  // i18n: ignore
}
