// Tests for Cursor.js. Run: node --test tests/
import { test } from "node:test"
import assert from "node:assert/strict"
import { load } from "./load.mjs"
import { catalog } from "./fixtures.mjs"

const Cursor = load("Cursor.js")
const Rows = load("Rows.js")

const settingIds = ["killswitch", "autoconnect", "protocol", "account"]
const favorites = ["c:DE", "c:US", "t:DE:Berlin"]

function page(over = {}) {
  return {
    areas: ["main", "tabs", "content"],
    tabs: ["favorites", "locations", "specialty", "settings"],
    main: ["pause", "disconnect"],
    list: true,
    rows: Rows.locationRows(catalog, "", favorites, over.expanded ?? ""),
    groups: [Rows.groupRow("P2P", []), Rows.groupRow("Double_VPN", [])],
    settingIds, protocolCount: 4, currentProtocol: 2,
    ...over
  }
}

// The Favorites tab: favorites, then the recent places under a header.
const favoritesPage = () => page({ rows: Rows.favoritesTab(catalog, favorites, ["t:US:Seattle", "g:P2P"]) })

const start = { active: false, area: "content", view: "locations", mainIndex: 0, locIndex: 0,
  groupIndex: 0, settingIndex: 0, protocolIndex: 0, expandedCode: "" }

function keys(cursor, p, ...moves) {
  for (const [dx, dy] of moves) cursor = Cursor.move(cursor, p, dx, dy)
  return cursor
}

test("areas follow what the panel shows; a search hides the tabs", () => {
  assert.deepEqual(Cursor.areas({ installed: false }, false), ["setup"])
  assert.deepEqual(Cursor.areas({ installed: true, problem: "daemon", loggedIn: null }, false), ["setup"])
  assert.deepEqual(Cursor.areas({ installed: true, problem: "access", loggedIn: false }, false), ["setup"])
  assert.deepEqual(Cursor.areas({ installed: true, loggedIn: false }, false), ["signin"])
  assert.deepEqual(Cursor.areas({ installed: true, loggedIn: true }, false), ["main", "tabs", "content"])
  assert.deepEqual(Cursor.areas({ installed: true, loggedIn: null }, true), ["main", "content"])
})

test("the first key only shows the cursor, and leaves the input alone", () => {
  const before = { ...start }
  const c = Cursor.move(start, page(), 0, 1)
  assert.deepEqual(start, before)
  assert.equal(c.active, true)
  assert.equal(c.area, "content")
  assert.equal(c.locIndex, 0)
})

test("up from the list's top goes through the tabs to the buttons under the map", () => {
  const p = page()
  let c = keys({ ...start, active: true }, p, [0, -1])
  assert.equal(c.area, "tabs")
  c = keys(c, p, [0, -1])
  assert.deepEqual([c.area, c.mainIndex], ["main", 0])
  c = keys(c, p, [0, -1])
  assert.equal(c.area, "main")
})

test("down into the content lands on its first row, up into it on its last", () => {
  const p = page()
  const down = keys({ ...start, active: true, area: "tabs" }, p, [0, 1])
  assert.deepEqual([down.area, down.locIndex], ["content", 0])
  const settings = keys({ ...start, active: true, area: "tabs", view: "settings", settingIndex: 3 }, page({ list: false }), [0, 1])
  assert.equal(settings.settingIndex, 0)
})

test("left and right switch tabs and walk the buttons", () => {
  const p = page()
  let c = keys({ ...start, active: true, area: "tabs" }, p, [1, 0], [1, 0], [1, 0], [1, 0])
  assert.equal(c.view, "settings")
  c = keys({ ...start, active: true, area: "main" }, p, [1, 0], [1, 0])
  assert.equal(c.mainIndex, 1)
  const lengths = page({ main: ["5m", "15m", "30m", "1h"] })
  c = keys({ ...c, mainIndex: 1 }, lengths, [1, 0], [1, 0], [1, 0])
  assert.equal(c.mainIndex, 3)
})

