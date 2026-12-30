.pragma library
.import "Catalog.js" as Catalog
.import "KeyLayouts.js" as KeyLayouts
.import "Labels.js" as Labels

// The rows the panel lists: the Favorites, Locations and Specialty tabs, the
// search results, and the places for auto-connect.
//
// A row for one server is on Favorites and in a search only.
//
// A row can hold others: a country its cities, a server group its countries, and
// in Double VPN a country the pairs that end there, one for each entry.
//   path    says which row it is, also where a place stands twice: its key,
//           after the path of the row it stands under. "c:US" is on Locations,
//           "g:Double_VPN/g:Double_VPN:US" under the open Double VPN
//   depth   how many rows it stands under: 0, 1 or 2
//   group   the server group its connect goes through, "" for none
// `open` is the path of the row that is open, "" for none. The rows over it are
// open too, and no other.
//
// `groups` below are the server groups of the protocol in use, each with the
// countries it has servers in: [{ group, places }] (Servers.withPlaces). In
// Double VPN each of these has its entries.
// `serverOf(name)` gives what the list of servers knows of one, or null
// (Servers.server), and `serversFor(query)` those that a query means (Servers.find).

// The rest of a row, from where it stands. `parent` is the row over it, or null.
function placed(row, parent, favorites, open) {
  row.key = Catalog.targetKey(row.target)
  row.path = (parent ? parent.path + "/" : "") + row.key
  row.depth = parent ? parent.depth + 1 : 0
  row.favorite = favorites.indexOf(row.key) !== -1
  row.expanded = row.expandable && (open + "/").indexOf(row.path + "/") === 0
  return row
}

// The path of the row over this one, "" for none.
function parentPath(path) {
  return path.slice(0, Math.max(0, path.lastIndexOf("/")))
}

// The server group that is open, also with a country in it, or "".
function openGroup(open) {
  var m = /^g:([^:/]+)(\/|$)/.exec(open)
  return m ? m[1] : ""
}

function targetIn(group, place) {
  return group ? Catalog.inGroup(group, place) : place
}

// A country, and what there is to choose in it while it is open: the pairs of
// Double VPN that end there, then the cities. NordVPN has no country with
// several of both today.
function countryRows(c, group, parent, favorites, open) {
  var pairs = c.entries && c.entries.length > 1 && !c.noPairs ? c.entries : []
  var cities = c.cities.length > 1 ? c.cities : []
  var row = placed({
    type: "country", target: targetIn(group, { kind: "country", code: c.code, name: c.name }), group: group,
    flag: Catalog.flag(c.code), title: c.local || c.name, servers: c.servers, cities: c.cities.length,
    entries: c.entries || [], opens: pairs.length > 0 ? "entries" : "cities", expandable: pairs.length + cities.length > 0
  }, parent, favorites, open)
  if (!row.expanded) return [row]
  return [row].concat(pairs.map(function(entry) { return pairRow(Catalog.pairTarget(entry, c), entry.servers, row, favorites) }),
    cities.map(function(city) { return cityRow(c, city, group, row, favorites) }))
}

// A pair of Double VPN. Like one server it is named the same everywhere, with
// both countries: "Sweden › Netherlands". Its flag is the exit, as in every row.
function pairRow(target, servers, parent, favorites) {
  return placed({ type: "pair", target: target, group: target.group, flag: Catalog.flag(target.code), servers: servers, expandable: false }, parent, favorites, "")
}

function cityRow(c, city, group, parent, favorites) {
  // With several entries nobody knows which of them this city has.
  return placed({
    type: "city", target: targetIn(group, { kind: "city", code: c.code, name: c.name, city: city.name }), group: group,
    flag: Catalog.flag(c.code), title: city.name, country: c.local || c.name, servers: city.servers,
    entries: c.entries && c.entries.length === 1 ? c.entries : [], expandable: false
  }, parent, favorites, "")
}

