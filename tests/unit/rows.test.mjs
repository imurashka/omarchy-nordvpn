// Tests for Rows.js. Run: node --test tests/
import { test } from "node:test"
import assert from "node:assert/strict"
import { load } from "./load.mjs"
import { catalog, connectedText, markup, tr, vpn } from "./fixtures.mjs"

const Rows = load("Rows.js")
const Catalog = load("Catalog.js")

test("location rows: quick, countries, expansion", () => {
  const rows = Rows.locationRows(catalog, "", ["t:DE:Berlin", "c:US"], "DE")
  const types = rows.map(r => r.type + (r.label ? ":" + r.label : ""))
  assert.deepEqual(types.slice(0, 3), ["quick", "header:countries", "country"])
  const de = rows.findIndex(r => r.type === "country" && r.target.code === "DE")
  assert.equal(rows[de].expanded, true)
  assert.deepEqual(rows.slice(de + 1, de + 4).map(r => r.title), ["Berlin", "Frankfurt", "Hamburg"])
  assert.equal(rows[de + 1].nested, true)
  const us = rows.find(r => r.type === "country" && r.target.code === "US")
  assert.equal(us.favorite, true)
})

test("recent places: newest first, without favorites, the fastest server or lost places", () => {
  const rows = Rows.recentRows(catalog, ["c:LA", "c:US", "r", "c:ZZ", "g:P2P", "t:DE:Berlin"], ["c:US"])
  assert.deepEqual(rows.map(t => t.key), ["c:LA", "g:P2P", "t:DE:Berlin"])
  assert.deepEqual(Rows.recentRows(catalog, null, null), [])
})

test("the Favorites tab: favorites, then recent places under a header", () => {
  const rows = Rows.favoritesTab(catalog, ["c:US", "t:DE:Berlin"], ["c:LA", "c:US", "g:P2P"])
  assert.deepEqual(rows.map(r => r.type === "header" ? "header:" + r.label : r.key), ["r", "c:US", "t:DE:Berlin", "header:recent", "c:LA", "g:P2P"])
  assert.deepEqual(rows.filter(r => r.list).map(r => r.list), ["favorites", "favorites", "recent", "recent"])
  // No recent place: no header either.
  assert.deepEqual(Rows.favoritesTab(catalog, ["c:US"], []).map(r => r.key), ["r", "c:US"])
  // A country with cities opens as in Locations; its cities are not places to remove.
  const open = Rows.favoritesTab(catalog, ["c:DE", "c:LA"], [], "DE")
  assert.deepEqual(open.slice(1).map(r => r.title), ["Germany", "Berlin", "Frankfurt", "Hamburg", "Lao People's Democratic Republic"])
  assert.deepEqual([open[1].expandable, open[1].expanded, open[2].nested, open[2].list], [true, true, true, undefined])
  assert.equal(open[5].expandable, false)
})

test("a search: specialty servers first, each part under a header", () => {
  const groups = [Rows.groupRow("P2P", []), Rows.groupRow("Double_VPN", [])]
  const both = Rows.searchRows(catalog, "do", [], "", [], groups)
  assert.deepEqual(both.slice(0, 3).map(r => r.type === "header" ? "header:" + r.label : r.key), ["header:specialty", "g:Double_VPN", "header:places"])
  assert.ok(both.some(r => r.key === "c:AD"))
  // Only places: no headers, as in the Locations tab.
  assert.equal(Rows.searchRows(catalog, "germ", [], "", [], groups).some(r => r.type === "header"), false)
  assert.deepEqual(Rows.searchRows(catalog, "p2p", [], "", [], groups).map(r => r.key || r.label), ["specialty", "g:P2P"])
})

