// Tests for Rows.js. Run: node --test tests/
import { test } from "node:test"
import assert from "node:assert/strict"
import { load } from "./load.mjs"
import { catalog, connectedText, markup, tr, vpn } from "./fixtures.mjs"

const Rows = load("Rows.js")
const Catalog = load("Catalog.js")
const Target = load("Target.js")

// The server groups with their places, as Servers.withPlaces gives them.
const country = code => catalog.find(c => c.code === code)
const DOUBLE = { group: "Double_VPN", places: [{ ...country("DE"), servers: 3, cities: country("DE").cities.slice(1, 2) }, { ...country("US"), servers: 5 }] }
const ONION = { group: "Onion_Over_VPN", places: [{ ...country("DE"), servers: 2, cities: country("DE").cities.slice(0, 1) }] }
const P2P = { group: "P2P", places: [] }
const groups = [P2P, DOUBLE, ONION]
// No server is asked for, or known.
const unlisted = () => null
const noServers = () => []
const search = (query, open = "", layouts = null, specialty = false) => Rows.searchRows(catalog, groups, noServers, query, [], open, layouts, specialty, specialty ? Rows.openGroup(open) : "")
const names = rows => rows.map(r => r.type === "header" ? "header:" + r.label : r.key)

test("location rows: quick, countries, expansion", () => {
  const rows = Rows.locationRows(catalog, ["t:DE:Berlin", "c:US"], "c:DE")
  const types = rows.map(r => r.type + (r.label ? ":" + r.label : ""))
  assert.deepEqual(types.slice(0, 3), ["quick", "header:countries", "country"])
  const de = rows.findIndex(r => r.type === "country" && r.target.code === "DE")
  assert.equal(rows[de].expanded, true)
  assert.deepEqual(rows.slice(de + 1, de + 4).map(r => r.title), ["Berlin", "Frankfurt", "Hamburg"])
  assert.equal(rows[de + 1].depth, 1)
  const us = rows.find(r => r.type === "country" && r.target.code === "US")
  assert.equal(us.favorite, true)
})

test("the Specialty tab: a group opens its countries, a country its cities, one of each at a time", () => {
  const shape = (open, favorites = []) => Rows.specialtyRows(groups, favorites, open).map(r => "  ".repeat(r.depth) + Rows.title(r, tr))
  assert.deepEqual(shape(""), ["P2P", "Double VPN", "Onion Over VPN"])
  assert.deepEqual(shape("g:Double_VPN"), ["P2P", "Double VPN", "  Germany", "  United States", "Onion Over VPN"])
  assert.deepEqual(shape("g:Double_VPN/g:Double_VPN:US"), ["P2P", "Double VPN", "  Germany", "  United States", "    New York", "    Seattle", "Onion Over VPN"])
  // A group whose places nobody knows, and a country with one city, do not open.
  assert.deepEqual(Rows.specialtyRows(groups, [], "g:Double_VPN").map(r => r.expandable), [false, true, false, true, true])
  // The country is the group's: its servers, its key, its star. The plain one is another place.
  const german = Rows.specialtyRows(groups, ["g:Double_VPN:DE", "c:US"], "g:Double_VPN").filter(r => r.type === "country")
  assert.deepEqual(german.map(r => [r.key, r.servers, r.favorite]), [["g:Double_VPN:DE", 3, true], ["g:Double_VPN:US", 5, false]])
  assert.deepEqual(Target.connectArgs(german[0].target), ["connect", "--group", "Double_VPN", "de"])
})

// Germany can be reached through two countries, the United States through one.
const entry = (code, servers) => ({ ...country(code), servers, cities: [] })
const PAIRS = [{ group: "Double_VPN", places: [{ ...DOUBLE.places[0], entries: [entry("AD", 2), entry("US", 1)] }, { ...DOUBLE.places[1], entries: [entry("DE", 5)] }] }]

test("a country of Double VPN opens its entries, and its cities when there is one entry; both when it has several of both", () => {
  const shape = (groups, open) => Rows.specialtyRows(groups, [], open).map(r => "  ".repeat(r.depth) + r.key)
  assert.deepEqual(shape(PAIRS, "g:Double_VPN/g:Double_VPN:DE"), ["g:Double_VPN", "  g:Double_VPN:DE", "    p:AD:DE", "    p:US:DE", "  g:Double_VPN:US"])
  assert.deepEqual(shape(PAIRS, "g:Double_VPN/g:Double_VPN:US").slice(2), ["  g:Double_VPN:US", "    g:Double_VPN:US:New York", "    g:Double_VPN:US:Seattle"])
  assert.deepEqual(Rows.specialtyRows(PAIRS, [], "g:Double_VPN").map(r => r.opens), [undefined, "entries", "cities"])
  const both = [{ group: "Double_VPN", places: [{ ...PAIRS[0].places[0], cities: country("DE").cities.slice(0, 2) }] }]
  assert.deepEqual(shape(both, "g:Double_VPN/g:Double_VPN:DE").slice(2), ["    p:AD:DE", "    p:US:DE", "    g:Double_VPN:DE:Berlin", "    g:Double_VPN:DE:Frankfurt"])
})

