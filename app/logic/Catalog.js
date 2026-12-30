.pragma library
.import "Cli.js" as Cli

// The server catalog from api.nordvpn.com, validated, and the targets the
// panel connects to: their keys, their `nordvpn connect` arguments, search.

// The glyphs of the whole world and of the recommended server.
var GLOBE = "\u{F01E7}"
var QUICK = "\u{F140B}"

var MAX_NAME = Cli.MAX_NAME
var MAX_COUNTRIES = 400
var MAX_CITIES = 300
var MAX_RESULTS = 120

function validName(value) {
  // A leading "-" would reach `nordvpn connect` as an option, also behind the
  // apostrophes that tagName() drops.
  return typeof value === "string" && value.trim() !== "" && value.length <= MAX_NAME && !/[\u0000-\u001f\u007f<>]|^[\s'’]*-/.test(value)
}

function count(value) {
  var n = Number(value)
  return isFinite(n) && n >= 0 ? Math.min(100000, Math.floor(n)) : 0
}

// The catalog from https://api.nordvpn.com/v1/servers/countries, checked
// field by field: anything malformed is dropped rather than shown.
function parseCatalog(text) {
  var data
  try { data = JSON.parse(String(text || "")) } catch (e) { return [] }
  if (!(data instanceof Array)) return []
  var out = []
  var seen = {}
  for (var i = 0; i < data.length && i < MAX_COUNTRIES; i++) {
    var c = data[i]
    if (!c || !validName(c.name) || typeof c.code !== "string" || !/^[A-Z]{2}$/.test(c.code) || seen[c.code]) continue
    seen[c.code] = true
    var cities = []
    var list = c.cities instanceof Array ? c.cities : []
    for (var j = 0; j < list.length && j < MAX_CITIES; j++) {
      var city = list[j]
      if (!city || !validName(city.name)) continue
      var lat = city.latitude, lon = city.longitude
      var placed = typeof lat === "number" && typeof lon === "number" && Math.abs(lat) <= 90 && Math.abs(lon) <= 180
      cities.push({ name: city.name.trim(), servers: count(city.serverCount), lat: placed ? lat : null, lon: placed ? lon : null })
    }
    cities.sort(function(a, b) { return a.name.localeCompare(b.name) })
    // The id is for the API's own questions (Servers.recommendationsUrl).
    out.push({ id: count(c.id), code: c.code, name: c.name.trim(), servers: count(c.serverCount), cities: cities })
  }
  out.sort(function(a, b) { return a.name.localeCompare(b.name) })
  return out
}

// Without the API the panel still lists what `nordvpn countries` prints:
// names only, no flags, cities or counts.
function catalogFromNames(names) {
  var out = []
  for (var i = 0; i < names.length; i++) {
    var name = String(names[i]).replace(/_/g, " ")
    out.push({ code: "", name: name, servers: 0, cities: [] })
  }
  return out
}

function flag(code) {
  if (!/^[A-Z]{2}$/.test(String(code || ""))) return ""
  return String.fromCodePoint(0x1F1E6 + code.charCodeAt(0) - 65, 0x1F1E6 + code.charCodeAt(1) - 65)
}

// A name as `nordvpn connect` takes it: spaces as underscores, apostrophes
// dropped ("Lao People's Democratic Republic" -> Lao_Peoples_...). The CLI
// lowercases the whole tag itself.
function tagName(name) {
  return String(name || "").replace(/['’]/g, "").trim().replace(/\s+/g, "_")
}

// For comparing names: no capitals, no accents. These letters have no accent to
// take away: how people type them without one.
var PLAIN = { "ı": "i", "ł": "l", "đ": "d", "ð": "d", "ø": "o", "æ": "ae", "œ": "oe", "ß": "ss", "þ": "th", "ς": "σ", "ي": "ی", "ى": "ی", "ك": "ک", "ة": "ه" }
// Nor does everybody type the hamza (ar), an apostrophe as the name has it (uk,
// uz, he) or the joiners inside a word (si, fa).
function fold(text) {
  return String(text || "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f\u0653-\u0655\u200c\u200d'’‘ʻʼ׳]/g, "")
    .replace(/[ıłđðøæœßþςيىكة]/g, function(letter) { return PLAIN[letter] })
}

// A connection target and its key. Keys are what favorites, recents and
// the last target store in shell.json:
//   "r"              the server NordVPN recommends
//   "c:DE"           a country, by ISO code (or "n:Name" without a code)
//   "t:DE:Berlin"    a city
//   "g:Double_VPN"   a server group, also in a place: "g:Double_VPN:NL" or
//                    "g:Double_VPN:NL:Amsterdam"
//   "s:pl318"        one server, by its name
//   "p:SE:NL"        a pair of Double VPN: in through Sweden, out in the Netherlands
function targetKey(t) {
  if (!t) return ""
  if (t.kind === "recommended") return "r"
  if (t.kind === "country") return t.code ? "c:" + t.code : "n:" + t.name
  if (t.kind === "city") return "t:" + t.code + ":" + t.city
  if (t.kind === "group") return "g:" + t.group + (t.name ? ":" + t.code + (t.city ? ":" + t.city : "") : "")
  if (t.kind === "server") return "s:" + t.server
  if (t.kind === "pair") return "p:" + t.entryCode + ":" + t.code
  return ""
}

function findCountry(catalog, code) {
  // Without the API every country's code is "".
  if (!code) return null
  for (var i = 0; i < catalog.length; i++) if (catalog[i].code === code) return catalog[i]
  return null
}

function findCountryByName(catalog, name) {
  var f = fold(String(name || "").replace(/_/g, " "))
  for (var i = 0; i < catalog.length; i++) if (fold(catalog[i].name) === f) return catalog[i]
  return null
}

function targetFromKey(key, catalog) {
  var k = String(key || "")
  if (k === "r") return { kind: "recommended" }
  var m
  if ((m = /^c:([A-Z]{2})$/.exec(k))) {
    var c = findCountry(catalog, m[1])
    return c ? { kind: "country", code: c.code, name: c.name } : null
  }
  if ((m = /^n:(.{1,80})$/.exec(k))) {
    var n = findCountryByName(catalog, m[1])
    return n ? { kind: "country", code: n.code, name: n.name } : null
  }
  if ((m = /^t:([A-Z]{2}):(.{1,80})$/.exec(k))) {
    var country = findCountry(catalog, m[1])
    if (!country) return null
    for (var i = 0; i < country.cities.length; i++)
      if (country.cities[i].name === m[2]) return { kind: "city", code: country.code, name: country.name, city: m[2] }
    return null
  }
  if ((m = /^g:([A-Za-z][A-Za-z0-9_]{0,60})(?::([A-Z]{2}(?::.{1,80})?))?$/.exec(k))) {
    if (!m[2]) return { kind: "group", group: m[1] }
    var place = targetFromKey((m[2].length > 2 ? "t:" : "c:") + m[2], catalog)
    return place ? inGroup(m[1], place) : null
  }
  if ((m = /^p:([A-Z]{2}):([A-Z]{2})$/.exec(k))) return pairTarget(findCountry(catalog, m[1]), findCountry(catalog, m[2]))
  return k.indexOf("s:") === 0 ? serverTarget(k.slice(2), catalog) : null
}

// Saved keys as they are written now, each once: a country saved while there was
// only the list of names ("n:Poland") has a code in the full one. With nothing to
// change it is the list itself: a new one makes the panel fit its rows again, and
// a second time in one save loses the cursor (Panel.takenKey).
function currentKeys(keys, catalog) {
  var now = keys.map(function(key) { return /^n:/.test(key) ? targetKey(targetFromKey(key, catalog)) || key : key })
    .filter(function(key, i, list) { return list.indexOf(key) === i })
  return now.join("\n") === keys.join("\n") ? keys : now
}

// Double VPN in through one country and out in another, or null without both.
function pairTarget(entry, exit) {
  return entry && exit ? { kind: "pair", code: exit.code, name: exit.name, entryCode: entry.code, entryName: entry.name, group: "Double_VPN" } : null
}

// One server, from its name. The name itself says the country ("pl318"), the
// entry and the exit of Double VPN ("se-nl18"), or Onion Over VPN ("ch-onion2"),
// so a server that NordVPN no longer has is still known by its name. Null for
// what is no name of a server, and for a country that is not in the catalog.
function serverTarget(name, catalog) {
  var m = /^([a-z]{2})(?:-([a-z]{2}|onion))?([1-9]\d{0,5})$/.exec(String(name || ""))
  if (!m) return null
  var pair = m[2] && m[2] !== "onion"
  var entry = pair ? tagCountry(m[1], catalog) : null
  var c = tagCountry(pair ? m[2] : m[1], catalog)
  if (!c || (pair && !entry)) return null
  return {
    kind: "server", server: m[0], number: m[3], code: c.code, name: c.name,
    entryCode: pair ? entry.code : "", entryName: pair ? entry.name : "", group: pair ? "Double_VPN" : m[2] ? "Onion_Over_VPN" : ""
  }
}

// The country of the two letters in a server's name: "uk" is GB.
function tagCountry(letters, catalog) {
  return findCountry(catalog, CODE_ALIASES[letters] || letters.toUpperCase())
}

// A server group in one country or city.
function inGroup(group, place) {
  return Object.assign({}, place, { kind: "group", group: group })
}

// The arguments after `nordvpn` that connect to a target. The client cannot be
// asked for a pair, only for one of its servers: null until the target has one
// (`server`, a name that Service._choose has found).
function connectArgs(t) {
  if (!t || t.kind === "recommended") return ["connect"]
  if (t.kind === "server") return ["connect", t.server]
  if (t.kind === "pair") return t.server ? ["connect", "--group", t.group, t.server] : null
  if (t.kind === "group" && !t.name) return ["connect", t.group]
  var place = t.city ? [tagName(t.name), tagName(t.city)] : [t.code ? t.code.toLowerCase() : tagName(t.name)]
  return (t.kind === "group" ? ["connect", "--group", t.group] : ["connect"]).concat(place)
}

// The arguments after `nordvpn` that turn auto-connect on and give it a
// target, named as `connect` takes it.
function autoConnectArgs(t) {
  return ["set", "autoconnect", "on"].concat(connectArgs(t).slice(1))
}

function groupLabel(group) {
  return String(group || "").replace(/_/g, " ")
}

function groupIcon(group) {
  var g = String(group || "").toLowerCase()
  if (g.indexOf("double") !== -1) return "\u{F0D3C}"
  if (g.indexOf("onion") !== -1) return "\u{F05F9}"
  if (g.indexOf("obfuscated") !== -1) return "\u{F0BC4}"
  if (g.indexOf("dedicated_ip") !== -1) return "\u{F0A60}"
  if (g.indexOf("dedicated") !== -1) return "\u{F048D}"
  if (g.indexOf("standard") !== -1) return GLOBE
  return "\u{F0582}"
}

// Is this target the connection `nordvpn status` describes? `api` is as in
// connectionGroup.
function targetMatchesStatus(t, status, api) {
  if (!t || t.kind === "recommended" || !status || (status.state !== "connected" && status.state !== "connecting")) return false
  if (t.kind === "server") return status.host === t.server + ".nordvpn.com"
  if (t.kind === "pair" && fold(t.entryName) !== fold(entryOf(status))) return false
  if (fold(t.group) !== fold(statusGroup(status, api))) return false
  if (t.kind === "group" && !t.name) return true
  return status.country !== "" && fold(t.name) === fold(status.country) && (!t.city || fold(t.city) === fold(status.city))
}

// The catalog with each country's name in the UI language as `local`,
// sorted by it. `nameOf(country)` gives that name.
function localize(catalog, nameOf) {
  var out = catalog.map(function(c) {
    var copy = Object.assign({}, c)
    copy.local = nameOf(c)
    return copy
  })
  out.sort(function(a, b) { return a.local.localeCompare(b.local) })
  return out
}

function matchScore(name, q) {
  var f = fold(name)
  if (f === q) return 0
  if (f.indexOf(q) === 0) return 1
  if (f.indexOf(" " + q) !== -1) return 2
  if (f.indexOf(q) !== -1) return 3
  return -1
}

// Codes people type that are not the country's ISO code.
var CODE_ALIASES = { uk: "GB", usa: "US", uae: "AE" }

// The best of the English and the local name. The ISO code (or its alias) comes
// right after a whole name: "mỹ" is the United States in Vietnamese, and Malaysia
// has the code MY.
function countryScore(c, q) {
  var english = matchScore(c.name, q)
  var local = c.local ? matchScore(c.local, q) : -1
  var score = english < 0 ? local : local < 0 ? english : Math.min(english, local)
  return score !== 0 && c.code !== "" && (fold(c.code) === q || CODE_ALIASES[q] === c.code) ? 0.5 : score
}

// Search over countries (by English or local name, or ISO code) and cities.
// Best matches first: exact, then prefix, then word start, then anywhere.
function search(catalog, query) {
  var q = fold(String(query || "").trim())
  if (q === "") return []
  var hits = []
  for (var i = 0; i < catalog.length; i++) {
    var c = catalog[i]
    var score = countryScore(c, q)
    if (score >= 0) hits.push({ score: score, order: 0, target: { kind: "country", code: c.code, name: c.name }, country: c })
    for (var j = 0; j < c.cities.length; j++) {
      var city = c.cities[j]
      var cs = matchScore(city.name, q)
      if (cs >= 0) hits.push({ score: cs, order: 1, target: { kind: "city", code: c.code, name: c.name, city: city.name }, country: c, city: city })
    }
  }
  hits.sort(function(a, b) {
    if (a.score !== b.score) return a.score - b.score
    if (a.order !== b.order) return a.order - b.order
    var an = a.city ? a.city.name : a.country.local || a.country.name
    var bn = b.city ? b.city.name : b.country.local || b.country.name
    return an.localeCompare(bn)
  })
  return hits.slice(0, MAX_RESULTS)
}

// A Nord server name as `nordvpn status` prints it ("Germany #1671"; one has no
// space before the number, "Hong Kong - Taiwan#3"),
// checked before it goes into an API query. The API ignores a hostname
// filter and answers with some other server, but it does filter by name.
function validServerName(name) {
  return /^[A-Za-z][A-Za-z .'-]{1,60}#\d{1,6}$/.test(String(name || ""))
}

// The load of one server, from api.nordvpn.com/v1/servers?filters[servers.name]=...
// Only an answer about that very server counts.
function parseServerLoad(text, name) {
  var s = serverIn(text, name)
  return s && typeof s.load === "number" && s.load >= 0 && s.load <= 100 ? Math.round(s.load) : -1
}

// Whether that server is one of the dedicated IPs, from the same answer; null
// when it does not say.
var DEDICATED_IP_ID = 9
function parseDedicatedIp(text, name) {
  var s = serverIn(text, name)
  if (!s || !(s.groups instanceof Array) || s.groups.length === 0) return null
  return s.groups.some(function(g) { return !!g && g.id === DEDICATED_IP_ID })
}

function serverIn(text, name) {
  var data
  try { data = JSON.parse(String(text || "")) } catch (e) { return null }
  if (!(data instanceof Array)) return null
  for (var i = 0; i < data.length && i < 5; i++) if (data[i] && data[i].name === name) return data[i]
  return null
}

// The server group of a connection, as `nordvpn connect` takes it, or "".
// The server says it first: `nordvpn status` names the group that was asked
// for last, so there is none after a connect by server name, and after a
// refused connect it is the refused one (docs/nordvpn-cli.md). `api` is what
// Nord's API said of a server: { name, dedicatedIp } (Service.apiServer).
function connectionGroup(status, api) {
  if (/ - .+#\d+$/.test(status.server)) return "Double_VPN"
  if (/ Onion ?#\d+$/.test(status.server)) return "Onion_Over_VPN"
  // Only a dedicated server has no host name.
  if (status.server !== "" && status.host === "" && status.country !== "") return "Dedicated_Server"
  var group = status.group.replace(/ /g, "_")
  if (api && api.name === status.server && api.dedicatedIp !== null && (api.dedicatedIp || group === "Dedicated_IP")) return api.dedicatedIp ? "Dedicated_IP" : ""
  return group === "Obfuscated" || group === "Dedicated_IP" ? group : ""
}

// The country where Double VPN goes in, or "". Only the server's name says it:
// "Sweden - Netherlands #18" goes in through Sweden, and the status names the exit.
function entryOf(status) {
  var m = /^(.+) - .+#\d+$/.exec(status.server)
  return m ? m[1] : ""
}

// The group that a connection is shown with: the one above, or another one that
// the status names. The three that the server itself would show are left out: a
// refused connect leaves its group in the status of the VPN that stayed up.
function statusGroup(status, api) {
  var named = status.group.replace(/ /g, "_")
  return connectionGroup(status, api) || (["Double_VPN", "Onion_Over_VPN", "Dedicated_IP"].indexOf(named) === -1 ? named : "")
}

// The place a status names.
function statusPlace(status, catalog) {
  var c = status ? findCountryByName(catalog, status.country) : null
  return placeOf(c ? { code: c.code, name: c.name, city: status.city } : {})
}

// The country or city of a target, without its server group and its entry.
function placeOf(t) {
  if (!t.name) return { kind: "recommended" }
  return t.city ? { kind: "city", code: t.code, name: t.name, city: t.city } : { kind: "country", code: t.code, name: t.name }
}

// Where Reconnect and Resume go when the panel has no way in: the server
// group of the connection and the place the status names, or the last target
// if the status matches it. Null without a connection.
function reconnectTarget(last, status, catalog, api) {
  if (!status || status.state !== "connected") return null
  var group = connectionGroup(status, api)
  var place = statusPlace(status, catalog)
  // The last target of a group counts only with its place: without one the VPN
  // could leave the country it is in.
  if ((group === "" || (last && last.name)) && targetMatchesStatus(last, status, api)) return last
  if (group === "") return place
  // NordVPN takes these two from the account, whatever the place.
  if (group === "Dedicated_IP" || group === "Dedicated_Server" || place.kind === "recommended") return { kind: "group", group: group }
  return inGroup(group, place)
}

// The server groups that a protocol has no servers for (`nordvpn groups` and
// `connect` in docs/nordvpn-cli.md).
function lostGroups(protocol) {
  if (!protocol) return []
  return (protocol === "nordwhisper" ? ["Double_VPN", "Onion_Over_VPN", "Dedicated_IP"] : ["Obfuscated"])
    .concat(protocol === "nordlynx" ? [] : ["Dedicated_Server"])
}

// The one of them that a target is in, also one server, or "".
function groupLostWith(protocol, t) {
  return t && lostGroups(protocol).indexOf(t.group) !== -1 ? t.group : ""
}

// The way the connection was made, when it was the panel's own connect and
// the server is still the one it landed on (Service.wayInKey): the fastest
// server, a group, or a place. Null otherwise.
function wayInTarget(vpn, catalog) {
  return vpn && vpn.wayInKey ? targetFromKey(vpn.wayInKey, catalog || vpn.catalog) : null
}

// The way in the head and tooltip name before the place: the fastest server,
// or a server group with no place, from the panel's connect or `nordvpn status`.
// Null for a connect to a country or city.
function viaTarget(vpn) {
  var t = wayInTarget(vpn)
  if (t && t.kind === "recommended") return t
  var group = t ? t.group : vpn && vpn.status ? statusGroup(vpn.status, vpn.apiServer) : ""
  return group ? { kind: "group", group: group } : null
}
