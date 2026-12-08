.pragma library

// What the nordvpn CLI prints, parsed, and what the panel asks it to do,
// checked. Nothing here runs a process or touches QML, so tests/ can load
// it in node.

var MAX_TEXT = 200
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

function parseStatus(text) {
  var kv = parseKeyValues(text)
  var raw = String(kv["Status"] || "").toLowerCase()
  var state = "disconnected"
  if (raw === "connected") state = "connected"
  else if (raw === "connecting") state = "connecting"
  else if (raw === "paused") state = "paused"
  var transfer = String(kv["Transfer"] || "")
  var tm = /^(.+?) received, (.+?) sent$/.exec(transfer)
  return {
    known: raw !== "",
    state: state,
    server: clean(kv["Server"] || "", MAX_NAME),
    ip: clean(kv["IP"] || "", 64),
    country: clean(kv["Country"] || "", MAX_NAME),
    city: clean(kv["City"] || "", MAX_NAME),
    group: clean(kv["Group"] || "", MAX_NAME),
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
// those of nordvpn-linux 6.1.1, cli/cli.go and cli/messages.go.
function statusProblem(text) {
  var s = stripAnsi(text)
  if (/couldn't reach system daemon|couldn't find \S*nordvpnd\.sock|background service isn't running/i.test(s)) return "daemon"
  if (/permission denied|couldn't access \S*nordvpnd\.sock/i.test(s)) return "access"
  return ""
}

function parseSettings(text) {
  var kv = parseKeyValues(text)
  return {
    known: kv["Protocol"] !== undefined,
    protocol: protocolValue(kv["Protocol"]),
    killSwitch: isEnabled(kv["Kill Switch"]),
    autoConnect: isEnabled(kv["Auto-connect"]),
    autoConnectCountry: clean(kv["Auto-connect country"] || "", MAX_NAME),
    autoConnectCity: clean(kv["Auto-connect city"] || "", MAX_NAME),
    autoConnectGroup: clean(kv["Auto-connect group"] || "", MAX_NAME),
    lanDiscovery: isEnabled(kv["LAN Discovery"]),
    protection: isEnabled(kv["Real-time protection"] || kv["Threat Protection Lite"]),
    postQuantum: isEnabled(kv["Post-quantum VPN"]),
    notify: isEnabled(kv["Notify"]),
    tray: isEnabled(kv["Tray"]),
    analytics: isEnabled(kv["User Consent"]),
    // "enabled", "disabled", "undefined" (not asked yet), or "" from a client without the line.
    consent: kv["User Consent"] || ""
  }
}

// The value `nordvpn set protocol` takes, from the display name
// `nordvpn settings` prints ("NordLynx", "OpenVPN UDP", "NordWhisper").
function protocolValue(display) {
  var s = String(display || "").toLowerCase()
  if (s.indexOf("lynx") !== -1) return "nordlynx"
  if (s.indexOf("whisper") !== -1) return "nordwhisper"
  if (s.indexOf("openvpn") !== -1 && s.indexOf("tcp") !== -1) return "openvpn_tcp"
  if (s.indexOf("openvpn") !== -1) return "openvpn_udp"
  return ""
}

// `nordvpn account`: logged in when it prints the account block. Only the
// subscription line is kept; the email stays out of the panel.
function parseAccount(text, exitCode) {
  var plain = stripAnsi(text)
  if (/not logged in/i.test(plain)) return { loggedIn: false, subscription: "" }
  if (exitCode !== 0 || !/Account information/i.test(plain)) return { loggedIn: null, subscription: "" }
  var kv = parseKeyValues(plain)
  var sub = clean(kv["Subscription"] || kv["VPN Service"] || "", 80)
  return { loggedIn: true, subscription: sub }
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

function firstLine(text) {
  var lines = stripAnsi(text).split(/\r?\n/)
  for (var i = 0; i < lines.length; i++) {
    var s = clean(lines[i])
    if (s !== "") return s
  }
  return ""
}

// The status poll's interval in milliseconds: every second while the panel
// is open, so uptime and transfer move; every 1.5 s while a connect or
// disconnect runs; otherwise the widget's `refreshIntervalSec` setting,
// 3 to 600 seconds, 10 when it is unset or not a number.
function pollInterval(panelOpen, busy, setting) {
  if (panelOpen) return 1000
  if (busy) return 1500
  var n = parseInt(String(setting === undefined || setting === null ? 10 : setting), 10)
  return (isFinite(n) ? Math.max(3, Math.min(600, n)) : 10) * 1000
}

// The switches of `nordvpn set`, by the name the CLI takes, and the field of
// parseSettings that holds each.
var OPTIONS = {
  "killswitch": "killSwitch",
  "autoconnect": "autoConnect",
  "lan-discovery": "lanDiscovery",
  "protection": "protection",
  "post-quantum": "postQuantum",
  "notify": "notify",
  "tray": "tray",
  "analytics": "analytics"
}
var PROTOCOLS = ["nordlynx", "openvpn_udp", "openvpn_tcp", "nordwhisper"]
var PAUSES = ["5m", "15m", "30m", "1h"]

function optionOn(settings, name) {
  var field = OPTIONS.hasOwnProperty(name) ? OPTIONS[name] : ""
  return field !== "" && !!settings && settings[field] === true
}

// The arguments after `nordvpn` for a change the panel or its IPC asks for,
// or null for any value the CLI must not get.
function optionArgs(name, enabled) {
  return OPTIONS.hasOwnProperty(name) ? ["set", name, enabled ? "on" : "off"] : null
}

function protocolArgs(value) {
  return PROTOCOLS.indexOf(value) !== -1 ? ["set", "protocol", value] : null
}

function pauseArgs(duration) {
  return PAUSES.indexOf(duration) !== -1 ? ["pause", duration] : null
}

// What a finished `nordvpn connect`, `pause`, `set` or `logout` means for
// the panel: the error to show, whether settings, groups and the account
// need reading again (the groups follow the protocol), and whether a logout
// left the access token valid.
function actionResult(args, exitCode, out, err) {
  var text = stripAnsi(out + " " + err)
  var isSet = args[0] === "set"
  var isLogout = args[0] === "logout"
  // "LAN discovery is already set to ..." exits 1 in 6.1.1, and so does
  // "You're not logged in." on a logout: what was asked is so already.
  var failed = exitCode !== 0 && !(isSet && /is already set to/i.test(text)) && !(isLogout && /not logged in/i.test(text))
  return {
    error: failed ? (firstLine(err) || firstLine(out) || "nordvpn exited with " + exitCode) : "",  // i18n: ignore
    rereadSettings: isSet,
    rereadGroups: isSet && args[1] === "protocol",
    // Any command that says "not logged in" was signed out behind the panel's back.
    rereadAccount: isLogout || /not logged in/i.test(text),
    // After a token sign-in: "Your access token is still valid ..." (docs/nordvpn-cli.md).
    tokenStillValid: isLogout && !failed && /still valid/i.test(text)
  }
}

// The page `nordvpn login` and `register` print after "Continue in the
// browser:", or "" unless it is https on nordvpn.com or nordaccount.com (or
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

// The first line of NordVPN's analytics consent question, which every
// `login` form and `register` ask first while the consent is undefined.
function isConsentLine(line) {
  return /We value your privacy|Do you allow us to collect/i.test(stripAnsi(line))
}

// What the paste field holds, checked before anything runs: the `nordvpn`
// arguments and the shape the caption names, or the key of what is wrong.
// Each value is an argument of its own, so a leading - is never a flag.
//   nordvpn://...exchange_token=...       { shape: "link", args: ["login", "--callback", <link>] }
//   https://nordaccount.com/...exchange_token=...   the browser's success page:
//                                         the same, as the Continue link it offers
//   32-256 letters and digits             { shape: "token", args: ["login", "--token", <token>] }
//   anything else                         { error: "signin.notSecret" }
// A link is at most 2048 characters, all of them characters a URL is made of.
function signinArgs(text) {
  var s = String(text || "").trim()
  var bad = { error: "signin.notSecret" }
  // 6.1.1 tokens are 64 hex characters; the wider rule survives a new format.
  if (/^[A-Za-z0-9]{32,256}$/.test(s)) return { shape: "token", args: ["login", "--token", s] }
  if (s.length > 2048 || !/^[A-Za-z0-9._~:\/?#\[\]@!$&'()*+,;=%-]+$/.test(s)) return bad
  var token = /[?&]exchange_token=([^&#]+)/.exec(s)
  if (!token) return bad
  if (/^nordvpn:\/\//i.test(s)) return { shape: "link", args: ["login", "--callback", s] }
  if (!/(^|\.)nordaccount\.com$/i.test(httpsHost(s))) return bad
  var value
  try { value = encodeURIComponent(decodeURIComponent(token[1])) } catch (e) { return bad }
  return { shape: "link", args: ["login", "--callback", "nordvpn://login?action=login&exchange_token=" + value + "&status=done"] }
}

// What a finished `nordvpn login`, `register` or pasted sign-in means for the panel:
//   { consent: true }   it asked the consent question (re-read the settings, no error)
//   { signedIn: true }  signed in, or "You're already logged in." (read the account)
//   { url }             the page to open in the browser
//   { error }           a `signin.*` key (Labels.errorText) or the client's first line
// `secret` is the pasted link or token, "" for `login` and `register`.
function signinResult(exitCode, out, consentAsked, secret) {
  if (consentAsked) return { consent: true }
  var s = stripAnsi(out)
  if (/already logged in/i.test(s)) return { signedIn: true }
  if (secret) {
    if (exitCode === 0) return { signedIn: true }
    if (/exchange token/i.test(s)) return { error: "signin.badLink" }
    if (/access token is not valid|username or password is not correct|couldn[’']t log you in/i.test(s)) return { error: "signin.badToken" }
  } else {
    var url = exitCode === 0 ? loginUrl(s) : ""
    if (url !== "") return { url: url }
  }
  // 6.1.1 writes a typographic apostrophe here.
  if (/you[’']re offline/i.test(s)) return { error: "signin.offline" }
  var line = firstLine(s)
  // The client never repeats what was pasted; if one did, it must not show.
  if (secret && line.indexOf(secret) !== -1) line = ""
  return { error: line || "nordvpn exited with " + exitCode }  // i18n: ignore
}