test("right opens a country, left closes it, left on a city goes to its country", () => {
  const rows = page().rows
  const de = rows.findIndex(r => r.type === "country" && r.target.code === "DE")
  let c = keys({ ...start, active: true, locIndex: de }, page(), [1, 0])
  assert.equal(c.expandedCode, "DE")
  const open = page({ expanded: "DE" })
  c = keys(c, open, [0, 1])
  assert.equal(open.rows[c.locIndex].type, "city")
  c = keys(c, open, [-1, 0])
  assert.deepEqual([c.locIndex, c.expandedCode], [de, ""])
})

test("the list skips headers, and up from its top leaves it", () => {
  const p = favoritesPage()
  const recentHeader = p.rows.findIndex(r => r.type === "header")
  let c = keys({ ...start, active: true, view: "favorites", locIndex: recentHeader - 1 }, p, [0, 1])
  assert.equal(c.locIndex, recentHeader + 1)
  c = keys({ ...start, active: true, locIndex: 0 }, p, [0, -1])
  assert.equal(c.area, "tabs")
})

test("the protocol card: landing on it shows the protocol in use", () => {
  const p = page({ list: false })
  let c = keys({ ...start, active: true, view: "settings", settingIndex: 1 }, p, [0, 1])
  assert.deepEqual([c.settingIndex, c.protocolIndex], [2, 2])
  c = keys(c, p, [1, 0], [1, 0], [1, 0])
  assert.equal(c.protocolIndex, 3)
  assert.deepEqual(Cursor.activate(c, p), { action: "setting", id: "protocol" })
})

test("enter, F and Delete act on what the cursor is on", () => {
  const p = favoritesPage()
  assert.equal(Cursor.activate(start, p), null)
  assert.deepEqual(Cursor.activate({ ...start, active: true, area: "setup" }, p), { action: "setup" })
  assert.deepEqual(Cursor.activate({ ...start, active: true, area: "main", mainIndex: 9 }, p), { action: "main", id: "disconnect" })
  assert.equal(Cursor.activate({ ...start, active: true, view: "favorites", locIndex: 0 }, p).row.key, "r")
  const specialty = page({ list: false })
  assert.equal(Cursor.activate({ ...start, active: true, view: "specialty", groupIndex: 1 }, specialty).row.key, "g:Double_VPN")
  assert.equal(Cursor.favoriteKey({ ...start, active: true, view: "favorites", locIndex: 3 }, p), "t:DE:Berlin")
  assert.equal(Cursor.favoriteKey({ ...start, active: true, area: "main" }, p), "")
  // A hidden cursor stars nothing, though it still sits on a row.
  assert.equal(Cursor.favoriteKey({ ...start, view: "favorites", locIndex: 3 }, p), "")
  const seattle = p.rows.findIndex(r => r.key === "t:US:Seattle")
  assert.deepEqual(Cursor.removal({ ...start, active: true, view: "favorites", locIndex: seattle }, p), { list: "recent", key: "t:US:Seattle" })
  assert.deepEqual(Cursor.removal({ ...start, active: true, view: "favorites", locIndex: 1 }, p), { list: "favorites", key: p.rows[1].key })
  // Fastest server is no place to take out.
  assert.equal(Cursor.removal({ ...start, active: true, view: "favorites", locIndex: 0 }, p), null)
  // Only the Favorites tab takes places out.
  assert.equal(Cursor.removal({ ...start, active: true, view: "locations", locIndex: 1 }, page()), null)
  assert.equal(Cursor.removal({ ...start, view: "favorites", locIndex: 1 }, p), null)
})

test("the search field steps the list, starting at its first row", () => {
  const p = page()
  let c = Cursor.searchStep({ ...start, active: true, area: "tabs", locIndex: 5 }, p, 1)
  assert.deepEqual([c.area, c.locIndex], ["content", 0])
  c = Cursor.searchStep(c, p, 1)
  assert.notEqual(c.locIndex, 0)
  c = Cursor.searchStep(Cursor.searchStep(c, p, -1), p, -1)
  assert.equal(c.area, "tabs")
})

test("fit: the cursor leaves areas, headers and buttons that went away", () => {
  const p = page({ areas: ["main", "content"], main: ["quick"] })
  const header = p.rows.findIndex(r => r.type === "header")
  const c = Cursor.fit({ ...start, area: "tabs", locIndex: header, mainIndex: 3 }, p)
  assert.deepEqual([c.area, c.locIndex, c.mainIndex], ["content", 0, 0])
})
