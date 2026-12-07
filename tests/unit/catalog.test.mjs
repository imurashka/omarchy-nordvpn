// Tests for Catalog.js. Run: node --test tests/
import { test } from "node:test"
import assert from "node:assert/strict"
import { load } from "./load.mjs"
import { catalog, connectedText, withCoords } from "./fixtures.mjs"

const Catalog = load("Catalog.js")
const Cli = load("Cli.js")

test("drops malformed and markup-shaped catalog entries", () => {
  assert.deepEqual(catalog.map(c => c.code), ["AD", "DE", "LA", "US"])
  assert.deepEqual(catalog[0].cities.map(c => c.name), ["Andorra la Vella"])
  assert.deepEqual(catalog[1].cities.map(c => c.name), ["Berlin", "Frankfurt", "Hamburg"])
  assert.equal(Catalog.validName("-x"), false)
  assert.equal(Catalog.validName("A\u007fB"), false)
  assert.equal(Catalog.validName("Bosnia-Herzegovina"), true)
})

test("the catalog keeps the first country per code and rounds server counts down", () => {
  const places = Catalog.parseCatalog(JSON.stringify([
    { code: "DE", name: "Germany", serverCount: 20.8, cities: [{ name: "Berlin", serverCount: 3.9 }] },
    { code: "DE", name: "Other", serverCount: 99, cities: [] }
  ]))
  assert.deepEqual(places.map(c => [c.code, c.name, c.servers, c.cities.map(city => city.servers)]),
    [["DE", "Germany", 20, [3]]])
})

test("connect arguments", () => {
  assert.deepEqual(Catalog.connectArgs({ kind: "recommended" }), ["connect"])
  assert.deepEqual(Catalog.connectArgs({ kind: "country", code: "DE", name: "Germany" }), ["connect", "de"])
  assert.deepEqual(Catalog.connectArgs({ kind: "city", code: "LA", name: "Lao People's Democratic Republic", city: "Vientiane" }), ["connect", "Lao_Peoples_Democratic_Republic", "Vientiane"])
  assert.deepEqual(Catalog.connectArgs({ kind: "group", group: "Double_VPN" }), ["connect", "Double_VPN"])
})

test("keys round-trip through targetFromKey", () => {
  for (const t of [{ kind: "recommended" }, { kind: "country", code: "DE", name: "Germany" }, { kind: "city", code: "DE", name: "Germany", city: "Berlin" }, { kind: "group", group: "Onion_Over_VPN" }]) {
    assert.deepEqual(Catalog.targetFromKey(Catalog.targetKey(t), catalog), t)
  }
  assert.equal(Catalog.targetFromKey("t:DE:Atlantis", catalog), null)
  assert.equal(Catalog.targetFromKey("g:$(rm -rf)", catalog), null)
})

test("search ranks prefix matches first and finds cities and codes", () => {
  assert.equal(Catalog.search(catalog, "ger")[0].target.code, "DE")
  assert.equal(Catalog.search(catalog, "us")[0].target.code, "US")
  const berlin = Catalog.search(catalog, "berl")
  assert.equal(berlin.length, 1)
  assert.equal(berlin[0].target.city, "Berlin")
  assert.equal(Catalog.search(catalog, "vella")[0].target.city, "Andorra la Vella")
  assert.deepEqual(Catalog.search(catalog, "   "), [])
})

test("server names and loads from the API", () => {
  assert.equal(Catalog.validServerName("Germany #1671"), true)
  assert.equal(Catalog.validServerName("United States #9001"), true)
  assert.equal(Catalog.validServerName("Germany #1671&limit=999"), false)
  assert.equal(Catalog.parseServerLoad('[{"name":"Germany #1671","load":4}]', "Germany #1671"), 4)
  assert.equal(Catalog.parseServerLoad('[{"name":"Germany #1671","load":100}]', "Germany #1671"), 100)
  assert.equal(Catalog.parseServerLoad('[{"name":"Germany #1671","load":101}]', "Germany #1671"), -1)
  // What the API sends back for a filter it ignores: some other server.
  assert.equal(Catalog.parseServerLoad('[{"name":"United Kingdom #765","load":9}]', "Germany #1671"), -1)
})

test("the way in uses the status group after a connect outside the panel", () => {
  const connection = { status: Cli.parseStatus(connectedText + "Group: Onion Over VPN\n") }
  assert.deepEqual(Catalog.viaTarget(connection), { kind: "group", group: "Onion_Over_VPN" })
})

test("flags", () => {
  assert.equal(Catalog.flag("DE"), "\u{1F1E9}\u{1F1EA}")
  assert.equal(Catalog.flag("de"), "")
})

test("search finds a country by its ISO code, the UK alias and its local name", () => {
  const gb = Catalog.parseCatalog(JSON.stringify([
    { name: "United Kingdom", code: "GB", serverCount: 1, cities: [] },
    { name: "Ukraine", code: "UA", serverCount: 1, cities: [] }]))
  assert.equal(Catalog.search(gb, "gb")[0].target.code, "GB")
  assert.deepEqual(Catalog.search(gb, "UK").map(h => h.target.code), ["GB", "UA"])
  const local = Catalog.localize(catalog, c => ({ DE: "Германия", US: "США" })[c.code] || c.name)
  assert.equal(Catalog.search(local, "герм")[0].target.code, "DE")
  assert.equal(Catalog.search(local, "germ")[0].target.code, "DE")
  assert.equal(Catalog.search(local, "сш")[0].target.name, "United States")
  assert.deepEqual(local.map(c => c.local), ["Andorra", "Lao People's Democratic Republic", "Германия", "США"])
  assert.equal(catalog[0].local, undefined)
})

test("reconnect: the last place while it is the connection, else what the status names", () => {
  const status = Cli.parseStatus(connectedText)
  const berlin = { kind: "city", code: "DE", name: "Germany", city: "Berlin" }
  const frankfurt = { kind: "city", code: "DE", name: "Germany", city: "Frankfurt" }
  assert.deepEqual(Catalog.reconnectTarget(frankfurt, status, catalog), frankfurt)
  // Connected from a terminal somewhere else: the status's city.
  assert.deepEqual(Catalog.reconnectTarget(berlin, status, catalog), frankfurt)
  assert.equal(Catalog.reconnectTarget(berlin, Cli.parseStatus(""), catalog), null)
})

test("reconnect uses the status country when the saved target is Fastest server", () => {
  const last = Catalog.targetFromKey("r", withCoords)
  const status = Cli.parseStatus("Status: Connected\nCountry: Poland\n")
  assert.deepEqual(Catalog.reconnectTarget(last, status, withCoords), { kind: "country", code: "PL", name: "Poland" })
})
