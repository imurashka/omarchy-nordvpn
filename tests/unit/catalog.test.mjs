// Tests for Catalog.js. Run: node --test tests/
import { test } from "node:test"
import assert from "node:assert/strict"
import { load } from "./load.mjs"
import { catalog, markup } from "./fixtures.mjs"

const Catalog = load("Catalog.js")
const Labels = load("Labels.js")

test("drops malformed and markup-shaped catalog entries", () => {
  assert.deepEqual(catalog.map(c => c.code), ["AD", "DE", "LA", "US"])
  assert.deepEqual(catalog[0].cities.map(c => c.name), ["Andorra la Vella"])
  assert.deepEqual(catalog[1].cities.map(c => c.name), ["Berlin", "Frankfurt", "Hamburg"])
  // tagName() drops the apostrophes, and "--group" would be left.
  for (const name of ["-x", " -x", "'-x", "’--group", "' ’-x"]) assert.equal(Catalog.validName(name), false, name)
  assert.equal(Catalog.validName("A\u007fB"), false)
  assert.equal(Catalog.validName("A\u0001"), false)
  assert.deepEqual([80, 81].map(length => Catalog.validName("x".repeat(length))), [true, false])
  assert.equal(Catalog.validName("Bosnia-Herzegovina"), true)
  const cities = Catalog.parseCatalog(JSON.stringify([{ name: "Germany", code: "DE", cities: [{ name: "-rf" }, { name: "--help" }, { name: "Berlin" }] }]))[0].cities
  assert.deepEqual(cities.map(c => c.name), ["Berlin"])
  // Not JSON, or not a list.
  for (const text of ["<html>", '{"a":1}']) assert.deepEqual(Catalog.parseCatalog(text), [], text)
})

test("the catalog keeps the first country per code and rounds server counts down", () => {
  const places = Catalog.parseCatalog(JSON.stringify([
    { code: "DE", name: "Germany", serverCount: 20.8, cities: [{ name: "Berlin", serverCount: 3.9 }] },
    { code: "DE", name: "Other", serverCount: 99, cities: [] }
  ]))
  assert.deepEqual(places.map(c => [c.code, c.name, c.servers, c.cities.map(city => city.servers)]),
    [["DE", "Germany", 20, [3]]])
})

test("a city without two numbers in range has no place on the map", () => {
  const place = (latitude, longitude) => {
    const city = Catalog.parseCatalog(JSON.stringify([{ code: "DE", name: "Germany", cities: [{ name: "Berlin", latitude, longitude }] }]))[0].cities[0]
    return [city.lat, city.lon]
  }
  assert.deepEqual([place(52.5, 13.4), place(0, 0)], [[52.5, 13.4], [0, 0]])
  for (const [lat, lon] of [[null, 13.4], [52.5, null], ["", ""], [[], []], ["52.5", 13.4], [undefined, 13.4], [91, 0], [0, 181]]) assert.deepEqual(place(lat, lon), [null, null], JSON.stringify([lat, lon]))
})