test("how a country of Double VPN is reached: through its one entry, or any of several; a pair and a favorite say it too", () => {
  const said = rows => rows.map(r => [Rows.title(r, tr), Rows.subtitle(r, tr)])
  assert.deepEqual(said(Rows.specialtyRows(PAIRS, [], "g:Double_VPN/g:Double_VPN:DE")), [
    ["Double VPN", "group.Double_VPN.order"], ["Germany", "placeInGroup|entries.any#2|2|Germany"],
    ["placeInGroup|Andorra|Germany", "servers#2|2"], ["placeInGroup|United States|Germany", "servers#1|1"],
    ["United States", "placeInGroup|Germany|United States"]])
  assert.equal(Rows.subtitle(Rows.specialtyRows(PAIRS, [], "")[0], tr), "", "the closed group has the panel's own line")
  const saved = Rows.favoriteRows(catalog, PAIRS, unlisted, ["p:AD:DE", "p:DE:US", "g:Double_VPN:US:Seattle", "g:Double_VPN:DE", "p:XX:DE"])
  assert.deepEqual(said(saved), [["placeInGroup|Andorra|Germany", "Double VPN · servers#2|2"], ["placeInGroup|Germany|United States", "Double VPN · servers#5|5"],
    ["placeInGroup|Germany|Seattle", "Double VPN · United States"],
    ["placeInGroup|entries.anyCountry|Germany", "Double VPN · servers#3|3"]])
  // With one entry a place says it, in the head and in Settings too (Panel.located).
  assert.deepEqual(["g:Double_VPN:US:Seattle", "g:Double_VPN:US", "g:Double_VPN:DE"].map(key => Rows.onlyEntry(PAIRS, Target.targetFromKey(key, catalog))?.code), ["DE", "DE", undefined])
  assert.deepEqual(saved.slice(0, 2).map(Rows.lead), Array(2).fill(Catalog.groupIcon("Double_VPN")))
})

test("a pair that is connected or connecting marks what it stands under, and not the pair beside it", () => {
  const status = connectedText.replace("Germany #1234", "United States - Germany #10")
  const marked = way => Rows.specialtyRows(PAIRS, [], "g:Double_VPN/g:Double_VPN:DE").filter(r => Rows.isCurrent(r, vpn(status, way))).map(r => r.key)
  assert.deepEqual(marked({ connecting: true, pendingKey: "p:US:DE" }), ["g:Double_VPN", "g:Double_VPN:DE", "p:US:DE"])
  assert.deepEqual(marked({ wayInKey: "p:US:DE" }), ["g:Double_VPN", "g:Double_VPN:DE", "p:US:DE"])
  assert.deepEqual(marked({ wayInKey: "g:Double_VPN:DE" }), ["g:Double_VPN", "g:Double_VPN:DE"], "NordVPN has picked the entry")
})

test("a search for two countries finds the pair, the entry first, when it finds nothing else; not for auto-connect", () => {
  const found = q => names(Rows.searchRows(catalog, PAIRS, noServers, q, [], "", null, false))
  for (const q of ["united states germany", "us de", "us-de", "United States › Germany"]) assert.deepEqual(found(q), ["header:specialty", "p:US:DE"], q)
  assert.deepEqual(found("germany united states"), ["header:specialty", "p:DE:US"])
  // The group's name may stand there too. One letter of it is a half-typed country.
  for (const q of ["double vpn us germany", "us germany double", "united states g"]) assert.deepEqual(found(q), ["header:specialty", "p:US:DE"], q)
  for (const q of ["germany netherlands", "germany germany", "us xx", "-", "› germany"]) assert.deepEqual(found(q).filter(k => k.startsWith("p:")), [], q)
  assert.deepEqual(found("united states")[0], "c:US", "a country of two words is no pair")
  assert.deepEqual(Rows.autoConnectRows(catalog, PAIRS, "", "us-de", null), [])
  const list = Rows.autoConnectRows(catalog, PAIRS, "g:Double_VPN/g:Double_VPN:DE", "", null).filter(r => r.group)
  assert.deepEqual(list.map(r => [r.key, r.expandable]), [["g:Double_VPN", true], ["g:Double_VPN:DE", false], ["g:Double_VPN:US", true]])
  assert.equal(Rows.subtitle(list[1], tr), "placeInGroup|entries.any#2|2|Germany")
})

