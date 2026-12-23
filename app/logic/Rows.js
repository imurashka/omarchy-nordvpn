.pragma library
.import "Catalog.js" as Catalog
.import "KeyLayouts.js" as KeyLayouts

// The rows the panel lists: the Favorites and Locations tabs, the search
// results, the Specialty cards, and the favorites and recents behind them.

function countryRow(c, favorites, expanded) {
  var t = { kind: "country", code: c.code, name: c.name }
  return {
    type: "country", key: Catalog.targetKey(t), target: t, flag: Catalog.flag(c.code), title: c.local || c.name,
    servers: c.servers, cities: c.cities.length,
    favorite: favorites.indexOf(Catalog.targetKey(t)) !== -1,
    expandable: c.cities.length > 1, expanded: expanded === c.code
  }
}

function cityRow(c, city, favorites, nested) {
  var t = { kind: "city", code: c.code, name: c.name, city: city.name }
  return {
    type: "city", key: Catalog.targetKey(t), target: t, flag: Catalog.flag(c.code), title: city.name,
    country: c.local || c.name, servers: city.servers, nested: nested === true,
    favorite: favorites.indexOf(Catalog.targetKey(t)) !== -1
  }
}

function rowForKey(key, catalog, favorites) {
  var t = Catalog.targetFromKey(key, catalog)
  if (!t) return null
  if (t.kind === "recommended") return { type: "quick", key: "r", target: t }
  if (t.kind === "group") return groupRow(t.group, favorites)
  var c = Catalog.findCountry(catalog, t.code) || Catalog.findCountryByName(catalog, t.name)
  if (!c) return null
  if (t.kind === "country") {
    var row = countryRow(c, favorites, "")
    row.expandable = false
    return row
  }
  for (var i = 0; i < c.cities.length; i++) if (c.cities[i].name === t.city) return cityRow(c, c.cities[i], favorites, false)
  return null
}