test("the places for auto-connect: the fastest server, the specialty servers, then the countries; no row is starred", () => {
  const groups = [Rows.groupRow("P2P", []), Rows.groupRow("Double_VPN", [])]
  const rows = Rows.autoConnectRows(catalog, groups, "DE")
  assert.deepEqual(rows.slice(0, 5).map(r => r.type === "header" ? "header:" + r.label : r.key), ["r", "header:specialty", "g:P2P", "g:Double_VPN", "header:countries"])
  // From there on they are the Locations tab, an open country too.
  assert.deepEqual(rows.slice(4), Rows.locationRows(catalog, "", [], "DE").slice(1))
  assert.equal(rows.some(r => r.favorite), false)
  // The groups are not read yet: no empty header.
  assert.deepEqual(Rows.autoConnectRows(catalog, [], "").slice(0, 2).map(r => r.key || r.label), ["r", "countries"])
})

test("a country found by search can expand even when it is the only match", () => {
  const rows = Rows.locationRows(catalog, "germany", ["t:DE:Berlin"], "DE")
  assert.deepEqual(rows.map(row => row.key), ["c:DE", "t:DE:Berlin", "t:DE:Frankfurt", "t:DE:Hamburg"])
  assert.deepEqual(rows.slice(1).map(row => [row.nested, row.favorite]),
    [[true, true], [true, false], [true, false]])
})

test("favorites keep their order and skip what left the catalog", () => {
  const rows = Rows.favoriteRows(catalog, ["t:DE:Berlin", "c:ZZ", "g:Double_VPN", "c:US"])
  assert.deepEqual(rows.map(t => t.title), ["Berlin", "Double VPN", "United States"])
})

test("without the API, a favorite finds its country by name, not the first one", () => {
  const names = Catalog.catalogFromNames(["Albania", "Germany"])
  assert.deepEqual(Rows.favoriteRows(names, ["n:Germany"]).map(t => t.title), ["Germany"])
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
  const at = (rows, title, nested) => rows.findIndex(r => r.title === title && !!r.nested === !!nested)
  const five = Rows.autoConnectRows(catalog, ["Dedicated_IP", "Double_VPN", "P2P"].map(g => Rows.groupRow(g, [])), "")
  const one = Rows.autoConnectRows(catalog, [Rows.groupRow("P2P", [])], "")
  assert.equal(Rows.follow(one, five, at(five, "Germany")), at(one, "Germany"))
  assert.notEqual(at(one, "Germany"), at(five, "Germany"))
  assert.equal(Rows.follow(one, five, at(five, "Double VPN")), -1)
  // On Favorites a city can be a favorite and stand under its country too.
  const both = Rows.favoritesTab(catalog, ["t:DE:Berlin", "c:DE"], [], "DE")
  const more = Rows.favoritesTab(catalog, ["c:US", "t:DE:Berlin", "c:DE"], [], "DE")
  for (const nested of [false, true]) assert.equal(Rows.follow(more, both, at(both, "Berlin", nested)), at(more, "Berlin", nested))
  // The names of the first start get their codes from the API's catalog.
  const names = Rows.locationRows(Catalog.catalogFromNames(["Andorra", "Germany"]), "", [], "")
  const full = Rows.locationRows(catalog, "", [], "")
  assert.equal(Rows.follow(full, names, at(names, "Germany")), at(full, "Germany"))
  // No place at that number: the number stays.
  assert.deepEqual([Rows.follow(one, five, 1), Rows.follow(one, [], 0), Rows.follow(one, five, 9999)], [1, 0, 9999])
})

test("favorites toggle and recents stay short", () => {
  assert.deepEqual(Rows.toggleKey(["c:DE"], "c:US"), ["c:DE", "c:US"])
  assert.deepEqual(Rows.toggleKey(["c:DE", "c:US"], "c:DE"), ["c:US"])
  assert.deepEqual(Rows.pushRecent(["a", "b", "c"], "b", 3), ["b", "a", "c"])
  assert.deepEqual(Rows.pushRecent(["a", "b", "c"], "d", 3), ["d", "a", "b"])
  assert.deepEqual(Rows.pushRecent(["a", "b", "c", "d", "e", "f"], "g"), ["g", "a", "b", "c", "d", "e"])
  assert.deepEqual(Rows.pushRecent(["a", "b"], "r", 3), ["a", "b"])
  const fifty = Array.from({ length: 50 }, (_, i) => "c:" + i)
  assert.deepEqual(Rows.toggleKey(fifty, "c:new"), fifty.slice(1).concat(["c:new"]))
})

