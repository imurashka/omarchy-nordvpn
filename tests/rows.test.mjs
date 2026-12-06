// Tests for Rows.js. Run: node --test tests/
import { test } from "node:test"
import assert from "node:assert/strict"
import { load } from "./load.mjs"
import { catalog, connectedText, tr, vpn } from "./fixtures.mjs"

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

test("recent tiles: newest first, without favorites, the fastest server or lost places", () => {
  const tiles = Rows.recentRows(catalog, ["c:LA", "c:US", "r", "c:ZZ", "g:P2P", "t:DE:Berlin"], ["c:US"])
  assert.deepEqual(tiles.map(t => t.key), ["c:LA", "g:P2P", "t:DE:Berlin"])
  assert.deepEqual(Rows.recentRows(catalog, null, null), [])
})

test("a tile's text: the ISO code, the city, the group's short name", () => {
  const [la, p2p, berlin, double] = Rows.recentRows(catalog, ["c:LA", "g:P2P", "t:DE:Berlin", "g:Double_VPN"], [])
  assert.equal(Rows.tileText(la), "LA")
  assert.equal(Rows.tileText(p2p), "P2P")
  assert.equal(Rows.tileText(berlin), "Berlin")
  assert.equal(Rows.tileText(double), "Double")
  // Without the API a country has no code: its name stands in.
  const names = Catalog.catalogFromNames(["Germany"])
  assert.equal(Rows.tileText(Rows.favoriteRows(names, ["n:Germany"])[0]), "Germany")
})

test("as many equal tiles as fit in one row", () => {
  assert.equal(Rows.fitCount([40, 40, 40], 129, 5), 2)
  assert.equal(Rows.fitCount([40, 40, 40], 130, 0), 3)
  assert.equal(Rows.fitCount([200], 130, 5), 0)
  assert.equal(Rows.fitCount([], 130, 5), 0)
  // A wide fourth tile would squeeze every share below it.
  assert.equal(Rows.fitCount([30, 30, 30, 90], 200, 0), 3)
})

test("favorite tiles keep their order and skip what left the catalog", () => {
  const tiles = Rows.favoriteRows(catalog, ["t:DE:Berlin", "c:ZZ", "g:Double_VPN", "c:US"])
  assert.deepEqual(tiles.map(t => t.title), ["Berlin", "Double VPN", "United States"])
})

test("without the API, a favorite finds its country by name, not the first one", () => {
  const names = Catalog.catalogFromNames(["Albania", "Germany"])
  assert.deepEqual(Rows.favoriteRows(names, ["n:Germany"]).map(t => t.title), ["Germany"])
})

test("stepping over headers", () => {
  const rows = Rows.locationRows(catalog, "", [], "")
  assert.equal(Rows.firstSelectable(rows), 0)
  assert.equal(rows[Rows.stepIndex(rows, 0, 1)].type, "country")
  assert.equal(Rows.stepIndex(rows, 0, -1), 0)
})

test("favorites toggle and recents stay short", () => {
  assert.deepEqual(Rows.toggleKey(["c:DE"], "c:US"), ["c:DE", "c:US"])
  assert.deepEqual(Rows.toggleKey(["c:DE", "c:US"], "c:DE"), ["c:US"])
  assert.deepEqual(Rows.pushRecent(["a", "b", "c"], "b", 3), ["b", "a", "c"])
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
