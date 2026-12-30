// Tests for Hints.js. Run: node --test tests/
import { test } from "node:test"
import assert from "node:assert/strict"
import { readFileSync } from "node:fs"
import { load } from "./load.mjs"
import { markup } from "./fixtures.mjs"

const Hints = load("Hints.js")
const Settings = load("Settings.js")
const Labels = load("Labels.js")

// In the real texts, and without the marks that isolate each hint.
const speaks = language => {
  const texts = JSON.parse(readFileSync(new URL(`../../texts/${language}.json`, import.meta.url), "utf8"))
  return { t: (key, ...values) => Labels.fill(texts[key], values) }
}
const english = speaks("en")
const line = (at, tr = english) => Hints.line({ view: "favorites", page: "", searching: false, area: "", pointed: false, ...at }, tr).replace(/[\u2066-\u2069]/g, "")
const country = { type: "country", expandable: true, expanded: false, depth: 0 }

test("each tab, page and search has its keys while no row has the cursor", () => {
  const says = {
    "↑↓ move · Enter connect · Ctrl+S star · Delete remove": [{ view: "favorites" }],
    "↑↓ move · Enter connect · Ctrl+S star": [{ view: "locations" }, { view: "specialty" }, { searching: true }, { view: "settings", searching: true }, { view: "settings", page: "general", searching: true }],
    "↑↓ move · Enter toggle · ←→ protocol": [{ view: "settings" }],
    "↑↓ move · Enter toggle · ←→ protocol · Esc back": [{ view: "settings", page: "allowlist" }],
    "↑↓ move · Enter toggle · Esc back": ["security", "dns", "general"].map(page => ({ view: "settings", page })),
    "↑↓ move · Enter open · Esc back": [{ view: "settings", page: "account-details" }],
    "↑↓ move · Enter set · Esc back": [false, true].map(searching => ({ view: "settings", page: "autoconnect-place", searching }))
  }
  for (const said in says) for (const at of says[said]) assert.equal(line(at), said, JSON.stringify(at))
})

test("a search that finds nothing has no row for a key; the buttons keep theirs", () => {
  const missed = { searching: true, missed: true }
  for (const at of [{}, { area: "content" }, { view: "settings", page: "autoconnect-place" }, { view: "settings", page: "autoconnect-place", area: "content", pointed: true }])
    assert.equal(line({ ...missed, ...at }), "", JSON.stringify(at))
  assert.equal(line({ ...missed, area: "main" }), "↑↓ move · Enter press · Alt+1–4 tabs")
})

test("on the buttons and the tabs: the way to the tabs, which a page has none of", () => {
  assert.equal(line({ area: "main" }), "↑↓ move · Enter press · Alt+1–4 tabs")
  assert.equal(line({ area: "main", searching: true }), "↑↓ move · Enter press · Alt+1–4 tabs")
  assert.equal(line({ area: "tabs" }), "↑↓ move · ←→ tabs")
  for (const area of ["main", "back"]) assert.equal(line({ view: "settings", page: "general", area }), "↑↓ move · Enter toggle · Esc back", area)
})

test("on a place: open and close, and Ctrl+S and Delete only where they do something", () => {
  const says = (row, rightToLeft = false) => line({ area: "content", row, rightToLeft }).replace(" · Enter connect", "")
  for (const row of [country, { ...country, depth: 1 }]) assert.equal(says(row), "→ open · Ctrl+S star")
  for (const row of [{ ...country, expanded: true }, { type: "city", depth: 1 }]) assert.equal(says(row), "← close · Ctrl+S star")
  assert.equal(says({ type: "city", depth: 0, list: "recent" }), "↑↓ move · Ctrl+S star · Delete remove")
  assert.equal(says({ type: "quick" }), "↑↓ move")
  for (const row of [{ type: "header" }, undefined]) assert.equal(says(row), "↑↓ move · Ctrl+S star · Delete remove")
  assert.deepEqual([says(country, true), says({ ...country, expanded: true }, true)], ["← open · Ctrl+S star", "→ close · Ctrl+S star"], "from the right")
  assert.equal(line({ view: "settings", page: "autoconnect-place", searching: true, area: "content", row: country }), "→ open · Enter set · Esc back")
})

test("on a row of Settings: what Enter does there, and the arrows only where there are protocols", () => {
  const says = {
    "Enter toggle": ["killswitch", "routing", "allowlist-use", "dns-use"],
    "Enter toggle · ←→ protocol": ["protocol"],
    "Enter open": ["security", "account", "plan", "defaults", "terms", "fwmark", "dns-add"],
    "Enter open · ←→ protocol": ["allowlist-port"],
    "Enter/Delete remove": ["port:53/UDP", "subnet:192.0.2.0/24", "dns:1.1.1.1"],
    "": ["mfa", "dedicated-ip"]
  }
  const pageOf = id => /^dns:/.test(id) ? "dns" : Settings.entry(id) ? "allowlist" : Settings.pageOf(id)
  for (const said in says) for (const setting of says[said]) {
    const page = pageOf(setting)
    assert.equal(line({ view: "settings", page, area: "content", setting }), ["↑↓ move", said, page && "Esc back"].filter(Boolean).join(" · "), setting)
  }
})

test("under the mouse the line stands still from row to row, but for an entry, which Enter deletes", () => {
  const mouse = at => line({ area: "content", pointed: true, ...at })
  for (const row of [country, { type: "quick" }]) assert.equal(mouse({ row }), line({}))
  for (const area of ["main", "tabs"]) assert.equal(mouse({ area }), line({}), area)
  for (const [page, setting] of [["", "security"], ["allowlist", "allowlist-subnet"], ["account-details", "mfa"]])
    assert.equal(mouse({ view: "settings", page, setting }), line({ view: "settings", page }), setting)
  assert.equal(mouse({ view: "settings", page: "allowlist", setting: "port:53/UDP" }), "↑↓ move · Enter/Delete remove · Esc back")
})

test("each hint is isolated, and the line keeps its reading direction", () => {
  const at = { view: "settings", page: "", area: "" }
  assert.equal(Hints.line(at, english), "\u2068↑↓ move\u2069 · \u2068Enter toggle\u2069 · \u2068←→ protocol\u2069")
  const arabic = speaks("ar")
  assert.match(Hints.line(at, arabic), /^\u200F\u2068\u2066↑↓\u2069 [^·]+\u2069 · \u2068\u2066Enter\u2069 [^·]+\u2069 · \u2068\u2066←→\u2069 [^·]+\u2069$/)
  // A key in the marks of such a language is the same key.
  assert.equal(line({ view: "settings", area: "content", setting: "killswitch" }, arabic), line(at, arabic).split(" · ").slice(0, 2).join(" · "))
  assert.equal(Hints.line(at, { t: () => markup }), `\u2068${markup}\u2069`)
})

test("the sample for the height has each line", () => {
  const all = Hints.all(english)
  for (const at of [{}, { view: "locations" }, { view: "settings" }, { area: "main" }].concat(["general", "allowlist", "autoconnect-place"].map(page => ({ view: "settings", page })), { view: "settings", page: "dns", area: "content", setting: "dns:1.1.1.1" }))
    assert.ok(all.includes(Hints.line({ view: "favorites", page: "", searching: false, area: "", pointed: false, ...at }, english)), JSON.stringify(at))
})