test("the current row: the pending one while connecting, else the status", () => {
  const rows = Rows.locationRows(catalog, "", [], "DE")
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

test("after a connect to the fastest server, its row stays current", () => {
  const rows = Rows.locationRows(catalog, "", [], "")
  const on = vpn(connectedText, { wayInKey: "r" })
  assert.equal(Rows.isCurrent(rows.find(row => row.key === "r"), on), true)
  assert.equal(Rows.isCurrent(rows.find(row => row.key === "c:DE"), on), false)
})

test("a row's glyph, title and subtitle", () => {
  const rows = Rows.locationRows(catalog, "", [], "US")
  assert.equal(Rows.title(rows[0], tr), "quick.title")
  assert.equal(Rows.subtitle(rows[0], tr), "quick.help")
  assert.equal(Rows.lead(rows[0]), "\u{F140B}")
  const us = rows.find(r => r.type === "country" && r.title === "United States")
  assert.equal(Rows.subtitle(us, tr), "servers#2000|2000 · cities#2|2")
  assert.equal(Rows.leadIsFlag(us), true)
  const nested = rows.find(r => r.type === "city" && r.title === "Seattle")
  assert.equal(Rows.subtitle(nested, tr), "servers#90|90")
  const found = Rows.locationRows(catalog, "seattle", [], "")[0]
  assert.equal(Rows.subtitle(found, tr), "United States · servers#90|90")
  assert.equal(Rows.title(rows.find(r => r.label === "countries"), tr), "header.countries#4|4")
  const group = Rows.groupRow("Double_VPN", ["g:Double_VPN"])
  assert.deepEqual([group.key, group.title, group.short, group.favorite], ["g:Double_VPN", "Double VPN", "Double", true])
  assert.equal(Rows.subtitle(group, tr), "")
})

test("rows show the local name and fall back to the query retyped on another layout", () => {
  const local = Catalog.localize(catalog, c => c.code === "DE" ? "Германия" : c.name)
  const de = Rows.locationRows(local, "", [], "").find(r => r.type === "country" && r.target.code === "DE")
  assert.equal(de.title, "Германия")
  assert.equal(de.target.name, "Germany")
  // us,ru: the keys of "ger" type "пук".
  const layouts = [["g", "e", "r"], ["п", "у", "к"]]
  assert.equal(Rows.locationRows(local, "пук", [], "", null).length, 0)
  assert.equal(Rows.locationRows(local, "пук", [], "", layouts)[0].target.code, "DE")
})

test("row titles and subtitles keep markup", () => {
  const places = [{ code: "US", name: "United States", local: markup, servers: 4,
    cities: [{ name: "<img src=x>", servers: 4 }] }]
  const [country] = Rows.locationRows(places, "United", [], "")
  assert.equal(Rows.title(country, tr), markup)
  const [city] = Rows.locationRows(places, "<img src=x>", [], "")
  assert.equal(Rows.title(city, tr), "<img src=x>")
  assert.equal(Rows.subtitle(city, tr), `${markup} · servers#4|4`)
  const group = Rows.groupRow(markup, [])
  assert.equal(Rows.title(group, tr), markup)
  const translated = { ...tr, tn: () => markup, t: () => markup }
  const [quick, header] = Rows.locationRows(places, "", [], "")
  assert.equal(Rows.title(quick, translated), markup)
  assert.equal(Rows.subtitle(quick, translated), markup)
  assert.equal(Rows.title(header, translated), markup)
  assert.equal(Rows.subtitle(country, translated), markup)
})
