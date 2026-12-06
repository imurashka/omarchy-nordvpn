// Tests for Rows.js. Run: node --test tests/
import { test } from "node:test"
import assert from "node:assert/strict"
import { load } from "./load.mjs"
import { catalog, connectedText, tr, vpn } from "./fixtures.mjs"

const Rows = load("Rows.js")
const Catalog = load("Catalog.js")

test("location rows: quick, recents that aren't favorites, countries, expansion", () => {
  const rows = Rows.locationRows(catalog, "", ["t:DE:Berlin", "c:US"], ["c:LA", "c:US", "r"], "DE")
  const types = rows.map(r => r.type + (r.label ? ":" + r.label : ""))
  assert.deepEqual(types.slice(0, 4), ["quick", "header:recent", "country", "header:countries"])
  assert.equal(rows[2].target.code, "LA")
  assert.equal(rows[2].recent, true)
  const de = rows.findIndex(r => r.type === "country" && r.target.code === "DE")
  assert.equal(rows[de].expanded, true)
  assert.deepEqual(rows.slice(de + 1, de + 4).map(r => r.title), ["Berlin", "Frankfurt", "Hamburg"])
  assert.equal(rows[de + 1].nested, true)
  const us = rows.find(r => r.type === "country" && r.target.code === "US")
  assert.equal(us.favorite, true)
  // Only the Recent section's rows can be removed from it.
  const la = rows.find((r, i) => i > 3 && r.type === "country" && r.target.code === "LA")
  assert.equal(la.recent, undefined)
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
  const rows = Rows.locationRows(catalog, "", [], ["c:US"], "")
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
  const rows = Rows.locationRows(catalog, "", [], [], "DE")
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
  const rows = Rows.locationRows(catalog, "", [], ["g:P2P"], "US")
  assert.equal(Rows.title(rows[0], tr), "quick.title")
  assert.equal(Rows.subtitle(rows[0], tr), "quick.help")
  assert.equal(Rows.lead(rows[0]), "\u{F140B}")
  const us = rows.find(r => r.type === "country" && r.title === "United States")
  assert.equal(Rows.subtitle(us, tr), "servers#2000|2000 · cities#2|2")
  assert.equal(Rows.leadIsFlag(us), true)
  const nested = rows.find(r => r.type === "city" && r.title === "Seattle")
  assert.equal(Rows.subtitle(nested, tr), "servers#90|90")
  const found = Rows.locationRows(catalog, "seattle", [], [], "")[0]
  assert.equal(Rows.subtitle(found, tr), "United States · servers#90|90")
  assert.equal(Rows.title(rows.find(r => r.label === "countries"), tr), "header.countries#4|4")
  assert.equal(Rows.title(rows.find(r => r.label === "recent"), tr), "header.recent")
  const group = Rows.groupRow("Double_VPN", ["g:Double_VPN"])
  assert.deepEqual([group.key, group.title, group.favorite], ["g:Double_VPN", "Double VPN", true])
  assert.equal(Rows.subtitle(group, tr), "")
})

test("rows show the local name and fall back to the query retyped on another layout", () => {
  const local = Catalog.localize(catalog, c => c.code === "DE" ? "Германия" : c.name)
  const de = Rows.locationRows(local, "", [], [], "").find(r => r.type === "country" && r.target.code === "DE")
  assert.equal(de.title, "Германия")
  assert.equal(de.target.name, "Germany")
  // us,ru: the keys of "ger" type "пук".
  const layouts = [["g", "e", "r"], ["п", "у", "к"]]
  assert.equal(Rows.locationRows(local, "пук", [], [], "", null).length, 0)
  assert.equal(Rows.locationRows(local, "пук", [], [], "", layouts)[0].target.code, "DE")
})