test("a search for a country in Double VPN finds both ways: out there, then in there, which Enter does not take unseen", () => {
  const search = (q, specialty = false) => Rows.searchRows(catalog, PAIRS, noServers, q, [], "", null, specialty)
  for (const q of ["double vpn germany", "germany double", "double vpn de"]) assert.deepEqual(names(search(q)), ["header:specialty", "g:Double_VPN:DE", "p:DE:US"], q)
  assert.equal(Rows.firstIsMeant(search("double vpn germany")), true, "the first is the place where it comes out")
  // Andorra is an entry only, and an arrow says that the exit comes next.
  for (const q of ["double vpn andorra", "andorra ›", "andorra >"]) {
    assert.deepEqual(names(search(q)).filter(k => k !== "c:AD"), ["header:specialty", "p:AD:DE"], q)
    assert.equal(Rows.firstIsMeant(search(q)), false, q)
  }
  assert.equal(Rows.firstIsMeant(search("andorra › germany")), true, "both countries are named")
  // The country alone finds the places as before; on the Specialty tab the user looks at the groups.
  assert.deepEqual(names(search("germany")), ["c:DE", "header:specialty", "g:Double_VPN:DE"])
  assert.deepEqual(names(search("germany", true)), ["header:specialty", "g:Double_VPN:DE", "p:DE:US", "header:places", "c:DE"])
  assert.deepEqual(names(Rows.searchRows(catalog, PAIRS, noServers, "germany", [], "", null, true, "Onion_Over_VPN")), ["header:specialty", "g:Double_VPN:DE", "header:places", "c:DE"], "another group is open")
  assert.deepEqual(names(Rows.autoConnectRows(catalog, PAIRS, "", "double germany", null)), ["header:specialty", "g:Double_VPN:DE"])
})

test("a pair is found by names with a hyphen, as many languages write countries", () => {
  const local = Catalog.localize(catalog, c => ({ DE: "Pays-Bas", US: "Royaume-Uni" })[c.code] || c.name)
  const place = (code, entries) => ({ ...local.find(c => c.code === code), entries: entries.map(e => ({ ...local.find(c => c.code === e), servers: 1 })) })
  const pairs = [{ group: "Double_VPN", places: [place("DE", ["US", "AD"]), place("US", ["DE"])] }]
  for (const q of ["Royaume-Uni › Pays-Bas", "royaume-uni pays-bas", "royaume uni pays bas", "us-pays-bas"])
    assert.deepEqual(names(Rows.searchRows(local, pairs, noServers, q, [], "", null, false)), ["header:specialty", "p:US:DE"], q)
})

test("a flag says where the VPN comes out, also in the rows of the pairs, as in those of the cities", () => {
  const rows = Rows.specialtyRows(PAIRS, [], "g:Double_VPN/g:Double_VPN:DE")
  assert.deepEqual(rows.filter(r => r.type === "pair").map(Rows.lead), ["🇩🇪", "🇩🇪"])
  assert.deepEqual(rows.filter(r => r.type === "country").map(Rows.lead), ["🇩🇪", "🇺🇸"])
})

test("what is open: its path, the row over a row, and the one that is kept in sight", () => {
  const rows = Rows.specialtyRows(groups, [], "g:Double_VPN/g:Double_VPN:US")
  assert.deepEqual(rows.filter(r => r.expanded).map(r => r.path), ["g:Double_VPN", "g:Double_VPN/g:Double_VPN:US"])
  assert.deepEqual(rows.map(r => Rows.parentPath(r.path)), ["", "", "g:Double_VPN", "g:Double_VPN", "g:Double_VPN/g:Double_VPN:US", "g:Double_VPN/g:Double_VPN:US", ""])
  assert.deepEqual(rows.map((r, i) => Rows.parentIndex(rows, i)), [-1, -1, 1, 1, 3, 3, -1])
  // `next` is the first row that shows; past the last city the group is kept again, and then nothing.
  assert.deepEqual([[0, 1], [1, 2], [2, 3], [2, 4], [3, 4], [4, 5], [5, 6], [6, 7]].map(([top, next]) => Rows.headIndex(rows, top, next)), [-1, 1, 1, 3, 3, 3, 3, -1])
  assert.equal(Rows.title(Rows.head(rows, 3), tr), "placeInGroup|entries.anyCountry|United States")
  // On Favorites a group can be open while a country of it is a favorite too.
  const both = Rows.favoritesTab(catalog, groups, unlisted, ["g:Double_VPN:US", "g:Double_VPN"], [], "g:Double_VPN")
  assert.deepEqual(both.filter(r => r.expanded).map(r => r.path), ["g:Double_VPN"])
  assert.deepEqual(both.map(r => r.depth), [0, 0, 0, 1, 1])
})

