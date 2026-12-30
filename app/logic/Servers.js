.pragma library
.import "Catalog.js" as Catalog
.import "Rows.js" as Rows
.import "Target.js" as Target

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

// The same for one server that somebody asks for. With a protocol that the panel
// does not know, as while NordVPN's settings cannot be read, NordVPN says at the
// connect whether it can.
function mayWork(entry, protocol) {
  return !TECHNOLOGIES.hasOwnProperty(protocol) || works(entry, protocol)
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
// the catalog's, so Rows.countryRows, Rows.cityRow and Catalog.search take it.
// None for Dedicated IP and Dedicated Server: NordVPN takes those servers from
// the account, whatever the place. A country of Double VPN also has its `entries`.
function places(servers, catalog, group, protocol) {
  if (group === "Dedicated_IP") return []
  var found = counted(catalog, servers.filter(function(e) { return offers(e, group, protocol) }), function(e) { return e.code })
  if (group === "Double_VPN") found.forEach(function(c) { c.entries = entries(servers, catalog, c.code, protocol) })
  return found
}

// The groups that `nordvpn groups` names, each with its places, as Rows.js takes
// them. Standard VPN Servers has none: they are what the Locations tab lists.
function withPlaces(names, servers, catalog, protocol) {
  return names.map(function(group) {
    return { group: group, places: group === "Standard_VPN_Servers" ? [] : places(servers, catalog, group, protocol) }
  })
}

// The countries through which Double VPN reaches an exit country (its code), its
// entries: `servers` is the number of servers of the pair, and there are no cities.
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
    if (e.entry === entry && e.code === exit && e.groups.indexOf(GROUPS.Double_VPN) !== -1 && mayWork(e, protocol))
      e.numbers.forEach(function(n) { out.push(e.tag + n) })
  })
  return out
}

// --- the server of a pair ------------------------------------------------
//
// NordVPN's command takes a pair only by the name of one of its servers. Which
// one, NordVPN says: its daemon asks the API for the BEST servers of the place,
// those with the lowest load, which come in random order, and takes the first
// (daemon/serverpicker/remote_server_selection.go). The API has no filter for
// the entry, so the panel asks for all of the exit and does the rest here.
// `pair` is { entry, exit, protocol }, two country codes and the protocol.
var BEST = 10

// The address to ask, or "" when it cannot be asked: with an empty filter the
// API would answer for the whole world.
function recommendationsUrl(catalog, pair) {
  var exit = Catalog.findCountry(catalog, pair.exit)
  if (!exit || !exit.id || !TECHNOLOGIES.hasOwnProperty(pair.protocol)) return ""
  return "https://api.nordvpn.com/v1/servers/recommendations?limit=0&filters[servers_groups]=" + GROUPS.Double_VPN
    + "&filters[country_id]=" + exit.id + "&filters[servers_technologies]=" + TECHNOLOGIES[pair.protocol]
    + "&fields[servers.hostname]&fields[servers.load]&fields[servers.status]&fields[servers.locations.country.code]"
    + "&fields[servers.specifications.identifier]&fields[servers.specifications.values.value]&fields[servers.groups.id]"
    + "&fields[servers.technologies.id]&fields[servers.technologies.pivot.status]"
}

// The name of the server to connect to, or "" when the pair has none. `text` is
// the answer of the API; `random` gives a number from 0 up to 1.
//
// The first of the pair among the BEST of the exit is what the daemon would
// have taken with this entry. When all of those come in elsewhere, it is the
// one of the pair with the lowest load. An answer with no Double VPN server of
// the exit is no answer: then any server of the pair from the panel's own list,
// as the daemon goes on with its list. NordVPN says so if it is gone.
function chooseServer(text, servers, catalog, pair, random) {
  var answer = recommended(text, catalog, pair)
  if (answer.length === 0) {
    var own = pairServers(servers, pair.entry, pair.exit, pair.protocol).filter(function(name) { return isBetween(name, catalog, pair.entry, pair.exit) })
    return own.length > 0 ? own[Math.min(own.length - 1, Math.floor(random() * own.length))] : ""
  }
  var byLoad = answer.slice().sort(function(a, b) { return a.load - b.load })
  var limit = byLoad[Math.min(BEST, byLoad.length) - 1].load
  function first(list) { return (list.filter(function(s) { return s.entry === pair.entry })[0] || { name: "" }).name }
  return first(answer.filter(function(s) { return s.load <= limit })) || first(byLoad)
}

