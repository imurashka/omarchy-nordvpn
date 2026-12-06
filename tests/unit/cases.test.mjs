// The regression cases that need no panel, by ID (tests/README.md); the
// others are in tests/integration/.
// Run: node --test tests/
import { test } from "node:test"
import assert from "node:assert/strict"
import { readdirSync, readFileSync } from "node:fs"
import { load } from "./load.mjs"
import { catalog, withCoords, tr, vpn } from "./fixtures.mjs"

const Catalog = load("Catalog.js")
const Cli = load("Cli.js")
const Geo = load("Geo.js")
const Labels = load("Labels.js")
const read = file => readFileSync(new URL(`../../${file}`, import.meta.url), "utf8")

test("LOC-20: a city with spaces connects as United_States New_York", () => {
  assert.deepEqual(Catalog.connectArgs({ kind: "city", code: "US", name: "United States", city: "New York" }), ["connect", "United_States", "New_York"])
})

test("LOC-04: a country without a translation keeps its English name, and sorts by it", () => {
  const Labels = load("Labels.js")
  const ru = { t: key => ({ "country.DE": "Германия" })[key] ?? key }
  const places = Catalog.localize([{ name: "Germany", code: "DE" }, { name: "Atlantis", code: "XA" }], c => Labels.countryName(c.code, c.name, ru))
  assert.deepEqual(places.map(c => c.local), ["Atlantis", "Германия"])
})

test("SRC-09: exact, then name starts, then word starts, then anywhere; at most 120", () => {
  const names = ["Anan", "An", "Bandar", "Big Anse", "Andorra"]
  const big = Catalog.parseCatalog(JSON.stringify(names.map((name, i) => ({ name, code: String.fromCharCode(65 + i) + "Z", cities: [] }))))
  assert.deepEqual(Catalog.search(big, "an").map(h => h.country.name), ["An", "Anan", "Andorra", "Big Anse", "Bandar"])
  const many = Catalog.parseCatalog(JSON.stringify([{ name: "Atlantis", code: "AT", cities: Array.from({ length: 200 }, (_, i) => ({ name: "Ancity " + i })) }]))
  assert.equal(Catalog.search(many, "an").length, 120)
})

test("DATA-24: malformed catalog entries are dropped, the rest load", () => {
  const bad = Catalog.parseCatalog(JSON.stringify([
    { name: "x".repeat(81), code: "AA", cities: [] },
    { name: "<b>B</b>", code: "BB", cities: [] },
    { name: "C\u0001", code: "CC", cities: [] },
    { name: "Dee", code: "dd", cities: [] },
    { name: "Eland", code: "EE", cities: [{ name: "Far", latitude: 91, longitude: 0 }] }
  ]))
  assert.deepEqual(bad.map(c => c.code), ["EE"])
  assert.equal(bad[0].cities[0].lat, null)
})

test("DATA-25: a catalog that is not JSON or not an array gives nothing", () => {
  assert.deepEqual(Catalog.parseCatalog("<html>"), [])
  assert.deepEqual(Catalog.parseCatalog('{"a":1}'), [])
})

test("DATA-34: no load request for a name that is not <Name> #<number>", () => {
  assert.equal(Catalog.validServerName("pl282.nordvpn.com"), false)
  assert.equal(Catalog.validServerName("Poland #282&limit=999"), false)
  assert.equal(Catalog.validServerName("Poland #282"), true)
})

test("DATA-40: home from the time zone link", () => {
  assert.equal(Geo.homeFromZone("/usr/share/zoneinfo/Europe/Warsaw", withCoords).city, "Warsaw")
  assert.equal(Geo.homeFromZone("/usr/share/zoneinfo/posix/Europe/Warsaw", withCoords).city, "Warsaw")
  assert.equal(Geo.homeFromZone("/usr/share/zoneinfo/Poland", withCoords).code, "PL")
})

test("ST-10: paused without a Pause time left line reads Paused", () => {
  assert.equal(Labels.heroLine(vpn("Status: Paused\n"), null, tr).text, "state.paused")
})

// The catalog the sandbox uses, a saved answer of the NordVPN API.
const saved = Catalog.parseCatalog(read("tools/look-panel/countries.json"))

test("MAP-07: an old one-word time zone puts home on the country's city with the most servers", () => {
  assert.equal(Geo.homeFromZone("/usr/share/zoneinfo/Poland", saved).city, "Warsaw")
  assert.equal(Geo.homeFromZone("/usr/share/zoneinfo/Poland", withCoords).city, "Warsaw")
})