test("a group in a country is told from the plain country: the group's icon and name, no flag", () => {
  const [, plain, inGroup, city] = Rows.favoritesTab(catalog, groups, unlisted, ["c:US", "g:Double_VPN:US", "g:Double_VPN:US:Seattle"], [], "")
  assert.deepEqual([plain, inGroup].map(r => [Rows.title(r, tr), Rows.leadIsFlag(r)]), [["United States", true], ["placeInGroup|entries.anyCountry|United States", false]])
  assert.equal(Rows.lead(inGroup), Catalog.groupIcon("Double_VPN"))
  assert.deepEqual([Rows.title(city, tr), Rows.subtitle(city, tr)], ["placeInGroup|entries.anyCountry|Seattle", "Double VPN · United States"])
  assert.equal(Rows.subtitle(inGroup, tr), "Double VPN · servers#5|5")
  // With a protocol that has nothing there the place stays, and says nothing it does not know.
  const lost = Rows.favoriteRows(catalog, [], unlisted, ["g:Double_VPN:US", "g:Double_VPN:US:Seattle"])
  assert.deepEqual(lost.map(r => [Rows.title(r, tr), Rows.subtitle(r, tr), r.expandable]),
    [["placeInGroup|entries.anyCountry|United States", "Double VPN", false], ["placeInGroup|entries.anyCountry|Seattle", "Double VPN · United States", false]])
  // Any other group has no entry: there the arrow goes from the group to the place.
  const onion = Rows.favoriteRows(catalog, [], unlisted, ["g:Onion_Over_VPN:US"])
  assert.equal(Rows.title(onion[0], tr), "placeInGroup|Onion Over VPN|United States")
})

test("saved places: in their order, without the fastest server or lost places", () => {
  const rows = Rows.favoriteRows(catalog, groups, unlisted, ["c:LA", "r", "c:ZZ", "g:P2P", "g:P2P:ZZ", "t:DE:Berlin"])
  assert.deepEqual(rows.map(t => t.key), ["c:LA", "g:P2P", "t:DE:Berlin"])
})

test("the Favorites tab: favorites, then recent places under a header", () => {
  const rows = Rows.favoritesTab(catalog, groups, unlisted, ["c:US", "t:DE:Berlin"], ["c:LA", "c:US", "g:P2P"], "")
  assert.deepEqual(names(rows), ["r", "c:US", "t:DE:Berlin", "header:recent", "c:LA", "g:P2P"])
  assert.deepEqual(rows.filter(r => r.list).map(r => r.list), ["favorites", "favorites", "recent", "recent"])
  // No recent place: no header either.
  assert.deepEqual(Rows.favoritesTab(catalog, groups, unlisted, ["c:US"], [], "").map(r => r.key), ["r", "c:US"])
  // A country with cities opens as in Locations; its cities are not places to remove.
  const open = Rows.favoritesTab(catalog, groups, unlisted, ["c:DE", "c:LA"], [], "c:DE")
  assert.deepEqual(open.slice(1).map(r => r.title), ["Germany", "Berlin", "Frankfurt", "Hamburg", "Lao People's Democratic Republic"])
  assert.deepEqual([open[1].expandable, open[1].expanded, open[2].depth, open[2].list], [true, true, 1, undefined])
  assert.equal(open[5].expandable, false)
})

test("a search that names a group: the groups first, each part under a header", () => {
  const both = search("do")
  assert.deepEqual(names(both).slice(0, 3), ["header:specialty", "g:Double_VPN", "header:places"])
  assert.ok(both.some(r => r.key === "c:AD"))
  assert.deepEqual(names(search("p2p")), ["header:specialty", "g:P2P"])
  // The group opens there too.
  assert.deepEqual(names(search("double", "g:Double_VPN")), ["header:specialty", "g:Double_VPN", "g:Double_VPN:DE", "g:Double_VPN:US"])
})

test("a search for a place: the place first, then the groups that have it", () => {
  assert.deepEqual(names(search("germany")), ["c:DE", "header:specialty", "g:Double_VPN:DE", "g:Onion_Over_VPN:DE"])
  assert.deepEqual(names(search("berlin")), ["t:DE:Berlin", "header:specialty", "g:Onion_Over_VPN:DE:Berlin"])
  // No group has it: the places stand alone.
  assert.deepEqual(names(search("lao")), ["c:LA"])
  // From the Specialty tab the groups come first, and the open one before the others.
  assert.deepEqual(names(search("germany", "", null, true)), ["header:specialty", "g:Double_VPN:DE", "g:Onion_Over_VPN:DE", "header:places", "c:DE"])
  assert.deepEqual(names(search("germany", "g:Onion_Over_VPN", null, true)).slice(0, 3), ["header:specialty", "g:Onion_Over_VPN:DE", "g:Double_VPN:DE"])
})

