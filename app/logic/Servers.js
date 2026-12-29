.pragma library
.import "Catalog.js" as Catalog

// Every server of NordVPN: which group has servers where, and which server a
// name or a number means. The list comes from api.nordvpn.com, once a day, made
// small by servers.jq. Without it every answer here is empty, and the panel
// offers no more than the catalog (Catalog.js) and `nordvpn groups` do.
//
// `servers` below is what parse() gives: an entry for all the servers that
// differ only in their number.
//   tag           the host name before the number: "pl", "uk", "se-nl", "ch-onion"
//   code, city    where the servers are; of Double VPN the exit
//   entry         the code of the country where Double VPN goes in, else ""
//   groups        the ids of the API's groups
//   technologies  the ids of what the servers can do
//   numbers       318 is the server pl318, "Poland #318"
// `catalog` is the panel's list of countries (Catalog.localize), and `protocol`
// the value of `nordvpn set protocol`: NordVPN connects only to a server that
// can do it (daemon/serverpicker/filter.go in nordvpn-linux 6.2.1).

// The groups as `nordvpn connect` takes them, with their ids in the API
// (config/group.pb.go).
var GROUPS = { Double_VPN: 1, Onion_Over_VPN: 3, Dedicated_IP: Catalog.DEDICATED_IP_ID, Standard_VPN_Servers: 11 }
// What a server must be able to do for each protocol (core/models.go).
var TECHNOLOGIES = { nordlynx: 35, openvpn_udp: 3, openvpn_tcp: 5, nordwhisper: 51 }
// As many servers as the search of NordVPN's app shows (gui/lib/constants.dart).
var MAX_FOUND = 50

var CODE = /^[A-Z]{2}$/

function is(value, pattern) {
  return typeof value === "string" && pattern.test(value)
}

function integers(list, max) {
  return (list instanceof Array ? list : []).filter(function(n) {
    return typeof n === "number" && n >= 1 && n <= max && Math.floor(n) === n
  })
}

// The entries of a list made by servers.jq, checked field by field: anything
// malformed is dropped. [] for no list.
function parse(text) {
  var data
  try { data = JSON.parse(String(text || "")) } catch (e) { return [] }
  if (!(data instanceof Array)) return []
  var out = []
  for (var i = 0; i < data.length; i++) {
    var e = data[i]
    if (!e || !is(e.tag, /^[a-z]{2}(-[a-z]{1,20})?$/) || !is(e.code, CODE) || !Catalog.validName(e.city)) continue
    var numbers = integers(e.numbers, 999999)
    if (numbers.length === 0) continue
    out.push({
      tag: e.tag, code: e.code, city: e.city.trim(), entry: is(e.entry, CODE) ? e.entry : "",
      groups: integers(e.groups, 100000), technologies: integers(e.technologies, 100000), numbers: numbers
    })
  }
  return out
}

function works(entry, protocol) {
  return TECHNOLOGIES.hasOwnProperty(protocol) && entry.technologies.indexOf(TECHNOLOGIES[protocol]) !== -1
}

// Has this entry servers of the group, for the protocol? Obfuscated is no
// group of the API: NordVPN's service makes it from the ordinary servers, only
// while the protocol is NordWhisper (daemon/serverpicker/nordwhisper_obfuscated.go).
function offers(entry, group, protocol) {
  var name = group === "Obfuscated" && protocol === "nordwhisper" ? "Standard_VPN_Servers" : group
  return GROUPS.hasOwnProperty(name) && entry.groups.indexOf(GROUPS[name]) !== -1 && works(entry, protocol)
}

// Where a group has servers: the countries of the catalog that have some, with
// the cities that have some, and `servers` the number in the group. The shape is
// the catalog's, so Rows.countryRow, Rows.cityRow and Catalog.search take it.
// None for Dedicated IP and Dedicated Server: NordVPN takes those servers from
// the account, whatever the place.
function places(servers, catalog, group, protocol) {
  if (group === "Dedicated_IP") return []
  return counted(catalog, servers.filter(function(e) { return offers(e, group, protocol) }), function(e) { return e.code })
}

// The groups that `nordvpn groups` names, each with its places, as Rows.js takes
// them. Standard VPN Servers has none: they are what the Locations tab lists.
function withPlaces(names, servers, catalog, protocol) {
  return names.map(function(group) {
    return { group: group, places: group === "Standard_VPN_Servers" ? [] : places(servers, catalog, group, protocol) }
  })
}

// The countries through which Double VPN reaches an exit country (its code):
// `servers` is the number of servers of the pair, and there are no cities.
function entries(servers, catalog, exit, protocol) {
  var pairs = servers.filter(function(e) { return e.entry !== "" && e.code === exit && offers(e, "Double_VPN", protocol) })
  return counted(catalog, pairs, function(e) { return e.entry }).map(function(c) { return Object.assign(c, { cities: [] }) })
}

// The catalog's countries that `codeOf` gives for one of these entries.
function counted(catalog, found, codeOf) {
  // A key is "NL" or "NL:Amsterdam", so no name can be one of Object's own.
  var counts = {}
  found.forEach(function(e) {
    var code = codeOf(e)
    counts[code] = (counts[code] || 0) + e.numbers.length
    counts[code + ":" + e.city] = (counts[code + ":" + e.city] || 0) + e.numbers.length
  })
  return catalog.filter(function(c) { return counts[c.code] > 0 }).map(function(c) {
    return Object.assign({}, c, {
      servers: counts[c.code],
      cities: c.cities.filter(function(city) { return counts[c.code + ":" + city.name] > 0 }).map(function(city) {
        return Object.assign({}, city, { servers: counts[c.code + ":" + city.name] })
      })
    })
  })
}