test("MAP-08: UTC or a city Nord has no server in: no home, the server alone, no arc", () => {
  assert.equal(Geo.homeFromZone("/usr/share/zoneinfo/UTC", saved), null)
  assert.equal(Geo.homeFromZone("/usr/share/zoneinfo/America/Adak", saved), null)
  const server = Geo.pointFor(Geo.placeOf(saved, "Netherlands", "Amsterdam"), 360, 130, 74, -56)
  assert.ok(server)
  assert.equal(Geo.hasArc(null, server, 4), false)
})

test("DATA-61: the email of `nordvpn account` is never kept", () => {
  const a = Cli.parseAccount("Account information\nEmail address: someone@example.com\nSubscription: Active until Aug 14, 2027\n", 0)
  assert.ok(!JSON.stringify(a).includes("@"))
})

test("DATA-62: an error line loses its colors and is cut to 200 characters", () => {
  const line = Cli.firstLine("\u001b[31m" + "e".repeat(500) + "\u001b[0m\n")
  assert.equal(line, "e".repeat(200))
})

test("DATA-63: a city named -rf or --help is dropped", () => {
  const c = Catalog.parseCatalog(JSON.stringify([{ name: "Germany", code: "DE", cities: [{ name: "-rf" }, { name: "--help" }, { name: "Berlin" }] }]))
  assert.deepEqual(c[0].cities.map(x => x.name), ["Berlin"])
  assert.ok(catalog.length > 0)
})

// Words for parts the panel no longer has.
const gone = /\btiles?\b|power switch|hero switch/i

test("BAR-41: the manifest describes the panel as it is", () => {
  const m = JSON.parse(read("manifest.json"))
  assert.doesNotMatch(m.description, gone)
  assert.doesNotMatch(m.barWidget.description, gone)
})

test("BAR-40: the bar's settings name the widget and the interval the panel polls at", () => {
  const m = JSON.parse(read("manifest.json"))
  assert.equal(m.barWidget.displayName, "NordVPN")
  const [s] = m.barWidget.schema
  assert.equal(s.key, "refreshIntervalSec")
  assert.equal(m.barWidget.defaults.refreshIntervalSec, s.defaultValue)
  // Closed and idle, the panel polls at the setting, clamped to the schema's bounds.
  assert.equal(Cli.pollInterval(false, false, undefined), s.defaultValue * 1000)
  assert.equal(Cli.pollInterval(false, false, s.min - 1), s.min * 1000)
  assert.equal(Cli.pollInterval(false, false, s.max + 1), s.max * 1000)
  assert.match(read("plugin/Service.qml"), /pollInterval\([^)]*settings\.refreshIntervalSec/)
})

test("BAR-42: README and GLOSSARY name no part the panel no longer has", () => {
  assert.doesNotMatch(read("README.md"), gone)
  assert.doesNotMatch(read("GLOSSARY.md"), gone)
})

test("KEY-164: every key a hint names is in the README's key table, in the row of its tab", () => {
  const en = JSON.parse(read("texts/en.json"))
  const table = Object.fromEntries([...read("README.md").matchAll(/^\| (Search field|Elsewhere) \| (.*) \|$/gm)]
    .map(m => [m[1], [...m[2].matchAll(/`([^`]+)`/g)].map(k => k[1])]))
  // The search field takes the keys on Favorites and Locations; the panel itself on the others.
  const rowOf = { favorites: "Search field", locations: "Search field", specialty: "Elsewhere", settings: "Elsewhere" }
  for (const [view, row] of Object.entries(rowOf)) {
    const keys = en["keys." + view].split(" · ").flatMap(hint => {
      const k = hint.split(" ")[0]
      if (k === "↑↓") return ["↑", "↓"]
      if (k === "1-4") return ["1", "2", "3", "4"]
      return k.length === 3 && k[1] === "/" ? [k[0], k[2]] : [k]
    })
    assert.ok(keys.length > 2, view)
    assert.deepEqual(keys.filter(k => !table[row].includes(k)), [], `${view}: keys missing from the README's row "${row}"`)
  }
})

test("L10N-08: brand and feature names stay in English in every language", () => {
  const files = readdirSync(new URL("../../texts/", import.meta.url)).filter(f => f.endsWith(".json"))
  assert.ok(files.length > 40)
  const kept = { "setting.killswitch": "Kill Switch", "setting.protection": "Threat Protection", "signin.title": "NordVPN", "protocol.nordlynx": "NordLynx" }
  const bad = files.flatMap(f => {
    const s = JSON.parse(read("texts/" + f))
    return Object.entries(kept).filter(([key, name]) => !String(s[key]).includes(name)).map(([key]) => `${f} ${key}`)
  })
  assert.deepEqual(bad, [])
})

test("L10N-01: tools/check.mjs passes", async () => {
  const { execFileSync } = await import("node:child_process")
  execFileSync(process.execPath, [new URL("../../tools/check.mjs", import.meta.url).pathname], { stdio: "pipe" })
})