test("a country's code is the country, also where a group's name starts with it", () => {
  const own = [...groups, { group: "Dedicated_IP", places: [] }]
  const code = (open, specialty) => names(Rows.searchRows(catalog, own, noServers, "de", [], open, null, specialty, specialty ? Rows.openGroup(open) : ""))
  assert.deepEqual([code("", false)[0], code("", false).at(-1)], ["c:DE", "g:Dedicated_IP"])
  assert.deepEqual(code("g:Double_VPN", true).slice(0, 2), ["header:specialty", "g:Double_VPN:DE"])
  // From the Specialty tab too, when no group has the country itself.
  const us = [{ group: "Double_VPN", places: DOUBLE.places.filter(c => c.code === "US") }, own.at(-1)]
  assert.equal(names(Rows.searchRows(catalog, us, noServers, "de", [], "", null, true))[0], "c:DE")
  assert.deepEqual(names(Rows.searchRows(catalog, own, noServers, "ded", [], "", null, false)).slice(0, 2), ["header:specialty", "g:Dedicated_IP"])
})

test("a search with the name of a group and a place finds the place in that group", () => {
  for (const query of ["double germany", "germany double", "double vpn germany", "  Double  VPN de ", "germany double vpn"])
    assert.deepEqual(names(search(query)), ["header:specialty", "g:Double_VPN:DE"], query)
  assert.deepEqual(names(search("vpn germany")), ["header:specialty", "g:Double_VPN:DE", "g:Onion_Over_VPN:DE"])
  assert.deepEqual(names(search("new york double")), ["header:specialty", "g:Double_VPN:US:New York"])
  assert.deepEqual([search("onion seattle"), search("double"), search("germany france")].map(r => r.length), [0, 2, 0])
})

test("the places for auto-connect: the fastest server, the specialty servers, then the countries; no row is starred", () => {
  const list = (open, query = "") => Rows.autoConnectRows(catalog, [P2P, DOUBLE], open, query, null)
  const rows = list("c:DE")
  assert.deepEqual(names(rows.slice(0, 5)), ["r", "header:specialty", "g:P2P", "g:Double_VPN", "header:countries"])
  // From there on they are the Locations tab, an open country too.
  assert.deepEqual(rows.slice(4), Rows.locationRows(catalog, [], "c:DE").slice(1))
  assert.equal(rows.some(r => r.favorite), false)
  // The groups open as on the Specialty tab, and a search finds what it finds there.
  const open = "g:Double_VPN/g:Double_VPN:US"
  assert.deepEqual(list(open).slice(2, 8), Rows.specialtyRows([P2P, DOUBLE], [], open))
  assert.deepEqual(names(list("", "germany")), ["c:DE", "header:specialty", "g:Double_VPN:DE"])
  // The groups are not read yet: no empty header.
  assert.deepEqual(Rows.autoConnectRows(catalog, [], "", "").slice(0, 2).map(r => r.key || r.label), ["r", "countries"])
})

test("a country found by search can expand even when it is the only match", () => {
  const rows = Rows.searchRows(catalog, [], noServers, "germany", ["t:DE:Berlin"], "c:DE", null, false)
  assert.deepEqual(rows.map(row => row.key), ["c:DE", "t:DE:Berlin", "t:DE:Frankfurt", "t:DE:Hamburg"])
  assert.deepEqual(rows.slice(1).map(row => [row.depth, row.favorite]),
    [[1, true], [1, false], [1, false]])
})

test("favorites keep their order and skip what left the catalog", () => {
  const rows = Rows.favoriteRows(catalog, groups, unlisted, ["t:DE:Berlin", "c:ZZ", "g:Double_VPN", "c:US"])
  assert.deepEqual(rows.map(t => t.title), ["Berlin", "Double VPN", "United States"])
})

test("without the API, a favorite finds its country by name, not the first one", () => {
  const names = Catalog.catalogFromNames(["Albania", "Germany"])
  assert.deepEqual(Rows.favoriteRows(names, [], unlisted, ["n:Germany"]).map(t => t.title), ["Germany"])
})

