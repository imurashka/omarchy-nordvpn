.pragma library

// Pure helpers for the NordVPN panel: parsing what the nordvpn CLI prints,
// validating the server catalog from api.nordvpn.com, search, and the rows
// the Locations list shows. Nothing here runs a process or touches QML, so
// tests/model.test.mjs can load it in node.

var MAX_TEXT = 200
var MAX_NAME = 80
var MAX_COUNTRIES = 400
var MAX_CITIES = 300
var MAX_RESULTS = 120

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

function formatClock(seconds) {
  var s = Math.max(0, Math.floor(seconds))
  var h = Math.floor(s / 3600)
  var m = Math.floor((s % 3600) / 60)
  var sec = s % 60
  function two(n) { return n < 10 ? "0" + n : String(n) }
  return h > 0 ? h + ":" + two(m) + ":" + two(sec) : m + ":" + two(sec)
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
    hostname: clean(kv["Hostname"] || "", MAX_NAME),
    ip: clean(kv["IP"] || "", 64),
    country: clean(kv["Country"] || "", MAX_NAME),
    city: clean(kv["City"] || "", MAX_NAME),
    group: clean(kv["Group"] || "", MAX_NAME),
    protocol: clean(kv["Protocol"] || kv["Current technology"] || "", 40),
    postQuantum: isEnabled(kv["Post-quantum VPN"]),
    received: tm ? clean(tm[1], 30) : "",
    sent: tm ? clean(tm[2], 30) : "",
    uptime: kv["Uptime"] !== undefined ? parseUptime(kv["Uptime"]) : -1,
    pauseLeft: kv["Pause time left"] !== undefined ? parseClock(kv["Pause time left"]) : -1
  }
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
    meshnet: isEnabled(kv["Meshnet"])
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

function validName(value) {
  return typeof value === "string" && value.trim() !== "" && value.length <= MAX_NAME && !/[\u0000-\u001f<>]/.test(value)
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
      var lat = Number(city.latitude)
      var lon = Number(city.longitude)
      var placed = isFinite(lat) && isFinite(lon) && Math.abs(lat) <= 90 && Math.abs(lon) <= 180
      cities.push({ name: city.name.trim(), servers: count(city.serverCount), lat: placed ? lat : null, lon: placed ? lon : null })
    }
    cities.sort(function(a, b) { return a.name.localeCompare(b.name) })
    out.push({ code: c.code, name: c.name.trim(), servers: count(c.serverCount), cities: cities })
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

function fold(text) {
  var s = String(text || "").toLowerCase()
  if (typeof s.normalize === "function") s = s.normalize("NFD").replace(/[\u0300-\u036f]/g, "")
  return s
}

// A connection target and its key. Keys are what favorites, recents and
// the last target store in shell.json:
//   "r"              the server NordVPN recommends
//   "c:DE"           a country, by ISO code (or "n:Name" without a code)
//   "t:DE:Berlin"    a city
//   "g:Double_VPN"   a server group
function targetKey(t) {
  if (!t) return ""
  if (t.kind === "recommended") return "r"
  if (t.kind === "country") return t.code ? "c:" + t.code : "n:" + t.name
  if (t.kind === "city") return "t:" + t.code + ":" + t.city
  if (t.kind === "group") return "g:" + t.group
  return ""
}

function findCountry(catalog, code) {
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
  if ((m = /^g:([A-Za-z][A-Za-z0-9_]{0,60})$/.exec(k))) return { kind: "group", group: m[1] }
  return null
}

// The arguments after `nordvpn` that connect to a target.
function connectArgs(t) {
  if (!t || t.kind === "recommended") return ["connect"]
  if (t.kind === "country") return ["connect", t.code ? t.code.toLowerCase() : tagName(t.name)]
  if (t.kind === "city") return ["connect", tagName(t.name), tagName(t.city)]
  if (t.kind === "group") return ["connect", t.group]
  return ["connect"]
}

// Arguments after `nordvpn set autoconnect on`.
function autoConnectArgs(t) {
  var args = connectArgs(t)
  return args.slice(1)
}

function groupLabel(group) {
  return String(group || "").replace(/_/g, " ")
}

function groupIcon(group) {
  var g = String(group || "").toLowerCase()
  if (g.indexOf("double") !== -1) return "\u{F0D3C}"
  if (g.indexOf("onion") !== -1) return "\u{F05F9}"
  if (g.indexOf("p2p") !== -1) return "\u{F04E1}"
  if (g.indexOf("obfuscated") !== -1) return "\u{F0BC4}"
  if (g.indexOf("dedicated_ip") !== -1) return "\u{F0A60}"
  if (g.indexOf("dedicated") !== -1) return "\u{F048D}"
  if (g.indexOf("standard") !== -1) return "\u{F01E7}"
  return "\u{F0582}"
}