// A server group, and its countries while it is open.
function groupRows(g, favorites, open) {
  var row = placed({
    type: "group", target: { kind: "group", group: g.group }, group: g.group, title: Catalog.groupLabel(g.group),
    icon: Catalog.groupIcon(g.group), expandable: g.places.length > 0
  }, null, favorites, open)
  return [row].concat(row.expanded ? flat(g.places, function(c) { return countryRows(c, g.group, row, favorites, open) }) : [])
}

// One server. `known` is what serverOf() gives. Its city shows only while
// NordVPN has the server and the protocol can use it, as a place with no servers
// shows no number of them; NordVPN says why at a press.
function serverRow(target, known, favorites) {
  return placed({
    type: "server", target: Object.assign({}, target, { city: known && known.works ? known.city : "" }), group: target.group,
    flag: Catalog.flag(target.code), expandable: false
  }, null, favorites, "")
}

function flat(list, rowsOf) {
  return Array.prototype.concat.apply([], list.map(rowsOf))
}

function quickRow() {
  return { type: "quick", key: "r", path: "r", depth: 0, target: { kind: "recommended" } }
}

// A saved place with what is open under it; [] when it left the catalog.
function savedRows(key, catalog, groups, serverOf, favorites, open) {
  var t = Catalog.targetFromKey(key, catalog)
  if (!t || t.kind === "recommended") return []
  if (t.kind === "server") return [serverRow(t, serverOf(t.server), favorites)]
  if (t.kind === "pair") {
    var exit = Catalog.findCountry(groupOf(groups, t.group).places, t.code)
    var entry = exit ? Catalog.findCountry(exit.entries, t.entryCode) : null
    return [pairRow(t, entry ? entry.servers : 0, null, favorites)]
  }
  var g = t.kind === "group" ? groupOf(groups, t.group) : null
  if (g && !t.name) return groupRows(g, favorites, open)
  var c = Catalog.findCountry(catalog, t.code) || Catalog.findCountryByName(catalog, t.name)
  // With another protocol a group may have nothing there. NordVPN says so at a press.
  if (g) c = Catalog.findCountry(g.places, t.code) || Object.assign({}, c, { servers: 0, cities: [] })
  if (!t.city) return countryRows(c, g ? g.group : "", null, favorites, open)
  var city = c.cities.filter(function(x) { return x.name === t.city })[0] || { name: t.city, servers: 0 }
  return [cityRow(c, city, g ? g.group : "", null, favorites)]
}

function groupOf(groups, name) {
  return groups.filter(function(g) { return g.group === name })[0] || { group: name, places: [] }
}

// The entry of a place in Double VPN that has only one, or null.
function onlyEntry(groups, t) {
  var exit = Catalog.findCountry(groupOf(groups, t.group).places, t.code)
  return exit && exit.entries && exit.entries.length === 1 ? exit.entries[0] : null
}

// The favorites, in the order they were starred. Keys whose place left the
// catalog are skipped.
function favoriteRows(catalog, groups, serverOf, favorites) {
  return flat(favorites, function(key) { return savedRows(key, catalog, groups, serverOf, favorites, "") })
}

// The recent places, newest first: the ones that are not favorites (those
// are listed already) and not the recommended server.
function recentRows(catalog, groups, serverOf, recents, favorites) {
  return flat(unstarred(recents, favorites), function(key) { return savedRows(key, catalog, groups, serverOf, favorites, "") })
}

function unstarred(recents, favorites) {
  return recents.filter(function(key) { return favorites.indexOf(key) === -1 })
}

// The Favorites tab: the fastest server, the favorites, then the recent
// places under a header. The tab's name heads the favorites, so they get no
// header of their own. Each place says which list it is in (`list`), for
// Delete; what is open under it is in none.
function favoritesTab(catalog, groups, serverOf, favorites, recents, open) {
  function listed(keys, list) {
    return flat(keys, function(key) {
      var rows = savedRows(key, catalog, groups, serverOf, favorites, open)
      if (rows.length > 0) rows[0].list = list
      return rows
    })
  }
  var recent = listed(unstarred(recents, favorites), "recent")
  // The fastest server first, as on Locations: one key from the tab the
  // panel opens on, and the tab is never empty.
  return [quickRow()].concat(listed(favorites, "favorites"), recent.length > 0 ? [{ type: "header", label: "recent" }] : [], recent)
}