// The Double VPN servers of the exit in an answer of the API, in its order,
// checked field by field: the API ignores a filter that it does not know, and
// says nothing of it.
function recommended(text, catalog, pair) {
  var data
  try { data = JSON.parse(String(text || "")) } catch (e) { return [] }
  function list(value) { return value instanceof Array ? value.filter(function(x) { return !!x && typeof x === "object" }) : [] }
  function isOn(what) { return !!what.pivot && what.pivot.status === "online" }
  return list(data).map(function(s) {
    var name = String(s.hostname).replace(/\.nordvpn\.com$/, "")
    var country = (list(s.locations)[0] || {}).country
    var said = list(s.specifications).filter(function(x) { return x.identifier === "entry_location_country_code" })[0]
    var entry = said ? (list(said.values)[0] || {}).value : ""
    var ok = isBetween(name, catalog, entry, pair.exit) && s.status === "online" && !!country && country.code === pair.exit
      && list(s.groups).some(function(g) { return g.id === GROUPS.Double_VPN })
      && list(s.technologies).some(function(t) { return t.id === TECHNOLOGIES[pair.protocol] && isOn(t) })
    return ok ? { name: name, entry: entry, load: typeof s.load === "number" ? s.load : 100 } : null
  }).filter(function(s) { return s !== null })
}

// Does the name of a server say that it goes in and comes out there? What goes
// into the command never means another pair than the row that was pressed.
function isBetween(name, catalog, entry, exit) {
  var t = Target.serverTarget(name, catalog)
  return t !== null && t.group === "Double_VPN" && t.entryCode === entry && t.code === exit
}

// One server as the functions below give it. `name` is what `nordvpn connect`
// takes, `group` the group it is in ("" for an ordinary one), and `works` says
// whether the protocol can use it.
function described(entry, number, protocol) {
  return { name: entry.tag + number, number: number, code: entry.code, city: entry.city, entry: entry.entry, group: groupName(entry), works: mayWork(entry, protocol) }
}

function groupName(entry) {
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
  return String(query || "").replace(/№/g, "#").replace(/›/g, "-").normalize("NFKC").replace(/[\u0660-\u0669\u06f0-\u06f9\u0966-\u096f\u09e6-\u09ef\u0be6-\u0bef]/g, function(digit) {
    var code = digit.charCodeAt(0)
    return String((code & 15) - (code < 0x900 ? 0 : 6))
  }).trim().replace(/\.nordvpn\.com$/i, "")
}