test("first, last and next selectable rows skip headers at both ends", () => {
  const header = { type: "header" }
  const rows = [header, { type: "city" }, header, header, { type: "country" }, header]
  assert.equal(Rows.firstSelectable(rows), 1)
  assert.equal(Rows.stepIndex(rows, 1, -1), 1)
  assert.equal(Rows.stepIndex(rows, 1, 1), 4)
  assert.equal(Rows.stepIndex(rows, 4, -1), 1)
  assert.equal(Rows.stepIndex(rows, 4, 1), 4)
  assert.equal(Rows.lastSelectable(rows), 4)
  assert.equal(Rows.firstSelectable([header]), -1)
  assert.equal(Rows.lastSelectable([]), -1)
})

test("a row is found again in a newer list by its place, not by its number", () => {
  const at = (rows, title, depth = 0) => rows.findIndex(r => r.title === title && r.depth === depth)
  const five = Rows.autoConnectRows(catalog, [{ group: "Dedicated_IP", places: [] }, DOUBLE, P2P], "", "")
  const one = Rows.autoConnectRows(catalog, [P2P], "", "")
  assert.equal(Rows.follow(one, five, at(five, "Germany")), at(one, "Germany"))
  assert.notEqual(at(one, "Germany"), at(five, "Germany"))
  assert.equal(Rows.follow(one, five, at(five, "Double VPN")), -1)
  // On Favorites a city can be a favorite and stand under its country too.
  const both = Rows.favoritesTab(catalog, [], unlisted, ["t:DE:Berlin", "c:DE"], [], "c:DE")
  const more = Rows.favoritesTab(catalog, [], unlisted, ["c:US", "t:DE:Berlin", "c:DE"], [], "c:DE")
  for (const depth of [0, 1]) assert.equal(Rows.follow(more, both, at(both, "Berlin", depth)), at(more, "Berlin", depth))
  // The names of the first start get their codes from the API's catalog.
  const names = Rows.locationRows(Catalog.catalogFromNames(["Andorra", "Germany"]), [], "")
  const full = Rows.locationRows(catalog, [], "")
  assert.equal(Rows.follow(full, names, at(names, "Germany")), at(full, "Germany"))
  // No place at that number: the number stays.
  assert.deepEqual([Rows.follow(one, five, 1), Rows.follow(one, [], 0), Rows.follow(one, five, 9999)], [1, 0, 9999])
})

test("favorites toggle and recents stay short", () => {
  assert.deepEqual(Rows.toggleKey(["c:DE"], "c:US"), ["c:DE", "c:US"])
  assert.deepEqual(Rows.toggleKey(["c:DE", "c:US"], "c:DE"), ["c:US"])
  assert.deepEqual(Rows.pushRecent(["a", "b", "c"], "b"), ["b", "a", "c"])
  assert.deepEqual(Rows.pushRecent(["a", "b", "c"], "d"), ["d", "a", "b", "c"])
  assert.deepEqual(Rows.pushRecent(["a", "b", "c", "d", "e", "f"], "g"), ["g", "a", "b", "c", "d", "e"])
  assert.deepEqual(Rows.pushRecent(["a", "b"], "r"), ["a", "b"])
  const fifty = Array.from({ length: 50 }, (_, i) => "c:" + i)
  assert.deepEqual(Rows.toggleKey(fifty, "c:new"), fifty.slice(1).concat(["c:new"]))
})

test("the current row: the pending one while connecting, else the status", () => {
  const rows = Rows.locationRows(catalog, [], "c:DE")
  const frankfurt = rows.find(r => r.type === "city" && r.title === "Frankfurt")
  const germany = rows.find(r => r.type === "country" && r.title === "Germany")
  const us = rows.find(r => r.type === "country" && r.title === "United States")
  assert.equal(Rows.isCurrent(frankfurt, vpn(connectedText)), true)
  // A country is the connection when its city is.
  assert.equal(Rows.isCurrent(germany, vpn(connectedText)), true)
  assert.equal(Rows.isCurrent(us, vpn(connectedText)), false)
  assert.equal(Rows.isCurrent(germany, vpn("", { connecting: true, pendingKey: "c:DE" })), true)
  assert.equal(Rows.isCurrent({ type: "header" }, vpn(connectedText)), false)
})