// The Locations tab: the recommended server, then every country, with no header
// while there is no server list. Headers carry a `label` key the panel
// translates; every other row is something to connect to.
function locationRows(catalog, favorites, open) {
  return [quickRow()].concat(catalog.length > 0 ? [{ type: "header", label: "countries", count: catalog.length }] : [],
    flat(catalog, function(c) { return countryRows(c, "", null, favorites, open) }))
}

// The Specialty tab: the server groups, in the client's order.
function specialtyRows(groups, favorites, open) {
  return flat(groups, function(g) { return groupRows(g, favorites, open) })
}

// The list a place for auto-connect is chosen from: what the Locations and
// the Specialty tab hold, the few groups before the many countries, or what a
// query finds there. NordVPN takes every kind of row here and refuses a single
// server, and so a pair, so the list knows of none.
function autoConnectRows(catalog, groups, open, query, layouts) {
  groups = groups.map(function(g) {
    return { group: g.group, places: g.places.map(function(c) { return Object.assign({}, c, { noPairs: true }) }) }
  })
  if (query.trim() !== "") return searchRows(catalog, groups, function() { return [] }, query, [], open, layouts, false)
  var places = locationRows(catalog, [], open)
  if (groups.length === 0) return places
  return [places[0], { type: "header", label: "specialty" }].concat(specialtyRows(groups, [], open), places.slice(1))
}

