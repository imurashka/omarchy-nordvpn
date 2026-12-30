// Tests for Geo.js. Run: node --test tests/
import { test } from "node:test"
import assert from "node:assert/strict"
import { readFileSync } from "node:fs"
import { load } from "./load.mjs"
import { withCoords, vpn } from "./fixtures.mjs"

const Catalog = load("Catalog.js")
const Geo = load("Geo.js")

test("places and home from the time zone", () => {
  assert.equal(Geo.placeOf(withCoords, "Germany", "").city, "Frankfurt")
  assert.equal(Geo.placeOf(withCoords, "Germany", "Berlin").lat, 52.5)
  for (const zone of ["Europe/Warsaw", "posix/Europe/Warsaw", "Poland"])
    assert.equal(Geo.homeFromZone("/usr/share/zoneinfo/" + zone, withCoords).city, "Warsaw", zone)
  const argentina = [{ code: "AR", name: "Argentina", cities: [{ name: "Buenos Aires", lat: -34.6, lon: -58.4 }] }]
  assert.equal(Geo.homeFromZone("/usr/share/zoneinfo/right/America/Argentina/Buenos_Aires", argentina).city, "Buenos Aires")
  assert.equal(Geo.homeFromZone("/usr/share/zoneinfo/Etc/UTC", withCoords), null)
})

test("home: NordVPN's name of the city can have a word more or less, or a hyphen", () => {
  const catalog = [["AD", "Andorra", "Andorra la Vella"], ["AR", "Argentina", "Buenos Aires"], ["BJ", "Benin", "Porto Novo"], ["KW", "Kuwait", "Kuwait City"], ["MX", "Mexico", "Mexico"],
    ["PR", "Puerto Rico", "San Juan"], ["US", "United States", "New York", "York"]]
    .map(([code, name, ...cities]) => ({ code, name, cities: cities.map(city => ({ name: city, lat: 1, lon: 2 })) }))
  const home = zone => Geo.homeFromZone("/usr/share/zoneinfo/" + zone, catalog)?.city ?? null
  assert.deepEqual(["Europe/Andorra", "Africa/Porto-Novo", "Asia/Kuwait", "America/Mexico_City", "America/Puerto_Rico/San_Juan"].map(home),
    ["Andorra la Vella", "Porto Novo", "Kuwait City", "Mexico", "San Juan"])
  // The whole name before a part of one, whole words only, and no other country's city.
  catalog.unshift({ code: "XA", name: "Atlantis", cities: [{ name: "New", lat: 1, lon: 2 }] })
  assert.deepEqual(["America/New_York", "America/Yor", "America/Argentina/San_Juan"].map(home), ["New York", null, null])
})

// The catalog the sandbox uses, a saved answer of the NordVPN API.
const saved = Catalog.parseCatalog(readFileSync(new URL("../../tools/sandbox/countries.json", import.meta.url), "utf8"))

test("an old one-word time zone puts home on the country's city with the most servers", () => {
  assert.equal(Geo.homeFromZone("/usr/share/zoneinfo/Poland", saved).city, "Warsaw")
})

test("UTC or a city Nord has no server in: no home, the server alone, no arc", () => {
  assert.equal(Geo.homeFromZone("/usr/share/zoneinfo/UTC", saved), null)
  assert.equal(Geo.homeFromZone("/usr/share/zoneinfo/America/Adak", saved), null)
  const server = Geo.pointFor(Geo.placeOf(saved, "Netherlands", "Amsterdam"), 360, 130, 74, -56)
  assert.ok(server)
  assert.equal(Geo.hasArc(null, server, 4), false)
})

test("while paused the map keeps the last server's city", () => {
  const paused = vpn("Status: Paused\nPause time left: 04:32\n", {
    catalog: withCoords,
    lastConnected: vpn("Status: Connected\nCountry: Germany\nCity: Berlin\n").status
  })
  assert.equal(Geo.mapMode(paused), "paused")
  assert.deepEqual(Geo.serverPlace(paused, null),
    { city: "Berlin", country: "Germany", code: "DE", lat: 52.5, lon: 13.4 })
})

test("the server: where the status says, else where the connect goes", () => {
  const on = vpn("Status: Connected\nCountry: Germany\nCity: Berlin\n", { catalog: withCoords })
  assert.equal(Geo.serverPlace(on, null).city, "Berlin")
  const going = vpn("", { catalog: withCoords, connecting: true })
  assert.equal(Geo.serverPlace(going, { kind: "country", code: "PL", name: "Poland" }).city, "Warsaw")
  assert.equal(Geo.serverPlace(vpn("", { catalog: withCoords }), null), null)
  assert.equal(Geo.mapMode(on), "on")
  assert.equal(Geo.mapMode(going), "connecting")
})

test("points and the arc", () => {
  assert.deepEqual(Geo.project(0, 0, 360, 100, 80, -20), { x: 180, y: 80 })
  assert.equal(Geo.pointFor({ lat: null, lon: 1 }, 360, 100, 80, -20), null)
  const a = { x: 0, y: 50 }, b = { x: 100, y: 50 }
  assert.deepEqual(Geo.arcAt(a, b, 0, 100), a)
  assert.deepEqual(Geo.arcAt(a, b, 1, 100), b)
  // Halfway the arc is lifted, never by more than 0.45 of the height.
  assert.ok(Geo.arcAt(a, b, 0.5, 100).y < 50)
  assert.ok(Geo.arcAt(a, b, 0.5, 10).y >= 50 - 4.5 / 2)
  // Near the top of the map it is flatter, and stays inside.
  for (const [from, to] of [[{ x: 0, y: 10 }, { x: 200, y: 10 }], [{ x: 0, y: 10 }, { x: 200, y: 40 }], [{ x: 200, y: 40 }, { x: 0, y: 10 }]])
    for (let t = 0; t <= 1; t += 0.05) assert.ok(Geo.arcAt(from, to, t, 100).y >= 2, `${from.y} to ${to.y} at ${t}`)
  assert.equal(Geo.arcAt({ x: 0, y: 1 }, { x: 200, y: 1 }, 0.5, 100).y, 1)
  assert.equal(Geo.hasArc(a, b, 5), true)
  assert.equal(Geo.hasArc(a, { x: 4, y: 50 }, 5), false)
  assert.equal(Geo.hasArc(a, { x: 6, y: 54 }, 5), false)
  assert.equal(Geo.hasArc(a, { x: 6, y: 55 }, 5), true)
  assert.equal(Geo.hasArc(null, b, 5), false)
})