test("a country without a translation keeps its English name, and sorts by it", () => {
  const ru = { t: key => ({ "country.DE": "Германия" })[key] ?? key }
  const places = Catalog.localize([{ name: "Germany", code: "DE" }, { name: "Atlantis", code: "XA" }], c => Labels.countryName(c.code, c.name, ru))
  assert.deepEqual(places.map(c => c.local), ["Atlantis", "Германия"])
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

test("search: exact, then name starts, then word starts, then anywhere; at most 120", () => {
  const names = ["Anan", "An", "Bandar", "Big Anse", "Andorra"]
  const big = Catalog.parseCatalog(JSON.stringify(names.map((name, i) => ({ name, code: String.fromCharCode(65 + i) + "Z", cities: [] }))))
  assert.deepEqual(Catalog.search(big, "an").map(h => h.country.name), ["An", "Anan", "Andorra", "Big Anse", "Bandar"])
  const many = Catalog.parseCatalog(JSON.stringify([{ name: "Atlantis", code: "AT", cities: Array.from({ length: 200 }, (_, i) => ({ name: "Ancity " + i })) }]))
  assert.equal(Catalog.search(many, "an").length, 120)
})

test("server names and loads from the API", () => {
  assert.equal(Catalog.validServerName("Germany #1671"), true)
  assert.equal(Catalog.validServerName("pl282.nordvpn.com"), false)
  assert.equal(Catalog.validServerName("United States #9001"), true)
  assert.equal(Catalog.validServerName("Hong Kong - Taiwan#3"), true)
  assert.equal(Catalog.validServerName("Germany #1671&limit=999"), false)
  assert.equal(Catalog.parseServerLoad('[{"name":"Germany #1671","load":4}]', "Germany #1671"), 4)
  assert.equal(Catalog.parseServerLoad('[{"name":"Germany #1671","load":100}]', "Germany #1671"), 100)
  assert.equal(Catalog.parseServerLoad('[{"name":"Germany #1671","load":101}]', "Germany #1671"), -1)
  for (const load of ["null", '""', "[]", '"4"', "true"]) assert.equal(Catalog.parseServerLoad(`[{"name":"Germany #1671","load":${load}}]`, "Germany #1671"), -1, load)
  // What the API sends back for a filter it ignores: some other server.
  assert.equal(Catalog.parseServerLoad('[{"name":"United Kingdom #765","load":9}]', "Germany #1671"), -1)
})

test("flags", () => {
  assert.equal(Catalog.flag("DE"), "\u{1F1E9}\u{1F1EA}")
  assert.equal(Catalog.flag("de"), "")
})

test("search finds a country by its ISO code, the aliases UK, USA and UAE, and its local name", () => {
  const gb = Catalog.parseCatalog(JSON.stringify([
    { name: "United Kingdom", code: "GB", serverCount: 1, cities: [] },
    { name: "Ukraine", code: "UA", serverCount: 1, cities: [] }]))
  assert.equal(Catalog.search(gb, "gb")[0].target.code, "GB")
  assert.deepEqual(Catalog.search(gb, "UK").map(h => h.target.code), ["GB", "UA"])
  const alias = Catalog.parseCatalog(JSON.stringify([
    { name: "United Arab Emirates", code: "AE", serverCount: 1, cities: [] },
    { name: "United States", code: "US", serverCount: 1, cities: [] },
    { name: "Zambia", code: "ZM", serverCount: 1, cities: [{ name: "Lusaka", serverCount: 1 }] }]))
  assert.deepEqual(["usa", "UAE"].map(q => Catalog.search(alias, q)[0].target.code), ["US", "AE"])
  const local = Catalog.localize(catalog, c => ({ DE: "Германия", US: "США" })[c.code] || c.name)
  assert.equal(Catalog.search(local, "герм")[0].target.code, "DE")
  assert.equal(Catalog.search(local, "germ")[0].target.code, "DE")
  assert.equal(Catalog.search(local, "сш")[0].target.name, "United States")
  // Letters that have no accent to take away, an apostrophe of the keyboard, the
  // hamza, the Arabic letters of a Persian name, a final sigma, a Sinhala joiner.
  const named = names => Catalog.localize(catalog, c => names[c.code] || c.name)
  for (const [name, query] of [["Irak", "ırak"], ["Mısır", "misir"], ["Włochy", "wlochy"], ["Đức", "duc"], ["Østrig", "ostrig"], ["Færøerne", "faeroerne"],
    ["Großbritannien", "GROSSBRITANNIEN"], ["Þýskaland", "thyskaland"], ["Svíþjóð", "svithjod"], ["В’єтнам", "в'єтнам"], ["Oʻzbekiston", "o'zbekiston"], ["צ׳ילה", "צ'ילה"],
    ["ألمانيا", "المانيا"], ["المملكة المتحدة", "المملكه المتحده"], ["ترکیه", "تركيه"], ["Ισπανία", "ΙΣ"], ["Sao Paulo", "são paulo"], ["බ්‍රසීලය", "බ්රසීලය"]])
    assert.equal(Catalog.search(named({ DE: name }), query)[0]?.target.code, "DE", query)
  assert.deepEqual(local.map(c => c.local), ["Andorra", "Lao People's Democratic Republic", "Германия", "США"])
  assert.equal(catalog[0].local, undefined)
})

test("search: the whole name of a country comes before another country's code", () => {
  const vi = Catalog.localize(Catalog.parseCatalog(JSON.stringify([
    { name: "Malaysia", code: "MY", serverCount: 1, cities: [] }, { name: "United States", code: "US", serverCount: 1, cities: [] }])), c => c.code === "US" ? "Mỹ" : c.name)
  for (const query of ["Mỹ", "my"]) assert.deepEqual(Catalog.search(vi, query).map(h => h.target.code), ["US", "MY"], query)
})

test("whether a server is a dedicated IP, from the API", () => {
  const answer = groups => JSON.stringify([{ name: "Germany #1671", load: 4, groups }])
  const read = text => Catalog.parseDedicatedIp(text, "Germany #1671")
  assert.deepEqual([read(answer([{ id: 9 }, { id: 19 }])), read(answer([{ id: 11 }])), read(answer([])), read(answer("x")), read("no")], [true, false, null, null, null])
  assert.equal(Catalog.parseDedicatedIp(answer([{ id: 9 }]), "Germany #1"), null)
})