test("the current row in a server group: the place that was chosen, and what stands over it", () => {
  const rows = Rows.specialtyRows(groups, [], "g:Double_VPN/g:Double_VPN:US").concat(Rows.locationRows(catalog, [], "c:US"))
  const current = service => rows.filter(r => Rows.isCurrent(r, service)).map(r => r.key)
  const double = "Status: Connected\nServer: Germany - United States #5\nHostname: de-us5.nordvpn.com\nCountry: United States\nCity: Seattle\nGroup: Double VPN\n"
  assert.deepEqual(current(vpn("", { connecting: true, pendingKey: "g:Double_VPN:US" })), ["g:Double_VPN", "g:Double_VPN:US"])
  assert.deepEqual(current(vpn(double, { wayInKey: "g:Double_VPN:US" })), ["g:Double_VPN", "g:Double_VPN:US"])
  // The group alone: NordVPN chose the country, as it does for the fastest server.
  assert.deepEqual(current(vpn(double, { wayInKey: "g:Double_VPN" })), ["g:Double_VPN"])
  // Made elsewhere: where the status says it is. Also when a connect by the
  // server's name left no Group line, since the server is one of Double VPN.
  const all = ["g:Double_VPN", "g:Double_VPN:US", "g:Double_VPN:US:Seattle"]
  assert.deepEqual([current(vpn(double)), current(vpn(double.replace(/Group.*\n/, "")))], [all, all])
  // The plain country is no part of it, and the group is none of a plain connection.
  assert.deepEqual(current(vpn("", { connecting: true, pendingKey: "c:US" })), ["c:US"])
  assert.deepEqual(current(vpn("Status: Connected\nServer: United States #5\nHostname: us5.nordvpn.com\nCountry: United States\nCity: Seattle\n")), ["c:US", "t:US:Seattle"])
})

test("after a connect to the fastest server, its row stays current", () => {
  const rows = Rows.locationRows(catalog, [], "")
  const on = vpn(connectedText, { wayInKey: "r" })
  assert.equal(Rows.isCurrent(rows.find(row => row.key === "r"), on), true)
  assert.equal(Rows.isCurrent(rows.find(row => row.key === "c:DE"), on), false)
})

test("with no server list Locations has the fastest server alone, and does not say 0 countries", () => {
  assert.deepEqual(names(Rows.locationRows([], [], "")), ["r"])
  assert.deepEqual(names(Rows.autoConnectRows([], [], "", "", null)), ["r"])
})

test("a row's glyph, title and subtitle", () => {
  const rows = Rows.locationRows(catalog, [], "c:US")
  assert.equal(Rows.title(rows[0], tr), "quick.title")
  assert.equal(Rows.subtitle(rows[0], tr), "quick.help")
  assert.equal(Rows.lead(rows[0]), "\u{F140B}")
  const us = rows.find(r => r.type === "country" && r.title === "United States")
  assert.equal(Rows.subtitle(us, tr), "servers#2000|2000 · cities#2|2")
  assert.equal(Rows.leadIsFlag(us), true)
  const nested = rows.find(r => r.type === "city" && r.title === "Seattle")
  assert.equal(Rows.subtitle(nested, tr), "servers#90|90")
  const [found] = Rows.searchRows(catalog, [], noServers, "seattle", [], "", null, false)
  assert.equal(Rows.subtitle(found, tr), "United States · servers#90|90")
  assert.equal(Rows.title(rows.find(r => r.label === "countries"), tr), "header.countries#4|4")
  const [group] = Rows.groupRows(DOUBLE, ["g:Double_VPN"], "")
  assert.deepEqual([group.key, group.title, group.favorite], ["g:Double_VPN", "Double VPN", true])
  assert.equal(Rows.subtitle(group, tr), "")
})

test("rows show the local name and fall back to the query retyped on another layout", () => {
  const local = Catalog.localize(catalog, c => c.code === "DE" ? "Германия" : c.name)
  const de = Rows.locationRows(local, [], "").find(r => r.type === "country" && r.target.code === "DE")
  assert.equal(de.title, "Германия")
  assert.equal(de.target.name, "Germany")
  // us,ru: the keys of "ger" type "пук".
  const layouts = [["g", "e", "r"], ["п", "у", "к"]]
  const found = layouts => Rows.searchRows(local, [{ ...DOUBLE, places: local.filter(c => c.code === "DE") }], noServers, "пук", [], "", layouts, false)
  assert.deepEqual(found(null), [])
  assert.deepEqual(names(found(layouts)), ["c:DE", "header:specialty", "g:Double_VPN:DE"])
})

