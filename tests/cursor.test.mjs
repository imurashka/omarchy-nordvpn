// Tests for Cursor.js. Run: node --test tests/
import { test } from "node:test"
import assert from "node:assert/strict"
import { load } from "./load.mjs"
import { catalog } from "./fixtures.mjs"

const Cursor = load("Cursor.js")
const Rows = load("Rows.js")

const settingIds = ["killswitch", "autoconnect", "protocol", "account"]

function page(over = {}) {
  const favorites = over.favorites ?? ["c:DE", "c:US", "c:LA", "c:AD", "t:DE:Berlin"]
  return {
    areas: ["hero", "pause", "favorites", "recents", "tabs", "content"],
    tabs: ["locations", "specialty", "settings"],
    pause: ["5m", "15m", "30m", "1h"],
    favTiles: Rows.favoriteRows(catalog, favorites),
    recentTiles: Rows.recentRows(catalog, ["t:US:Seattle", "g:P2P"], favorites),
    rows: Rows.locationRows(catalog, "", favorites, over.expanded ?? ""),
    groups: [Rows.groupRow("P2P", []), Rows.groupRow("Double_VPN", [])],
    settingIds, protocolCount: 4, currentProtocol: 2,
    ...over
  }
}

const start = { active: false, area: "content", view: "locations", pauseIndex: 0, favIndex: 0, recentIndex: 0, locIndex: 0,
  groupIndex: 0, settingIndex: 0, protocolIndex: 0, expandedCode: "" }

function keys(cursor, p, ...moves) {
  for (const [dx, dy] of moves) cursor = Cursor.move(cursor, p, dx, dy)
  return cursor
}

test("areas follow what the panel shows", () => {
  assert.deepEqual(Cursor.areas({ installed: false }, false, 0), ["setup"])
  assert.deepEqual(Cursor.areas({ installed: true, problem: "daemon", loggedIn: null }, false, 3), ["setup"])
  assert.deepEqual(Cursor.areas({ installed: true, problem: "access", loggedIn: false }, false, 3), ["setup"])
  assert.deepEqual(Cursor.areas({ installed: true, loggedIn: false }, false, 3), ["signin"])
  assert.deepEqual(Cursor.areas({ installed: true, loggedIn: true }, true, 2, 1), ["hero", "pause", "favorites", "recents", "tabs", "content"])
  assert.deepEqual(Cursor.areas({ installed: true, loggedIn: true }, false, 0, 1), ["hero", "recents", "tabs", "content"])
  assert.deepEqual(Cursor.areas({ installed: true, loggedIn: null }, false, 0, 0), ["hero", "tabs", "content"])
})

test("the first key only shows the cursor, and leaves the input alone", () => {
  const before = { ...start }
  const c = Cursor.move(start, page(), 0, 1)
  assert.deepEqual(start, before)
  assert.equal(c.active, true)
  assert.equal(c.area, "content")
  assert.equal(c.locIndex, 0)
})

test("up from the list's top goes through tabs, recents, favorites and pause to the hero", () => {
  const p = page()
  let c = keys({ ...start, active: true }, p, [0, -1])
  assert.equal(c.area, "tabs")
  c = keys(c, p, [0, -1])
  assert.deepEqual([c.area, c.recentIndex], ["recents", 0])
  c = keys(c, p, [0, -1])
  assert.deepEqual([c.area, c.favIndex], ["favorites", 0])
  c = keys(c, p, [0, -1], [0, -1])
  assert.equal(c.area, "hero")
  c = keys(c, p, [0, -1])
  assert.equal(c.area, "hero")
})

test("down into the content lands on its first row, up into it on its last", () => {
  const p = page()
  const down = keys({ ...start, active: true, area: "tabs" }, p, [0, 1])
  assert.deepEqual([down.area, down.locIndex], ["content", 0])
  const settings = keys({ ...start, active: true, area: "tabs", view: "settings", settingIndex: 3 }, p, [0, 1])
  assert.equal(settings.settingIndex, 0)
})