// Is this target the connection `nordvpn status` describes?
function targetMatchesStatus(t, status) {
  if (!t || !status || (status.state !== "connected" && status.state !== "connecting")) return false
  var country = fold(status.country)
  if (t.kind === "country") return country !== "" && fold(t.name) === country && status.group === ""
  if (t.kind === "city") return country !== "" && fold(t.name) === country && fold(t.city) === fold(status.city)
  if (t.kind === "group") return fold(groupLabel(t.group)) === fold(status.group)
  return false
}

function matchScore(name, q) {
  var f = fold(name)
  if (f === q) return 0
  if (f.indexOf(q) === 0) return 1
  if (f.indexOf(" " + q) !== -1) return 2
  if (f.indexOf(q) !== -1) return 3
  return -1
}

// Search over countries (by name or ISO code) and cities. Best matches
// first: exact, then prefix, then word start, then anywhere.
function search(catalog, query) {
  var q = fold(String(query || "").trim())
  if (q === "") return []
  var hits = []
  for (var i = 0; i < catalog.length; i++) {
    var c = catalog[i]
    var score = matchScore(c.name, q)
    if (c.code !== "" && fold(c.code) === q) score = 0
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
    var an = a.city ? a.city.name : a.country.name
    var bn = b.city ? b.city.name : b.country.name
    return an.localeCompare(bn)
  })
  return hits.slice(0, MAX_RESULTS)
}

function countryRow(c, favorites, expanded) {
  var t = { kind: "country", code: c.code, name: c.name }
  return {
    type: "country", key: targetKey(t), target: t, flag: flag(c.code), title: c.name,
    servers: c.servers, cities: c.cities.length,
    favorite: favorites.indexOf(targetKey(t)) !== -1,
    expandable: c.cities.length > 1, expanded: expanded === c.code
  }
}

function cityRow(c, city, favorites, nested) {
  var t = { kind: "city", code: c.code, name: c.name, city: city.name }
  return {
    type: "city", key: targetKey(t), target: t, flag: flag(c.code), title: city.name,
    country: c.name, servers: city.servers, nested: nested === true,
    favorite: favorites.indexOf(targetKey(t)) !== -1
  }
}

function rowForKey(key, catalog, favorites) {
  var t = targetFromKey(key, catalog)
  if (!t) return null
  if (t.kind === "recommended") return { type: "quick", key: "r", target: t }
  if (t.kind === "group") return { type: "group", key: key, target: t, title: groupLabel(t.group), icon: groupIcon(t.group), favorite: favorites.indexOf(key) !== -1 }
  var c = findCountry(catalog, t.code) || findCountryByName(catalog, t.name)
  if (!c) return null
  if (t.kind === "country") {
    var row = countryRow(c, favorites, "")
    row.expandable = false
    return row
  }
  for (var i = 0; i < c.cities.length; i++) if (c.cities[i].name === t.city) return cityRow(c, c.cities[i], favorites, false)
  return null
}

// The favorites, as the tiles above the tabs show them, in the order they
// were starred. Keys whose place left the catalog are skipped.
function favoriteRows(catalog, favorites) {
  var favs = favorites instanceof Array ? favorites : []
  var out = []
  for (var i = 0; i < favs.length; i++) {
    var row = rowForKey(favs[i], catalog, favs)
    if (row && row.type !== "quick") out.push(row)
  }
  return out
}

// The rows of the Locations list. Headers carry a `label` key the panel
// translates; every other row is something to connect to.
//
// With no query: the recommended server, recent connections that aren't
// favorites (those are tiles), then every country, the expanded one
// followed by its cities. With a query: the matches, favorites included.
function locationRows(catalog, query, favorites, recents, expandedCode) {
  var favs = favorites instanceof Array ? favorites : []
  var rows = []
  if (String(query || "").trim() !== "") {
    var hits = search(catalog, query)
    for (var h = 0; h < hits.length; h++) {
      var hit = hits[h]
      if (hit.city) rows.push(cityRow(hit.country, hit.city, favs, false))
      else {
        var cr = countryRow(hit.country, favs, expandedCode)
        rows.push(cr)
        if (cr.expanded) for (var e = 0; e < hit.country.cities.length; e++) rows.push(cityRow(hit.country, hit.country.cities[e], favs, true))
      }
    }
    return rows
  }

  rows.push({ type: "quick", key: "r", target: { kind: "recommended" } })

  var recentRows = []
  var rec = recents instanceof Array ? recents : []
  for (var r = 0; r < rec.length && recentRows.length < 3; r++) {
    if (favs.indexOf(rec[r]) !== -1 || rec[r] === "r") continue
    var rr = rowForKey(rec[r], catalog, favs)
    if (rr) { rr.recent = true; recentRows.push(rr) }
  }
  if (recentRows.length > 0) {
    rows.push({ type: "header", label: "recent" })
    rows = rows.concat(recentRows)
  }

  rows.push({ type: "header", label: "countries", count: catalog.length })
  for (var i = 0; i < catalog.length; i++) {
    var c = catalog[i]
    var row = countryRow(c, favs, expandedCode)
    rows.push(row)
    if (row.expanded) for (var j = 0; j < c.cities.length; j++) rows.push(cityRow(c, c.cities[j], favs, true))
  }
  return rows
}