// The names of all servers of a Double VPN pair, two country codes: ["se-nl18", ...].
function pairServers(servers, entry, exit, protocol) {
  var out = []
  servers.forEach(function(e) {
    if (e.entry === entry && e.code === exit && offers(e, "Double_VPN", protocol))
      e.numbers.forEach(function(n) { out.push(e.tag + n) })
  })
  return out
}

// One server as the functions below give it. `name` is what `nordvpn connect`
// takes, `group` the group it is in ("" for an ordinary one), and `works` says
// whether the protocol can use it.
function described(entry, number, protocol) {
  return { name: entry.tag + number, number: number, code: entry.code, city: entry.city, entry: entry.entry, group: groupOf(entry), works: works(entry, protocol) }
}

function groupOf(entry) {
  return ["Double_VPN", "Onion_Over_VPN", "Dedicated_IP"].filter(function(g) { return entry.groups.indexOf(GROUPS[g]) !== -1 })[0] || ""
}

// The server with this name ("pl318", in any case), or null when the list has none.
function server(servers, name, protocol) {
  var m = /^([a-z-]+)([1-9]\d*)$/.exec(String(name || "").toLowerCase())
  if (!m) return null
  var number = Number(m[2])
  for (var i = 0; i < servers.length; i++)
    if (servers[i].tag === m[1] && servers[i].numbers.indexOf(number) !== -1) return described(servers[i], number, protocol)
  return null
}

// What a query says when it is written as this file writes it. Shift+3 types "№"
// on a Russian keyboard. Some keyboards type the digits of their own script, or
// wide ones. "pl318.nordvpn.com" is what `nordvpn status` prints, and the panel
// has "Sweden › Netherlands #18" where NordVPN has a dash.
function plain(query) {
  var s = String(query || "").replace(/№/g, "#").replace(/›/g, "-")
  if (typeof s.normalize === "function") s = s.normalize("NFKC")
  return s.replace(/[\u0660-\u0669\u06f0-\u06f9\u0966-\u096f\u09e6-\u09ef\u0be6-\u0bef]/g, function(digit) {
    var code = digit.charCodeAt(0)
    return String((code & 15) - (code < 0x900 ? 0 : 6))
  }).trim().replace(/\.nordvpn\.com$/i, "")
}

// The servers that a search means, MAX_FOUND at most: "#318", "pl318", "uk318",
// "se-nl18", "Poland #318", "Warsaw 318", a country also in the user's language.
// [] for a query that does not end with a number, so a search for a place finds
// no server. As in NordVPN's app (gui/lib/widgets/searchable_servers_list.dart)
// the servers with exactly that number come first, then those whose number
// starts with it, and there are no dedicated IPs. Only servers that work.
// `meant` is true for the first one when it has exactly that number and no
// other fits the words before it as well: "Poland 318", but not "#318", which
// several countries have.
function find(servers, catalog, query, protocol) {
  var m = /^(.*?)[\s·#]*([1-9]\d{0,5})$/.exec(plain(query))
  if (!m) return []
  var text = Catalog.fold(m[1])
  // "de678" is a server of Germany or none, and never one of Sweden.
  var isTag = servers.some(function(e) { return hasTag(e, text) })
  var byCode = {}
  catalog.forEach(function(c) { byCode[c.code] = c })
  var named = []
  servers.forEach(function(e) {
    var country = byCode[e.code]
    if (!country || !works(e, protocol) || e.groups.indexOf(GROUPS.Dedicated_IP) !== -1) return
    var score = text === "" || hasTag(e, text) ? 0 : isTag ? -1 : nameScore(e, country, byCode[e.entry], text)
    if (score >= 0) named.push({ entry: e, score: score, special: e.tag.indexOf("-") !== -1 ? 1 : 0, country: country.local || country.name })
  })
  function order(a, b) { return a.score - b.score || a.special - b.special || a.country.localeCompare(b.country) }
  named.sort(order)
  var hits = [], rank = 0
  named.forEach(function(n, i) {
    if (i > 0 && order(named[i - 1], n) !== 0) rank++
    n.entry.numbers.forEach(function(number) {
      if (String(number).indexOf(m[2]) === 0) hits.push({ entry: n.entry, score: n.score, rank: rank, number: number, exact: String(number) === m[2] })
    })
  })
  // In a country by their number, whatever their city.
  hits.sort(function(a, b) { return b.exact - a.exact || a.rank - b.rank || a.number - b.number })
  return hits.slice(0, MAX_FOUND).map(function(hit, i) {
    var next = hits[1]
    var meant = i === 0 && hit.exact && !(next && next.exact && next.score === hit.score)
    return Object.assign(described(hit.entry, hit.number, protocol), { meant: meant })
  })
}

// "uk", "gb" and "se-nl" are the start of a server's name.
function hasTag(e, text) {
  return e.tag === text || (e.tag.length === 2 && e.code.toLowerCase() === text)
}

// How well a text names the servers of an entry, as Catalog.matchScore says it:
// the city, the group, or what stands before the number in `nordvpn status`:
// "Poland", "Sweden - Netherlands", "Switzerland Onion". A match inside a word
// is none, since Enter can connect to the first server found.
function nameScore(e, country, entryCountry, text) {
  function label(nameOf) {
    if (entryCountry) return nameOf(entryCountry) + " - " + nameOf(country)
    return nameOf(country) + (e.groups.indexOf(GROUPS.Onion_Over_VPN) !== -1 ? " Onion" : "")
  }
  var scores = [label(function(c) { return c.name }), label(function(c) { return c.local || c.name }), e.city, Catalog.groupLabel(groupOf(e))]
    .map(function(name) { return Catalog.matchScore(name, text) }).filter(function(score) { return score >= 0 && score < 3 })
  return scores.length > 0 ? Math.min.apply(null, scores) : -1
}