// The favorites, in the order they were starred. Keys whose place left the
// catalog are skipped.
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
// With no query: the recommended server, then every country, the expanded
// one followed by its cities. With a query: the matches, favorites
// included; when it matches nothing, the matches of the same keys typed on
// another keyboard layout (`layouts`, see KeyLayouts.js).
function locationRows(catalog, query, favorites, expandedCode, layouts) {
  var favs = favorites instanceof Array ? favorites : []
  var rows = []
  if (String(query || "").trim() !== "") {
    var hits = Catalog.search(catalog, query)
    var retyped = hits.length === 0 ? KeyLayouts.retypings(query, layouts) : []
    for (var k = 0; hits.length === 0 && k < retyped.length; k++) hits = Catalog.search(catalog, retyped[k])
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
  rows.push({ type: "header", label: "countries", count: catalog.length })
  for (var i = 0; i < catalog.length; i++) {
    var c = catalog[i]
    var row = countryRow(c, favs, expandedCode)
    rows.push(row)
    if (row.expanded) for (var j = 0; j < c.cities.length; j++) rows.push(cityRow(c, c.cities[j], favs, true))
  }
  return rows
}

// The recent places, newest first: the ones that are not favorites (those
// are listed already) and not the recommended server.
function recentRows(catalog, recents, favorites) {
  var favs = favorites instanceof Array ? favorites : []
  var rec = recents instanceof Array ? recents : []
  var out = []
  for (var r = 0; r < rec.length; r++) {
    if (favs.indexOf(rec[r]) !== -1 || rec[r] === "r") continue
    var row = rowForKey(rec[r], catalog, favs)
    if (row) out.push(row)
  }
  return out
}

// The Favorites tab: the fastest server, the favorites, then the recent
// places under a header.
// The tab's name heads the favorites, so they get no header of their own.
// Each place says which list it is in (`list`), for Delete; a country with
// cities opens as in the Locations list (`expandedCode`), its cities under it.
function favoritesTab(catalog, favorites, recents, expandedCode) {
  var favs = favorites instanceof Array ? favorites : []
  function listed(rows, list) {
    var out = []
    rows.forEach(function(r) {
      r.list = list
      out.push(r)
      if (r.type !== "country") return
      var c = Catalog.findCountry(catalog, r.target.code)
      if (!c) return
      r.expandable = c.cities.length > 1
      r.expanded = r.expandable && expandedCode === c.code
      if (r.expanded) for (var i = 0; i < c.cities.length; i++) out.push(cityRow(c, c.cities[i], favs, true))
    })
    return out
  }
  // The fastest server first, as on Locations: one key from the tab the
  // panel opens on, and the tab is never empty.
  var fav = [{ type: "quick", key: "r", target: { kind: "recommended" } }].concat(listed(favoriteRows(catalog, favorites), "favorites"))
  var rec = listed(recentRows(catalog, recents, favorites), "recent")
  return rec.length > 0 ? fav.concat([{ type: "header", label: "recent" }], rec) : fav
}

// The list a place for auto-connect is chosen from: what the Locations and
// the Specialty tab hold, the few groups before the many countries.
function autoConnectRows(catalog, groupRows, expandedCode) {
  var places = locationRows(catalog, "", [], expandedCode)
  if (groupRows.length === 0) return places
  return [places[0], { type: "header", label: "specialty" }].concat(groupRows, places.slice(1))
}

// What a query finds over every tab: the specialty groups whose name holds
// it, then the places (locationRows). With groups found, each part gets a
// header; without, the places stand alone, as in the Locations tab.
function searchRows(catalog, query, favorites, expandedCode, layouts, groupRows) {
  var places = locationRows(catalog, query, favorites, expandedCode, layouts)
  var q = String(query || "").trim().toLowerCase()
  var groups = q === "" ? [] : (groupRows || []).filter(function(g) { return (g.title + " " + g.short).toLowerCase().indexOf(q) !== -1 })
  if (groups.length === 0) return places
  var rows = [{ type: "header", label: "specialty" }].concat(groups)
  return places.length > 0 ? rows.concat([{ type: "header", label: "places" }], places) : rows
}

function isSelectable(row) {
  return !!row && row.type !== "header"
}

// Is this the same row in a newer list? Its key alone does not say it: on
// Favorites a city can be a favorite and stand under its country too. A country
// has no code before the API's catalog is there, only its name.
function sameRow(a, b) {
  if (a.type !== b.type || a.list !== b.list || !!a.nested !== !!b.nested) return false
  return a.key === b.key || (a.type === "country" && !(a.target.code && b.target.code) && a.target.name === b.target.name)
}

// Where the row at `index` of the list `before` stands in `rows`: -1 when it
// is gone, `index` when there was no place at it.
function follow(rows, before, index) {
  var row = before[index]
  if (!isSelectable(row)) return index
  for (var i = 0; i < rows.length; i++) if (sameRow(row, rows[i])) return i
  return -1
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

// A Specialty row: a server group to connect through.
function groupRow(group, favorites) {
  var t = { kind: "group", group: group }
  var key = Catalog.targetKey(t)
  return { type: "group", key: key, target: t, title: Catalog.groupLabel(group), short: Catalog.groupShort(group), icon: Catalog.groupIcon(group), favorite: favorites.indexOf(key) !== -1 }
}

// Is this row the connection? While a connect runs, the row it goes to;
// otherwise the one `nordvpn status` describes. `vpn` is the Service.
function isCurrent(row, vpn) {
  if (!row || !row.target) return false
  if (vpn.connecting) return row.key === Catalog.savedKey(vpn.pendingKey)
  // Through the fastest server or a group, that way in is the connection,
  // not the country it landed in.
  var via = Catalog.wayInTarget(vpn)
  if (via && (via.kind === "recommended" || via.kind === "group")) return vpn.connected && row.key === Catalog.savedKey(vpn.wayInKey)
  return Catalog.targetMatchesStatus(row.target, vpn.status)
}

// The glyph before a row's title: the flag where there is one.
function lead(row) {
  if (!row) return ""
  if (row.type === "quick") return Catalog.QUICK
  if (row.type === "group") return row.icon
  if (row.flag) return row.flag
  if (row.type === "city") return "\u{F034E}"
  return row.type === "country" ? Catalog.GLOBE : ""
}

function leadIsFlag(row) {
  return !!row && !!row.flag && (row.type === "country" || row.type === "city")
}

// The line under a row's title. `tr` is the panel's translator.
function subtitle(row, tr) {
  if (!row) return ""
  if (row.type === "quick") return tr.t("quick.help")
  if (row.type === "group" || row.type === "header") return ""
  var parts = []
  if (row.type === "city" && !row.nested) parts.push(row.country)
  if (row.servers > 0) parts.push(tr.tn("servers", row.servers, tr.num(row.servers)))
  if (row.type === "country" && row.cities > 1) parts.push(tr.tn("cities", row.cities, tr.num(row.cities)))
  return parts.join(" · ")
}

function title(row, tr) {
  if (!row) return ""
  if (row.type === "quick") return tr.t("quick.title")
  if (row.type === "header") {
    if (row.label === "countries") return tr.tn("header.countries", row.count, tr.num(row.count))
    return tr.t("header." + row.label)
  }
  return String(row.title || "")
}