test("tiles: left and right in a row, up and down between the rows", () => {
  // Three favorites fit in the row; the rest stay off it.
  const p = page({ favTiles: Rows.favoriteRows(catalog, ["c:DE", "c:US", "c:LA"]) })
  let c = { ...start, active: true, area: "favorites", favIndex: 0 }
  c = keys(c, p, [1, 0], [1, 0], [1, 0])
  assert.equal(c.favIndex, 2)
  c = keys(c, p, [0, 1])
  // Each row keeps its own place: the cursor lands where it was in recents.
  assert.deepEqual([c.area, c.recentIndex], ["recents", 0])
  c = keys(c, p, [1, 0], [1, 0])
  assert.equal(c.recentIndex, 1)
  c = keys(c, p, [0, 1])
  assert.equal(c.area, "tabs")
})

test("left and right switch tabs and pause chips", () => {
  const p = page()
  let c = keys({ ...start, active: true, area: "tabs" }, p, [1, 0], [1, 0], [1, 0])
  assert.equal(c.view, "settings")
  c = keys({ ...start, active: true, area: "pause" }, p, [1, 0], [1, 0], [1, 0], [1, 0], [1, 0])
  assert.equal(c.pauseIndex, 3)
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
  const p = page()
  let c = keys({ ...start, active: true }, p, [0, 1])
  assert.notEqual(p.rows[c.locIndex].type, "header")
  c = keys({ ...start, active: true, locIndex: 0 }, p, [0, -1])
  assert.equal(c.area, "tabs")
})

test("the protocol card: landing on it shows the protocol in use", () => {
  const p = page()
  let c = keys({ ...start, active: true, view: "settings", settingIndex: 1 }, p, [0, 1])
  assert.deepEqual([c.settingIndex, c.protocolIndex], [2, 2])
  c = keys(c, p, [1, 0], [1, 0], [1, 0])
  assert.equal(c.protocolIndex, 3)
  assert.deepEqual(Cursor.activate(c, p), { action: "setting", id: "protocol" })
})

test("enter, F and Delete act on what the cursor is on", () => {
  const p = page()
  assert.equal(Cursor.activate(start, p), null)
  assert.deepEqual(Cursor.activate({ ...start, active: true, area: "hero" }, p), { action: "power" })
  assert.deepEqual(Cursor.activate({ ...start, active: true, area: "setup" }, p), { action: "setup" })
  assert.deepEqual(Cursor.activate({ ...start, active: true, area: "pause", pauseIndex: 9 }, p), { action: "pause", value: "1h" })
  assert.equal(Cursor.activate({ ...start, active: true, area: "favorites", favIndex: 1 }, p).row.key, "c:US")
  assert.equal(Cursor.activate({ ...start, active: true, area: "recents", recentIndex: 1 }, p).row.key, "g:P2P")
  assert.equal(Cursor.activate({ ...start, active: true, view: "specialty", groupIndex: 1 }, p).row.key, "g:Double_VPN")
  assert.equal(Cursor.favoriteKey({ ...start, active: true, area: "favorites", favIndex: 4 }, p), "t:DE:Berlin")
  assert.equal(Cursor.favoriteKey({ ...start, active: true, area: "recents" }, p), "t:US:Seattle")
  assert.equal(Cursor.favoriteKey({ ...start, active: true, area: "hero" }, p), "")
  // A hidden cursor stars nothing, though it still sits on a row.
  assert.equal(Cursor.favoriteKey({ ...start, area: "favorites", favIndex: 4 }, p), "")
  assert.deepEqual(Cursor.removal({ ...start, active: true, area: "recents", recentIndex: 1 }, p), { list: "recent", key: "g:P2P" })
  assert.deepEqual(Cursor.removal({ ...start, active: true, area: "favorites", favIndex: 1 }, p), { list: "favorites", key: "c:US" })
  assert.equal(Cursor.removal({ ...start, active: true, locIndex: 0 }, p), null)
  assert.equal(Cursor.removal({ ...start, area: "recents" }, p), null)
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

test("fit: the cursor leaves areas, headers and tiles that went away", () => {
  const p = page({ areas: ["hero", "tabs", "content"], favorites: ["c:DE"] })
  const header = p.rows.findIndex(r => r.type === "header")
  const c = Cursor.fit({ ...start, area: "favorites", locIndex: header, favIndex: 3, recentIndex: 5 }, p)
  assert.deepEqual([c.area, c.locIndex, c.favIndex, c.recentIndex], ["content", 0, 0, 1])
})
