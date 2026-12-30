.pragma library
.import "Cli.js" as Cli

// The server catalog from api.nordvpn.com, validated, and the search in it. Also
// the names and glyphs of the server groups, and what the API says of one server.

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