// The words and the number of a query for a server, or null when it is none: such
// a query ends with a number.
function numbered(query) {
  return /^(.*?)[\s·#]*([1-9]\d{0,5})$/.exec(plain(query))
}

// The servers that a search means, MAX_FOUND at most: "#318", "pl318", "uk318",
// "se-nl18", "Poland #318", "Warsaw 318", a country also in the user's language.
// [] for a query that does not end with a number, so a search for a place finds
// no server. As in NordVPN's app (gui/lib/widgets/searchable_servers_list.dart)
// the servers with exactly that number come first, then those whose number
// starts with it, and there are no dedicated IPs. Those of another country than
// the one that the words name (ELSEWHERE) come last. Only servers that work, and
// that have a name the panel can say (Target.serverTarget). `group` is the
// server group that the user has open, or "": the app searches in that one only,
// so its servers come before all others.
// `meant` is true for the first one when it has exactly that number and no
// other fits the words before it as well: "Poland 318", but not "#318", which
// several countries have.
function find(servers, catalog, query, protocol, group) {
  var m = numbered(query)
  if (!m) return []
  var text = Catalog.fold(m[1])
  // "sweden ›" is on its way to a pair, and not Sweden itself.
  var words = Rows.spaced(text) + (/[>-]\s*$/.test(text) ? " " : "")
  function fit(c) {
    var score = Rows.spacedScore(c, words)
    return score < 0 ? ELSEWHERE : score
  }
  var best = Math.min.apply(null, catalog.map(fit))
  // "de678" is a server of Germany or none, and never one of Sweden. A country's
  // whole name is no tag: in German "USA" is the name of the United States.
  var isTag = best !== 0 && servers.some(function(e) { return hasTag(e, text) })
  var byCode = {}
  catalog.forEach(function(c) { byCode[c.code] = c })
  var named = []
  servers.forEach(function(e) {
    // Before the names, which cost more.
    var numbers = e.numbers.filter(function(number) { return String(number).indexOf(m[2]) === 0 })
    if (numbers.length === 0) return
    var country = byCode[e.code]
    if (!country || !mayWork(e, protocol) || e.groups.indexOf(GROUPS.Dedicated_IP) !== -1 || !Target.serverTarget(e.tag + 1, catalog)) return
    var score = text === "" || hasTag(e, text) ? 0 : isTag ? -1 : nameScore(e, country, byCode[e.entry], words)
    // Another country fits better than this server and its own country do.
    if (Math.min(score, fit(country)) > best) score = ELSEWHERE
    if (score >= 0) named.push({ entry: e, numbers: numbers, score: score, special: e.tag.indexOf("-") !== -1 ? 1 : 0, country: country.local || country.name })
  })
  function order(a, b) { return a.score - b.score || a.special - b.special || a.country.localeCompare(b.country) }
  named.sort(order)
  var hits = [], rank = 0
  named.forEach(function(n, i) {
    if (i > 0 && order(named[i - 1], n) !== 0) rank++
    var open = !!group && offers(n.entry, group, protocol)
    n.numbers.forEach(function(number) {
      hits.push({ entry: n.entry, open: open, score: n.score, rank: rank, number: number, exact: String(number) === m[2] })
    })
  })
  // In a country by their number, whatever their city.
  hits.sort(function(a, b) {
    return b.open - a.open || (a.score === ELSEWHERE) - (b.score === ELSEWHERE) || b.exact - a.exact || a.rank - b.rank || a.number - b.number
  })
  function isMeant(hit) {
    return hit.exact && hit.score < ELSEWHERE && !hits.some(function(other) { return other !== hit && other.exact && other.score <= hit.score })
  }
  return hits.slice(0, MAX_FOUND).map(function(hit, i) {
    return Object.assign(described(hit.entry, hit.number, protocol), { meant: i === 0 && isMeant(hit) })
  })
}

// "uk", "gb" and "se-nl" are the start of a server's name, and "usa" stands for "us".
function hasTag(e, text) {
  return e.tag === text || (e.tag.length === 2 && (e.code.toLowerCase() === text || Catalog.CODE_ALIASES[text] === e.code))
}

// The score of a server that comes out in another country than the one that the
// text names: "canada 64" is a pair that only goes in there, "spain 3" a server in
// Port of Spain. After all others, and Enter does not take it.
var ELSEWHERE = 3

// How well a text names the servers of an entry, as Catalog.matchScore says it:
// the city, the group, or what stands before the number in `nordvpn status`:
// "Poland", "Sweden - Netherlands", "Switzerland Onion". A pair also by all that
// finds its row (Rows.namesPair), and beside the group's name the place where the
// server comes out: "double vpn netherlands". A match inside a word is none,
// since Enter can connect to the first server found.
function nameScore(e, country, entryCountry, words) {
  function label(nameOf) {
    if (entryCountry) return nameOf(entryCountry) + " - " + nameOf(country)
    return nameOf(country) + (e.groups.indexOf(GROUPS.Onion_Over_VPN) !== -1 ? " Onion" : "")
  }
  var group = groupName(e)
  var names = [label(function(c) { return c.name }), label(function(c) { return c.local || c.name }), e.city, Catalog.groupLabel(group)].map(Rows.spaced)
  var found = Rows.hitsInGroup({ group: group }, words, function(part) {
    if (entryCountry && Rows.namesCountry(entryCountry, part) && !Rows.namesCountry(country, part)) return [ELSEWHERE]
    var scores = names.map(function(name) { return Catalog.matchScore(name, part) })
    if (entryCountry && Rows.namesPair(entryCountry, country, part)) scores.push(1)
    if (part !== words) scores.push(Rows.spacedScore(country, part))
    return scores.filter(function(score) { return score >= 0 && score < 3 }).sort()
  })
  return found.length > 0 ? found[0] : -1
}