function isSelectable(row) {
  return !!row && row.type !== "header"
}

// The next selectable row from `index` in direction `delta`, or `index`
// when there is none.
function stepIndex(rows, index, delta) {
  var i = index
  while (true) {
    i += delta
    if (i < 0 || i >= rows.length) return index
    if (isSelectable(rows[i])) return i
  }
}

function firstSelectable(rows) {
  for (var i = 0; i < rows.length; i++) if (isSelectable(rows[i])) return i
  return -1
}

// Adds or removes a key, keeping the order the user starred them in.
function toggleKey(list, key) {
  var out = []
  var had = false
  var src = list instanceof Array ? list : []
  for (var i = 0; i < src.length; i++) {
    if (src[i] === key) { had = true; continue }
    if (typeof src[i] === "string") out.push(src[i])
  }
  if (!had) out.push(key)
  return out.slice(0, 50)
}

// --- the map ---------------------------------------------------------------

// Where a country sits on the map: its city with the most servers, or the
// named city when there is one.
function placeOf(catalog, countryName, cityName) {
  var c = findCountryByName(catalog, countryName)
  if (!c) return null
  var best = null
  var wanted = fold(cityName || "")
  for (var i = 0; i < c.cities.length; i++) {
    var city = c.cities[i]
    if (city.lat === null) continue
    if (wanted !== "" && fold(city.name) === wanted) return { lat: city.lat, lon: city.lon, city: city.name, country: c.name, code: c.code }
    if (!best || city.servers > best.servers) best = city
  }
  return best ? { lat: best.lat, lon: best.lon, city: best.name, country: c.name, code: c.code } : null
}

function placeOfTarget(catalog, t) {
  if (!t) return null
  if (t.kind === "country") return placeOf(catalog, t.name, "")
  if (t.kind === "city") return placeOf(catalog, t.name, t.city)
  return null
}

// Home on the map, from the system time zone: "/usr/share/zoneinfo/Europe/Warsaw"
// finds the catalog city of that name, and an old one-word zone such as
// ".../zoneinfo/Poland" finds the country. Null when Nord has neither.
function homeFromZone(zonePath, catalog) {
  var m = /zoneinfo\/(?:posix\/|right\/)?([A-Za-z_]+(?:\/[A-Za-z_]+){0,2})\s*$/.exec(String(zonePath || ""))
  if (!m) return null
  var parts = m[1].split("/")
  if (parts.length === 1) return placeOf(catalog, parts[0], "")
  var city = fold(parts[parts.length - 1].replace(/_/g, " "))
  for (var i = 0; i < catalog.length; i++) {
    var c = catalog[i]
    for (var j = 0; j < c.cities.length; j++) {
      var ci = c.cities[j]
      if (ci.lat !== null && fold(ci.name) === city) return { lat: ci.lat, lon: ci.lon, city: ci.name, country: c.name, code: c.code }
    }
  }
  return null
}

// A Nord server name as `nordvpn status` prints it ("Germany #1671"),
// checked before it goes into an API query. The API ignores a hostname
// filter and answers with some other server, but it does filter by name.
function validServerName(name) {
  return /^[A-Za-z][A-Za-z .'-]{1,60} #\d{1,6}$/.test(String(name || ""))
}

// The load of one server, from api.nordvpn.com/v1/servers?filters[servers.name]=...
// Only an answer about that very server counts.
function parseServerLoad(text, name) {
  var data
  try { data = JSON.parse(String(text || "")) } catch (e) { return -1 }
  if (!(data instanceof Array)) return -1
  for (var i = 0; i < data.length && i < 5; i++) {
    var s = data[i]
    if (s && s.name === name) {
      var n = Number(s.load)
      return isFinite(n) && n >= 0 && n <= 100 ? Math.round(n) : -1
    }
  }
  return -1
}

// Lays a point on the dotted map: an equirectangular strip from `north` to
// `south`, `width` by `height` pixels.
function project(lat, lon, width, height, north, south) {
  return { x: (lon + 180) / 360 * width, y: (north - lat) / (north - south) * height }
}

function pushRecent(list, key, max) {
  var out = [key]
  var src = list instanceof Array ? list : []
  for (var i = 0; i < src.length && out.length < (max || 6); i++)
    if (typeof src[i] === "string" && src[i] !== key) out.push(src[i])
  return out
}