// What a query finds over every tab: places, server groups by their name or by
// a place of theirs, else pairs of Double VPN, and servers. When it finds nothing,
// what the same keys find typed on another keyboard layout (`layouts`, see
// KeyLayouts.js).
//
// What fits the query better comes first (Catalog.matchScore), since Enter takes
// it. So a group that is named goes before a place with these letters inside, but
// "de" is Germany before Dedicated IP. A place stands before the same place in a
// group, so Enter goes there as ever; but not from the Specialty tab
// (`specialty`), where the user looks at the groups: there the one that is open
// on it (`opened`) comes first of all, unless a plain place fits better. "it" is
// Italy, and not the Switzerland of Double VPN.
function searchRows(catalog, groups, serversFor, query, favorites, open, layouts, specialty, opened) {
  opened = opened || ""
  if (specialty) {
    groups = groups.filter(function(g) { return g.group === opened }).concat(groups.filter(function(g) { return g.group !== opened }))
  }
  function found(q) {
    var servers = serversFor(q).map(function(s) {
      return Object.assign(serverRow(Catalog.targetFromKey("s:" + s.name, catalog), s, favorites), { meant: s.meant })
    })
    var rows = foundPlaces(q)
    return servers.length === 0 ? rows : rows.concat([{ type: "header", label: "servers" }], servers)
  }
  function foundPlaces(q) {
    var hits = Catalog.search(catalog, q)
    var places = hitRows(hits, "", favorites, open)
    function asGood(score) { return hits.length === 0 || score <= hits[0].score }
    var named = groups.filter(function(g) { return isNamed(g, q) })
    var byName = named.some(function(g) { return asGood(Catalog.matchScore(Catalog.groupLabel(g.group), Catalog.fold(q.trim()))) })
    var score = -1
    var inGroups = byName ? [] : flat(groups, function(g) {
      var found = searchGroup(g, q)
      // That of the first row under the header.
      if (score < 0 && found.length > 0) score = found[0].score
      return hitRows(found, g.group, favorites, open).concat(entryHits(g, q, favorites, specialty && (opened === "" || opened === g.group)))
    })
    inGroups = inGroups.concat(flat(named, function(g) { return groupRows(g, favorites, open) }))
    if (places.length + inGroups.length === 0) inGroups = flat(groups, function(g) { return pairHits(g, q, favorites) })
    if (inGroups.length === 0) return places
    var groupsFirst = byName || places.length === 0 || (specialty && score >= 0 && asGood(score))
    inGroups.unshift({ type: "header", label: "specialty" })
    if (!groupsFirst) return places.concat(inGroups)
    return places.length === 0 ? inGroups : inGroups.concat([{ type: "header", label: "places" }], places)
  }
  var rows = found(query)
  // With us,de "cz50" is never cy50: what stands before the number names a
  // country, so it was typed on the right layout and there is no such server.
  var known = Catalog.search(catalog, query.replace(/[\s#]*\d+$/, "")).length > 0
  var retyped = rows.length === 0 && !known ? KeyLayouts.retypings(query, layouts) : []
  for (var i = 0; rows.length === 0 && i < retyped.length; i++) rows = found(retyped[i])
  return rows
}

function hitRows(hits, group, favorites, open) {
  return flat(hits, function(hit) {
    return hit.city ? [cityRow(hit.country, hit.city, group, null, favorites)] : countryRows(hit.country, group, null, favorites, open)
  })
}

// Does a text name the group, by the start of a word: "double", "vpn", "over v"?
function isNamed(g, text) {
  var q = text.trim().toLowerCase()
  return q !== "" && (" " + Catalog.groupLabel(g.group).toLowerCase()).indexOf(" " + q) !== -1
}

// What `hitsFor(text)` finds for the query, else for what stands before or after
// the group's name in it: "netherlands", "double netherlands", "netherlands
// double vpn". Beside a place the name has three letters or more: "sweden d" is
// on its way to Denmark. With `alone` false a query without the name has none.
function hitsInGroup(g, query, hitsFor, alone) {
  var hits = alone === false ? [] : hitsFor(query)
  var words = query.trim().split(/\s+/)
  function names(text) { return text.length > 2 && isNamed(g, text) }
  for (var i = 1; hits.length === 0 && i < words.length; i++) {
    var before = words.slice(0, i).join(" "), after = words.slice(i).join(" ")
    if (names(before)) hits = hitsFor(after)
    else if (names(after)) hits = hitsFor(before)
  }
  return hits
}

function searchGroup(g, query) {
  return hitsInGroup(g, query, function(text) { return Catalog.search(g.places, text) })
}

function pairHits(g, query, favorites) {
  return hitsInGroup(g, query, function(text) { return pairsFor(g, text, favorites) })
}

// "double vpn sweden" can mean the way in too, so the pairs that go in through
// Sweden stand after the place where it comes out. Without the group's name they
// do so where the user looks at the group (`looked`), on the Specialty tab with
// no other group open, and for "sweden ›" everywhere, which is on its way to a
// pair. The text names no exit, so Enter takes none of them before the user picks
// one (firstIsMeant).
function entryHits(g, query, favorites, looked) {
  return hitsInGroup(g, query, function(text) {
    return pairsWhere(g, favorites, function(entry) { return namesCountry(entry, spaced(text)) })
      .map(function(row) { return Object.assign(row, { meant: false }) })
  }, looked || /[›>]\s*$/.test(query))
}

// A name as the search for pairs compares it: a hyphen can stand between two
// countries and inside a name ("Royaume-Uni › Pays-Bas").
function spaced(name) { return Catalog.fold(name).replace(/[\s›>-]+/g, " ").trim() }

function countryScore(c, text) {
  return text === "" ? -1 : Catalog.countryScore({ code: c.code, name: spaced(c.name), local: spaced(c.local) }, text)
}

function namesCountry(c, text) {
  var score = countryScore(c, text)
  return score >= 0 && score < 3
}

// The pairs of a group that `wanted(entry, exit)` takes.
function pairsWhere(g, favorites, wanted) {
  return flat(g.places, function(c) {
    if (!c.entries || c.noPairs) return []
    return c.entries.filter(function(entry) { return wanted(entry, c) })
      .map(function(entry) { return pairRow(Catalog.pairTarget(entry, c), entry.servers, null, favorites) })
  })
}

// The pairs of Double VPN for "sweden netherlands", "se-nl" or "Sweden ›
// Netherlands": the entry first, as they are written everywhere.
function pairsFor(g, text, favorites) {
  return pairsWhere(g, favorites, function(entry, exit) { return namesPair(entry, exit, text) })
}

function namesPair(entry, exit, text) {
  var words = spaced(text).split(" ")
  return words.some(function(word, i) { return i > 0 && namesCountry(entry, words.slice(0, i).join(" ")) && namesCountry(exit, words.slice(i).join(" ")) })
}

function isSelectable(row) {
  return !!row && row.type !== "header"
}

// Is this the same row in a newer list? A country has no code before the API's
// catalog is there, only its name, which it has in every server group too.
function sameRow(a, b) {
  if (a.type !== b.type || a.list !== b.list || a.group !== b.group) return false
  return a.path === b.path || (a.type === "country" && a.depth + b.depth === 0 && !(a.target.code && b.target.code) && a.target.name === b.target.name)
}

// Where the row at `index` of the list `before` stands in `rows`: -1 when it
// is gone, `index` when there was no place at it.
function follow(rows, before, index) {
  var row = before[index]
  if (!isSelectable(row)) return index
  for (var i = 0; i < rows.length; i++) if (sameRow(row, rows[i])) return i
  return -1
}

// The row over the one at `index`, or -1.
function parentIndex(rows, index) {
  var depth = rows[index] ? rows[index].depth : 0
  for (var i = index - 1; depth > 0 && i >= 0; i--) if (rows[i].depth < depth) return i
  return -1
}

function standsUnder(row) {
  return !!row && row.depth > 0
}

// The open row that a list keeps in sight over the rows under it, or -1. It
// covers the row at `top`, the last that has reached the top of the list, so
// the first one that shows by more than a half (`next`) says whose rows they are.
function headIndex(rows, top, next) {
  return parentIndex(rows, [next, top + 1, top].filter(function(i) { return standsUnder(rows[i]) })[0])
}

// The kept row stands alone, so it says its group: "Obfuscated › United States".
function head(rows, index) {
  return Object.assign({}, rows[index], { depth: 0 })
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

// Does Enter take the first result of a search at once? A place yes. A server
// only when the query names it and no other: after a half-typed number, and
// after "#318" that several countries have, the user picks the row. So it is with
// a pair when the query names only its entry.
function firstIsMeant(rows) {
  var first = rows[firstSelectable(rows)]
  return !first || (first.type === "server" ? first.meant : first.meant !== false)
}

function firstSelectable(rows) {
  for (var i = 0; i < rows.length; i++) if (isSelectable(rows[i])) return i
  return -1
}

function lastSelectable(rows) {
  for (var i = rows.length - 1; i >= 0; i--) if (isSelectable(rows[i])) return i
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
  // At most 50: the oldest go, so the one just starred stays.
  return out.slice(-50)
}

function pushRecent(list, key, max) {
  var src = list instanceof Array ? list : []
  // The fastest server is never a recent place: it would take a slot unseen.
  if (key === "r") return src.filter(function(k) { return typeof k === "string" })
  var out = [key]
  for (var i = 0; i < src.length && out.length < (max || 6); i++)
    if (typeof src[i] === "string" && src[i] !== key) out.push(src[i])
  return out
}

// Is this row the connection? While a connect runs, the row it goes to;
// otherwise the one `nordvpn status` describes. `vpn` is the Service.
function isCurrent(row, vpn) {
  if (!row || !row.target) return false
  if (vpn.connecting) return leadsTo(row, vpn.pendingKey)
  // Through the fastest server or a group, that way in is the connection,
  // not the country it landed in.
  var via = Catalog.wayInTarget(vpn)
  if (via && (via.kind === "recommended" || via.kind === "group")) return vpn.connected && leadsTo(row, vpn.wayInKey)
  return Catalog.targetMatchesStatus(row.target, vpn.status, vpn.apiServer)
}

// Is this the row of a key, or of the group or its country that the key is a
// place of? A pair is one of its exit.
function leadsTo(row, key) {
  var exit = /^p:[A-Z]{2}:([A-Z]{2})$/.exec(key)
  return (key + ":").indexOf(row.key + ":") === 0 || (exit !== null && leadsTo(row, "g:Double_VPN:" + exit[1]))
}

// A place in a server group, or a server of it, that stands under no row of the
// group, on Favorites and in a search: the row itself has to say which group.
function namesGroup(row) {
  return !!row.group && row.type !== "group" && row.depth === 0
}

// Is the title of a row the way through Double VPN, "Sweden › Netherlands"? A place
// in this group that stands alone says it with "Any country" for the entry that
// NordVPN picks. "Double VPN › Sweden" read as "in through Sweden".
function isWay(row) {
  return row.type === "pair" || (namesGroup(row) && row.group === "Double_VPN" && row.type !== "server")
}

// The glyph before a row's title: the flag where there is one, but the icon of
// the group for a place that would look like the same place without it.
function lead(row) {
  if (!row) return ""
  if (row.type === "quick") return Catalog.QUICK
  if (row.type === "group") return row.icon
  if (namesGroup(row)) return Catalog.groupIcon(row.group)
  if (row.flag) return row.flag
  if (row.type === "city") return "\u{F034E}"
  return row.type === "country" ? Catalog.GLOBE : ""
}

function leadIsFlag(row) {
  return !!row && !!row.flag && !namesGroup(row)
}

// How Double VPN gets to a country that stands under it: "Sweden › Denmark" with one entry,
// else "Any of 3 countries › Netherlands", since NordVPN picks one. "" when the
// row is not in Double VPN.
function reach(row, tr) {
  var entries = row.entries || []
  if (entries.length === 0) return ""
  var from = entries.length === 1 ? entries[0].local || entries[0].name : tr.tn("entries.any", entries.length, tr.num(entries.length))
  return Labels.wayTo(from, row.title, tr)
}

// The line under a row's title. `tr` is the panel's translator.
function subtitle(row, tr) {
  if (!row) return ""
  if (row.type === "quick") return tr.t("quick.help")
  // While Double VPN is open its line says how to read those of its rows. The
  // other groups have the panel's text, if there is one (LocationRow.qml).
  if (row.type === "group") return row.expanded && row.group === "Double_VPN" ? tr.t("group.Double_VPN.order") : ""
  if (row.type === "header") return ""
  if (row.type === "server") return [Catalog.groupLabel(row.group), row.target.city].filter(function(part) { return part !== "" }).join(" · ")
  if (row.type === "country" && row.depth > 0 && reach(row, tr) !== "") return reach(row, tr)
  var parts = []
  if (isWay(row) && row.depth === 0) parts.push(Catalog.groupLabel(row.group))
  if (row.type === "city" && row.depth === 0) parts.push(row.country)
  // A city of Double VPN has its country here, and in some languages no room for more.
  if (row.servers > 0 && !(row.type === "city" && isWay(row))) parts.push(tr.tn("servers", row.servers, tr.num(row.servers)))
  if (row.type === "country" && row.cities > 1 && !isWay(row)) parts.push(tr.tn("cities", row.cities, tr.num(row.cities)))
  return parts.join(" · ")
}

function title(row, tr) {
  if (!row) return ""
  if (row.type === "server" || row.type === "pair") return Labels.targetLabel(row.target, tr)
  if (row.type === "quick") return tr.t("quick.title")
  if (row.type === "header") {
    if (row.label === "countries") return tr.tn("header.countries", row.count, tr.num(row.count))
    return tr.t("header." + row.label)
  }
  if (isWay(row)) return Labels.wayTo(row.entries && row.entries.length === 1 ? row.entries[0].local || row.entries[0].name : "", row.title, tr)
  return namesGroup(row) ? tr.t("placeInGroup", Catalog.groupLabel(row.group), row.title) : String(row.title || "")
}
