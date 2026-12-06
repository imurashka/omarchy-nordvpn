// Tests for Geo.js. Run: node --test tests/
import { test } from "node:test"
import assert from "node:assert/strict"
import { load } from "./load.mjs"
import { withCoords, vpn } from "./fixtures.mjs"

const Geo = load("Geo.js")

test("places and home from the time zone", () => {
  assert.equal(Geo.placeOf(withCoords, "Germany", "").city, "Frankfurt")
  assert.equal(Geo.placeOf(withCoords, "Germany", "Berlin").lat, 52.5)
  assert.equal(Geo.homeFromZone("/usr/share/zoneinfo/Europe/Warsaw", withCoords).code, "PL")
  assert.equal(Geo.homeFromZone("../usr/share/zoneinfo/Poland", withCoords).city, "Warsaw")
  assert.equal(Geo.homeFromZone("/usr/share/zoneinfo/Etc/UTC", withCoords), null)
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
  assert.equal(Geo.hasArc(a, b, 5), true)
  assert.equal(Geo.hasArc(a, { x: 4, y: 50 }, 5), false)
  assert.equal(Geo.hasArc(null, b, 5), false)
})