test("a server on Favorites: its city while it works, and it stays when it is gone", () => {
  const list = { de318: { city: "Berlin", works: true }, us7: { city: "Seattle", works: false }, "us-de18": { city: "Frankfurt", works: true }, "de-onion2": { city: "Berlin", works: true } }
  const [, berlin, ...rows] = Rows.favoritesTab(catalog, groups, name => list[name] || null, ["t:DE:Berlin", "s:de318", "s:us-de18", "s:de-onion2", "s:us7"], ["s:de99", "s:zz1", "s:DE1", "s:de318"], "")
  const shown = rows.filter(r => r.type === "server").map(r => [r.key, Rows.title(r, tr).replace(/[\u2066\u2069]/g, ""), Rows.subtitle(r, tr), Rows.leadIsFlag(r), r.favorite, r.list])
  assert.deepEqual(shown, [
    ["s:de318", "Germany #318", "Berlin", true, true, "favorites"],
    ["s:us-de18", "placeInGroup|United States|Germany #18", "Double VPN · Frankfurt", false, true, "favorites"],
    ["s:de-onion2", "Germany #2", "Onion Over VPN · Berlin", false, true, "favorites"],
    // One that the protocol cannot use, and one that is gone.
    ["s:us7", "United States #7", "", true, true, "favorites"],
    ["s:de99", "Germany #99", "", true, false, "recent"]
  ])
  assert.deepEqual([berlin, ...rows.slice(1, 3)].map(Rows.lead), ["🇩🇪", Catalog.groupIcon("Double_VPN"), Catalog.groupIcon("Onion_Over_VPN")])
  assert.equal(rows.some(r => r.expandable), false)
})

test("a search for a server: under a header, after the places, and starred like them", () => {
  const known = { name: "de318", city: "Berlin", works: true, meant: true }
  const asked = []
  const find = (query, layouts = null, places = catalog) => Rows.searchRows(places, groups, q => { asked.push(q); return q === "de318" ? [known] : [] }, query, ["s:de318"], "", layouts, false)
  const [header, row] = find("de318")
  assert.deepEqual([Rows.title(header, tr), row.key, row.favorite, row.meant, Rows.subtitle(row, tr)], ["header.servers", "s:de318", true, true, "Berlin"])
  // us,ru: the keys of "de" type "ву". What names a country is never retyped into another one.
  const layouts = [["d", "e", "3", "1", "8"], ["в", "у", "3", "1", "8"], ["u", "s", "3", "1", "8"]]
  assert.deepEqual(names(find("ву318", layouts)), ["header:servers", "s:de318"])
  asked.length = 0
  assert.deepEqual([find("us318", layouts), asked], [[], ["us318"]])
})

test("Enter takes the first result at once, but a server only when it is the one that was meant", () => {
  const first = meant => Rows.firstIsMeant([{ type: "header" }, { type: "server", meant }, { type: "server", meant: false }])
  assert.deepEqual([first(true), first(false), Rows.firstIsMeant(search("germany")), Rows.firstIsMeant([])], [true, false, true, true])
})

test("the current row of a connection to one server: the server, and the places it is in", () => {
  const list = Rows.favoriteRows(catalog, groups, unlisted, ["s:de1234", "s:de123", "c:DE", "t:DE:Berlin", "t:DE:Frankfurt", "s:us-de7", "g:Double_VPN:DE", "g:Double_VPN"])
  const current = service => list.filter(r => Rows.isCurrent(r, service)).map(r => r.key)
  assert.deepEqual(current(vpn("", { connecting: true, pendingKey: "s:de1234" })), ["s:de1234"])
  for (const wayInKey of ["s:de1234", "", "c:DE"]) assert.deepEqual(current(vpn(connectedText, { wayInKey })), ["s:de1234", "c:DE", "t:DE:Frankfurt"], wayInKey)
  assert.deepEqual(current(vpn(connectedText, { wayInKey: "r" })), [])
  const double = connectedText.replace("Germany #1234", "United States - Germany #7").replace("de1234", "us-de7")
  assert.deepEqual(current(vpn(double, { wayInKey: "s:us-de7" })), ["s:us-de7", "g:Double_VPN:DE", "g:Double_VPN"])
})

test("row titles and subtitles keep markup", () => {
  const places = [{ code: "US", name: "United States", local: markup, servers: 4,
    cities: [{ name: "<img src=x>", servers: 4 }] }]
  const find = query => Rows.searchRows(places, [], noServers, query, [], "", null, false)
  const [country] = find("United")
  assert.equal(Rows.title(country, tr), markup)
  const [city] = find("<img src=x>")
  assert.equal(Rows.title(city, tr), "<img src=x>")
  assert.equal(Rows.subtitle(city, tr), `${markup} · servers#4|4`)
  const [group] = Rows.groupRows({ group: markup, places: [] }, [], "")
  assert.equal(Rows.title(group, tr), markup)
  const translated = { ...tr, tn: () => markup, t: () => markup }
  const [quick, header] = Rows.locationRows(places, [], "")
  assert.equal(Rows.title(quick, translated), markup)
  assert.equal(Rows.subtitle(quick, translated), markup)
  assert.equal(Rows.title(header, translated), markup)
  assert.equal(Rows.subtitle(country, translated), markup)
})
