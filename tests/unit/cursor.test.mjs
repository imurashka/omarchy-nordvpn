// Tests for Cursor.js. Run: node --test tests/
import { test } from "node:test"
import assert from "node:assert/strict"
import { load } from "./load.mjs"
import { catalog } from "./fixtures.mjs"

const Catalog = load("Catalog.js")
const Cursor = load("Cursor.js")
const Rows = load("Rows.js")

const unlisted = () => null
const settingIds = ["killswitch", "autoconnect", "protocol", "account"]
const favorites = ["c:DE", "c:US", "t:DE:Berlin"]

function page(over = {}) {
  return {
    areas: ["head", "main", "tabs", "content"],
    tabs: ["favorites", "locations", "specialty", "settings"],
    head: ["support"],
    main: ["pause", "disconnect"],
    list: true,
    rows: Rows.locationRows(catalog, favorites, over.open ?? ""),
    settingIds, protocolCount: 4, currentProtocol: 2,
    ...over
  }
}

// The Favorites tab: favorites, then the recent places under a header.
const favoritesPage = () => page({ rows: Rows.favoritesTab(catalog, [], unlisted, favorites, ["t:US:Seattle", "g:P2P"], "") })
// The Specialty tab, Double VPN with the catalog's countries.
const groups = [{ group: "P2P", places: [] }, { group: "Double_VPN", places: catalog }]
const specialtyPage = (open = "") => page({ rows: Rows.specialtyRows(groups, [], open) })

const start = { active: false, area: "content", view: "locations", mainIndex: 0, locIndex: 0,
  settingIndex: 0, protocolIndex: 0, openPath: "" }

function keys(cursor, p, ...moves) {
  for (const [dx, dy] of moves) cursor = Cursor.move(cursor, p, dx, dy)
  return cursor
}

test("areas follow what the panel shows; a search hides the tabs", () => {
  assert.deepEqual(Cursor.areas({ installed: false }, false), ["setup"])
  assert.deepEqual(Cursor.areas({ installed: true, problem: "daemon", loggedIn: null }, false), ["setup"])
  assert.deepEqual(Cursor.areas({ installed: true, problem: "access", loggedIn: false }, false), ["setup"])
  // NordVPN does not answer, or not yet: nothing to press.
  assert.deepEqual(Cursor.areas({ installed: true, problem: "silent", loggedIn: false }, false), ["waiting"])
  assert.deepEqual(Cursor.areas({ installed: true, problem: "starting", loggedIn: null }, true), ["waiting"])
  assert.deepEqual(Cursor.areas({ installed: true, loggedIn: false }, false), ["signin"])
  assert.deepEqual(Cursor.areas({ installed: true, loggedIn: true }, false), ["head", "main", "tabs", "content"])
  assert.deepEqual(Cursor.areas({ installed: true, loggedIn: null }, true), ["head", "main", "content"])
  // One level deeper: the way back in the place of the tabs, in a search too.
  for (const searching of [false, true]) assert.deepEqual(Cursor.areas({ installed: true, loggedIn: true }, searching, true), ["head", "main", "back", "content"])
  assert.deepEqual(Cursor.areas({ installed: true, loggedIn: false }, false, true), ["signin"])
})

test("consent undefined: the consent step, only when signed out and the settings are known", () => {
  const consent = (over) => ({ installed: true, loggedIn: false, vpnSettings: { known: true, consent: "undefined" }, ...over })
  assert.deepEqual(Cursor.areas(consent(), false), ["consent"])
  // Unknown account: the full panel, as before the first answer.
  assert.deepEqual(Cursor.areas(consent({ loggedIn: null }), false), ["head", "main", "tabs", "content"])
  assert.deepEqual(Cursor.areas(consent({ loggedIn: true }), false), ["head", "main", "tabs", "content"])
  assert.deepEqual(Cursor.areas(consent({ problem: "daemon" }), false), ["setup"])
  assert.deepEqual(Cursor.areas(consent({ vpnSettings: { known: false, consent: "undefined" } }), false), ["signin"])
  // An older client without the line, and an answer given: the sign-in.
  for (const value of ["", "enabled", "disabled"])
    assert.deepEqual(Cursor.areas(consent({ vpnSettings: { known: true, consent: value } }), false), ["signin"])
})

test("consent step: Left and Right between the buttons, Up to the Privacy Policy, Down back", () => {
  const p = page({ areas: ["consent"] })
  const c = { ...start, active: true, area: "consent", consentIndex: 0 }
  assert.deepEqual(Cursor.activate(c, p), { action: "consentDeny" })
  assert.equal(keys(c, p, [-1, 0]).consentIndex, 0)
  const allow = keys(c, p, [1, 0], [1, 0])
  assert.equal(allow.consentIndex, 1)
  assert.deepEqual(Cursor.activate(allow, p), { action: "consentAllow" })
  const policy = keys(allow, p, [0, -1])
  assert.equal(policy.consentIndex, Cursor.POLICY)
  assert.deepEqual(Cursor.activate(policy, p), { action: "policy" })
  assert.equal(keys(policy, p, [0, -1], [1, 0], [-1, 0]).consentIndex, Cursor.POLICY)
  assert.equal(keys(policy, p, [0, 1]).consentIndex, 0)
  assert.equal(keys(c, p, [0, 1]).consentIndex, 0)
  assert.equal(keys(c, p, [0, 1]).area, "consent")
  // No cursor shown: Enter does nothing.
  assert.equal(Cursor.activate({ ...c, active: false }, p), null)
})

test("the head: Up from the buttons goes to its first item, Left and Right walk it, Down goes back to the button", () => {
  const items = (updateVersion, restartVersion = "", updateUrl = "https://github.com/x") => Cursor.headItems({ updateVersion, restartVersion, updateUrl })
  assert.deepEqual([items(""), items("9.0.0"), items("9.0.0", "", ""), items("", "9.0.0")], [["support"], ["update", "notes"], ["update"], ["restart"]])
  const p = page({ head: items("9.0.0") })
  const c = { ...start, active: true, area: "main", mainIndex: 1 }
  const update = keys(c, p, [0, -1])
  assert.deepEqual([update.area, Cursor.activate(update, p)], ["head", { action: "head", id: "update" }])
  assert.deepEqual(keys(update, p, [0, -1], [-1, 0]), update)
  const notes = keys(update, p, [1, 0], [1, 0])
  assert.deepEqual(Cursor.activate(notes, p), { action: "head", id: "notes" })
  assert.deepEqual([keys(notes, p, [0, 1]).area, keys(notes, p, [0, 1]).mainIndex], ["main", 1])
  // Another item in the place of the one with the cursor does not get it.
  assert.deepEqual([Cursor.fit(notes, p).headItem, Cursor.fit(notes, p).active], ["notes", true])
  const gone = Cursor.fit(notes, page({ head: ["restart"] }))
  assert.deepEqual([gone.area, gone.active], ["main", false])
})

test("an error with a page: its link stands between the head and the buttons", () => {
  const p = page({ errorPage: true })
  const c = { ...start, active: true, area: "main", mainIndex: 1 }
  const link = keys(c, p, [0, -1])
  assert.deepEqual([link.area, link.mainIndex], ["main", Cursor.PAGE])
  assert.deepEqual(Cursor.activate(link, p), { action: "errorPage" })
  assert.deepEqual(keys(link, p, [1, 0], [-1, 0]), link)
  assert.equal(keys(link, p, [0, -1]).area, "head")
  assert.deepEqual(keys(link, p, [0, -1], [0, 1]).mainIndex, Cursor.PAGE)
  assert.deepEqual([keys(link, p, [0, 1]).area, keys(link, p, [0, 1]).mainIndex], ["main", 0])
  assert.equal(keys(link, p, [0, 1], [0, 1]).area, "tabs")
  // From the tabs Up stops at the buttons first.
  assert.deepEqual(keys({ ...c, area: "tabs" }, p, [0, -1]).mainIndex, 1)
  // New rows leave the cursor on the link; new buttons and an error that goes do not.
  assert.equal(Cursor.fit(link, p).mainIndex, Cursor.PAGE)
  assert.equal(Cursor.fit(link, p, true).mainIndex, 0)
  assert.equal(Cursor.fit(link, page()).mainIndex, 0)
  // With no page there is no link.
  assert.equal(keys(c, page(), [0, -1]).area, "head")
  assert.deepEqual(Cursor.activate({ ...c, mainIndex: Cursor.PAGE }, page()), { action: "main", id: "pause" })
})

test("the first key only shows the cursor, and leaves the input alone", () => {
  const before = { ...start }
  const c = Cursor.move(start, page(), 0, 1)
  assert.deepEqual(start, before)
  assert.equal(c.active, true)
  assert.equal(c.area, "content")
  assert.equal(c.locIndex, 0)
})

test("up from the list's top goes through the tabs and the buttons under the map to the head", () => {
  const p = page()
  let c = keys({ ...start, active: true }, p, [0, -1])
  assert.equal(c.area, "tabs")
  c = keys(c, p, [0, -1])
  assert.deepEqual([c.area, c.mainIndex], ["main", 0])
  c = keys(c, p, [0, -1], [0, -1])
  assert.equal(c.area, "head")
})

test("the places for auto-connect: up from the top is the way back, which Enter takes; left and right open no tab", () => {
  const p = page({ areas: ["main", "back", "content"] })
  const c = { ...start, active: true, view: "settings" }
  const back = keys(c, p, [0, -1])
  assert.equal(back.area, "back")
  assert.deepEqual(Cursor.activate(back, p), { action: "back" })
  const aside = keys(back, p, [1, 0], [-1, 0], [-1, 0])
  assert.deepEqual([aside.area, aside.view], ["back", "settings"])
  assert.equal(keys(back, p, [0, -1]).area, "main")
  assert.deepEqual([keys(back, p, [0, 1]).area, keys(back, p, [0, 1]).locIndex], ["content", 0])
  assert.deepEqual(Cursor.activate(c, p), { action: "choose", row: p.rows[0] })
})

test("down from the tabs lands on the first selectable row", () => {
  const p = page({ rows: [{ type: "header" }, { type: "country" }, { type: "country" }] })
  const down = keys({ ...start, active: true, area: "tabs", locIndex: 2 }, p, [0, 1])
  assert.deepEqual([down.area, down.locIndex], ["content", 1])
})

test("left and right switch tabs and walk the buttons", () => {
  const p = page()
  let c = keys({ ...start, active: true, area: "tabs" }, p, [1, 0], [1, 0], [1, 0], [1, 0])
  assert.equal(c.view, "settings")
  c = keys(c, p, [-1, 0], [-1, 0], [-1, 0], [-1, 0])
  assert.equal(c.view, "favorites")
  c = keys({ ...start, active: true, area: "main" }, p, [1, 0], [1, 0])
  assert.equal(c.mainIndex, 1)
  c = keys(c, p, [-1, 0], [-1, 0])
  assert.equal(c.mainIndex, 0)
  c = keys(c, p, [0, 1])
  assert.deepEqual([c.area, c.view], ["tabs", "locations"])
  const lengths = page({ main: ["5m", "15m", "30m", "1h", "24h"] })
  c = keys({ ...c, area: "main", mainIndex: 1 }, lengths, [1, 0], [1, 0], [1, 0], [1, 0])
  assert.equal(c.mainIndex, 4)
})

test("right opens a country, left closes it, left on a city goes to its country", () => {
  const rows = page().rows
  const de = rows.findIndex(r => r.type === "country" && r.target.code === "DE")
  let c = keys({ ...start, active: true, locIndex: de }, page(), [1, 0])
  assert.equal(c.openPath, "c:DE")
  const open = page({ open: "c:DE" })
  assert.deepEqual(Cursor.move(c, open, 1, 0), c)
  assert.deepEqual(Cursor.move(c, open, -1, 0), { ...c, openPath: "" })
  c = keys(c, open, [0, 1])
  assert.equal(open.rows[c.locIndex].type, "city")
  c = keys(c, open, [-1, 0])
  assert.deepEqual([c.locIndex, c.openPath], [de, ""])
})

test("right opens a server group and a country of it, left goes back one level a time, from any row", () => {
  let p = specialtyPage()
  const on = (cursor, dx, dy = 0) => { const c = Cursor.move(cursor, p, dx, dy); p = specialtyPage(c.openPath); return c }
  let c = { ...start, active: true, view: "specialty", locIndex: 1 }
  // A group with no places known does not open.
  assert.deepEqual(Cursor.move({ ...c, locIndex: 0 }, p, 1, 0), { ...c, locIndex: 0 })
  c = on(c, 1)
  assert.deepEqual([c.openPath, c.locIndex], ["g:Double_VPN", 1])
  const us = p.rows.findIndex(r => r.key === "g:Double_VPN:US")
  c = on({ ...c, locIndex: us }, 1)
  assert.equal(c.openPath, "g:Double_VPN/g:Double_VPN:US")
  c = on(on(c, 0, 1), 0, 1)
  assert.equal(p.rows[c.locIndex].key, "g:Double_VPN:US:Seattle")
  c = on(c, -1)
  assert.deepEqual([p.rows[c.locIndex].key, c.openPath], ["g:Double_VPN:US", "g:Double_VPN"])
  // The last country is far down; one key goes back to the group and closes it.
  c = on(c, -1)
  assert.deepEqual([p.rows[c.locIndex].key, c.openPath, p.rows.length], ["g:Double_VPN", "", 2])
  assert.deepEqual(on(c, -1), c)
})

test("the list skips headers in both directions and stops at the last row", () => {
  const p = favoritesPage()
  const recentHeader = p.rows.findIndex(r => r.type === "header")
  let c = keys({ ...start, active: true, view: "favorites", locIndex: recentHeader - 1 }, p, [0, 1])
  assert.equal(c.locIndex, recentHeader + 1)
  assert.equal(Cursor.move(c, p, 0, -1).locIndex, recentHeader - 1)
  c = keys(c, p, [0, 1], [0, 1])
  assert.deepEqual([c.area, c.locIndex], ["content", p.rows.length - 1])
  for (const dx of [-1, 1]) assert.deepEqual(Cursor.move(c, p, dx, 0), c)
  const city = { ...c, locIndex: recentHeader + 1 }
  assert.deepEqual(Cursor.move(city, p, -1, 0), city)
})

test("Specialty starts at the first group and goes back to the tabs from there", () => {
  const p = specialtyPage()
  const tab = { ...start, active: true, area: "tabs", view: "specialty", locIndex: 1 }
  const first = Cursor.move(tab, p, 0, 1)
  assert.deepEqual([first.area, first.locIndex], ["content", 0])
  assert.equal(Cursor.move(first, p, 0, -1).area, "tabs")
  const last = keys(first, p, [0, 1], [0, 1])
  assert.deepEqual([last.area, last.locIndex], ["content", 1])
  assert.equal(Cursor.move(last, p, 0, -1).locIndex, 0)
})

test("Settings starts at the first row and stays within the list", () => {
  const p = page({ list: false })
  const tab = { ...start, active: true, area: "tabs", view: "settings", settingIndex: 3 }
  const first = Cursor.move(tab, p, 0, 1)
  assert.deepEqual([first.area, first.settingIndex], ["content", 0])
  assert.equal(Cursor.move(first, p, 0, -1).area, "tabs")
  const last = keys(first, p, [0, 1], [0, 1], [0, 1], [0, 1])
  assert.deepEqual([last.area, last.settingIndex], ["content", 3])
  for (const dx of [-1, 1]) assert.deepEqual(Cursor.move(last, p, dx, 0), last)
  const protocol = Cursor.move({ ...last, protocolIndex: 0 }, p, 0, -1)
  assert.deepEqual([protocol.settingIndex, protocol.protocolIndex], [2, 2])
})

test("the protocol card starts on the protocol in use and stops at both ends", () => {
  const p = page({ list: false })
  let c = keys({ ...start, active: true, view: "settings", settingIndex: 1 }, p, [0, 1])
  assert.deepEqual([c.settingIndex, c.protocolIndex], [2, 2])
  c = keys(c, p, [1, 0], [1, 0], [1, 0])
  assert.equal(c.protocolIndex, 3)
  c = keys(c, p, [-1, 0], [-1, 0], [-1, 0], [-1, 0])
  assert.equal(c.protocolIndex, 0)
  assert.deepEqual(Cursor.activate(c, p), { action: "setting", id: "protocol" })
})

test("setup stays in its only area on every arrow", () => {
  const c = { ...start, active: true, area: "setup" }
  const p = page({ areas: ["setup"] })
  for (const [dx, dy] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) {
    assert.deepEqual(Cursor.move(c, p, dx, dy), c)
  }
  assert.deepEqual(Cursor.activate(c, p), { action: "setup" })
})

test("sign-in: Up and Down walk its items, Left and Right do nothing, Enter does the item's action", () => {
  const p = page({ areas: ["signin"], signin: ["login", "paste", "tokens"], pasteText: true })
  const c = { ...start, active: true, area: "signin", signinIndex: 0 }
  assert.deepEqual(Cursor.activate(c, p), { action: "login" })
  assert.deepEqual(Cursor.move(c, p, 1, 0), c)
  assert.deepEqual(Cursor.move(c, p, -1, 0), c)
  assert.equal(keys(c, p, [0, -1]).signinIndex, 0)
  assert.deepEqual(Cursor.activate(keys(c, p, [0, 1]), p), { action: "paste" })
  const last = keys(c, p, [0, 1], [0, 1], [0, 1])
  assert.equal(last.signinIndex, 2)
  assert.equal(last.area, "signin")
  assert.deepEqual(Cursor.activate(last, p), { action: "tokens" })
  // Kill Switch on: its button takes the card's place.
  assert.deepEqual(Cursor.activate(c, page({ areas: ["signin"], signin: ["killSwitchOff", "paste"] })), { action: "killSwitchOff" })
  assert.equal(Cursor.activate(c, page({ areas: ["signin"], signin: [] })), null)
})

test("sign-in: the empty paste field has nothing to press, so Up and Down step over it", () => {
  const p = page({ areas: ["signin"], signin: ["login", "paste", "tokens"], pasteText: false })
  const c = { ...start, active: true, area: "signin", signinIndex: 0 }
  const down = keys(c, p, [0, 1])
  assert.deepEqual(Cursor.activate(down, p), { action: "tokens" })
  assert.equal(keys(down, p, [0, 1]).signinIndex, 2)
  assert.deepEqual(Cursor.activate(keys(down, p, [0, -1]), p), { action: "login" })
  // With Kill Switch on the empty field is last: the cursor stays on the button.
  const blocked = page({ areas: ["signin"], signin: ["killSwitchOff", "paste"], pasteText: false })
  assert.equal(keys(c, blocked, [0, 1]).signinIndex, 0)
})

test("sign-in: Kill Switch on turns off what opens a page; turned off there, it can be turned on again, and the cursor starts on the card", () => {
  const items = (killSwitch, killSwitchOffHere) => Cursor.signinItems({ killSwitch, killSwitchOffHere })
  assert.deepEqual(items(false, false), ["login", "paste", "tokens"])
  assert.deepEqual(items(true, false), ["killSwitchOff", "paste"])
  assert.deepEqual(items(false, true), ["killSwitchOn", "login", "paste", "tokens"])
  // Pressed, and NordVPN has not turned it off yet.
  assert.deepEqual(items(true, true), ["killSwitchOff", "paste"])
  assert.deepEqual([[false, false], [true, false], [false, true]].map(a => Cursor.signinStart(items(...a))), [0, 0, 1])
  assert.equal(Cursor.signinStart(undefined), 0)
  // An emptied paste field gives the cursor back to the card, not to Turn on Kill Switch.
  const p = page({ areas: ["signin"], signin: items(false, true) })
  const typed = Cursor.followPaste({ ...start, active: true, area: "signin", signinIndex: 1 }, p, true)
  assert.deepEqual(Cursor.activate(typed, p), { action: "paste" })
  assert.deepEqual(Cursor.activate(Cursor.followPaste(typed, p, false), p), { action: "login" })
})

test("with tabs hidden, the first row and the buttons are next to each other", () => {
  const p = page({ areas: ["main", "content"] })
  const stale = { ...start, active: true, area: "tabs", locIndex: 3 }
  const first = Cursor.move(stale, p, 0, 1)
  assert.deepEqual([first.area, first.locIndex], ["content", 0])
  const main = Cursor.move(first, p, 0, -1)
  assert.equal(main.area, "main")
  assert.equal(Cursor.move(main, p, 0, -1).area, "main")
})

test("enter, F and Delete act on what the cursor is on", () => {
  const p = favoritesPage()
  assert.equal(Cursor.activate(start, p), null)
  assert.deepEqual(Cursor.activate({ ...start, active: true, area: "main", mainIndex: 9 }, p), { action: "main", id: "disconnect" })
  assert.equal(Cursor.activate({ ...start, active: true, view: "favorites", locIndex: 0 }, p).row.key, "r")
  assert.equal(Cursor.activate({ ...start, active: true, view: "specialty", locIndex: 1 }, specialtyPage()).row.key, "g:Double_VPN")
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
  assert.equal(c.locIndex, 2)
  c = Cursor.searchStep(Cursor.searchStep(c, p, -1), p, -1)
  assert.equal(c.area, "tabs")
})

test("PageUp and PageDown go to the row a page away, past a header, and end at the first and the last row", () => {
  const p = favoritesPage(), last = p.rows.length - 1, header = p.rows.findIndex(r => r.type === "header")
  const on = locIndex => ({ ...start, active: true, view: "favorites", locIndex })
  const to = (from, dy, index) => Cursor.pageStep(on(from), p, dy, index).locIndex
  assert.deepEqual([to(0, 1, 2), to(0, 1, header), to(last, -1, header)], [2, header + 1, header - 1])
  assert.deepEqual([to(2, 1, 99), to(2, -1, -4)], [last, 0])
  // Servers start with a header, and a search can find nothing.
  const servers = page({ rows: [{ type: "header" }, { type: "server" }, { type: "server" }] })
  assert.equal(Cursor.pageStep(on(2), servers, -1, -4).locIndex, 1)
  assert.equal(Cursor.pageStep(on(0), page({ rows: [] }), 1, 6).locIndex, 0)
  // From above PageDown enters the list, and PageUp stays; the first press shows a cursor that does not show.
  const main = { ...start, active: true, area: "main", mainIndex: 1, locIndex: 3 }
  assert.deepEqual(Cursor.pageStep(main, p, -1, 0), main)
  const entered = Cursor.pageStep(main, p, 1, 9)
  assert.deepEqual([entered.area, entered.locIndex], ["content", 0])
  for (const dy of [-1, 1]) assert.deepEqual([Cursor.pageStep(start, p, dy, 6).active, Cursor.pageStep(start, p, dy, 6).locIndex], [true, 0])
  // Settings, where the protocol starts on the one in use.
  const settings = Cursor.pageStep({ ...on(0), view: "settings" }, page({ list: false }), 1, 2)
  assert.deepEqual([settings.settingIndex, settings.protocolIndex], [2, 2])
  assert.equal(Cursor.pageStep(settings, page({ list: false }), 1, 9).settingIndex, settingIds.length - 1)
})

test("the cursor can leave an empty result list for the buttons", () => {
  const p = page({ areas: ["main", "content"], rows: [] })
  const first = Cursor.searchStep({ ...start, locIndex: 2 }, p, 1)
  assert.deepEqual([first.active, first.area, first.locIndex], [true, "content", 0])
  assert.equal(Cursor.move(first, p, 0, 1).area, "content")
  assert.equal(Cursor.activate(first, p), null)
  assert.equal(Cursor.move(first, p, 0, -1).area, "main")
})

test("fit: the cursor leaves areas, headers and buttons that went away", () => {
  const p = page({ areas: ["main", "content"], main: ["quick"] })
  const header = p.rows.findIndex(r => r.type === "header")
  const c = Cursor.fit({ ...start, area: "tabs", locIndex: header, mainIndex: 3 }, p)
  assert.deepEqual([c.area, c.locIndex, c.mainIndex], ["content", 0, 0])
})

test("fit: the cursor stays close to a place removed from Favorites", () => {
  const c = { ...start, active: true, view: "favorites" }
  const recents = ["t:US:Seattle", "g:P2P"]
  const tab = (fav, recent) => Rows.favoritesTab(catalog, [], unlisted, fav, recent, "")
  const before = tab(favorites, recents)
  const after = (index, fav, recent) =>
    Cursor.fit({ ...c, locIndex: index }, page({ rows: tab(fav, recent) }), false, { rows: before, taken: before[index].key }).locIndex

  assert.equal(after(2, ["c:DE", "t:DE:Berlin"], []), 2)
  assert.equal(after(3, favorites.slice(0, 2), []), 2)
  assert.equal(after(3, favorites.slice(0, 2), recents), 4)
  assert.equal(after(6, favorites, recents.slice(0, 1)), 5)
  assert.equal(after(5, favorites, []), 3)
})

test("fit: the cursor stays on its place when the list changes under it, and goes with the place", () => {
  const [p2p] = groups
  const before = { rows: Rows.autoConnectRows(catalog, [{ group: "Dedicated_IP", places: [] }, ...groups], "", "") }
  const now = page({ rows: Rows.autoConnectRows(catalog, [p2p], "", "") })
  const on = (rows, title) => rows.findIndex(r => r.title === title)
  const fitted = (over, b = before, p = now) => Cursor.fit({ ...start, active: true, ...over }, p, false, b)
  const germany = fitted({ locIndex: on(before.rows, "Germany") })
  assert.deepEqual(Cursor.activate(germany, now).row.title, "Germany")
  const gone = { locIndex: on(before.rows, "Double VPN") }
  assert.equal(Cursor.activate(fitted(gone), now), null)
  // The group goes while it is open: the cursor on one of its countries goes too.
  const open = { rows: Rows.specialtyRows(groups, [], "g:Double_VPN") }, tab = page({ rows: Rows.specialtyRows([p2p], [], "g:Double_VPN") })
  assert.equal(Cursor.activate(fitted({ view: "specialty", locIndex: on(open.rows, "P2P") }, open, tab), tab).row.title, "P2P")
  assert.equal(Cursor.activate(fitted({ view: "specialty", locIndex: on(open.rows, "Germany") }, open, tab), tab), null)
  // The cursor is on a button: it stays there, whatever the lists do.
  assert.equal(fitted({ ...gone, area: "main" }).active, true)
  // A place that the user has just taken out: the number stays.
  assert.equal(fitted(gone, { ...before, taken: "g:Double_VPN" }).active, true)
})

test("fit: the row that stays where it is on the screen has just opened or closed, or has the cursor", () => {
  const at = (rows, path) => rows.findIndex(r => r.path === path)
  const anchor = (before, rows, over = {}) => ({ ...Cursor.fit({ ...start, active: true, ...over }, page({ rows }), false, { rows: before }).anchor })
  const stays = (before, after, path) => assert.deepEqual(anchor(before, after), { from: at(before, path), to: at(after, path) }, path)
  const none = { from: -1, to: -1 }
  const places = open => Rows.locationRows(catalog, [], open)
  stays(places(""), places("c:US"), "c:US")
  stays(places("c:US"), places(""), "c:US")
  // The country over it closes in the same moment, with its cities.
  assert.ok(at(places("c:DE"), "c:US") > at(places("c:US"), "c:US"))
  stays(places("c:DE"), places("c:US"), "c:US")
  // A row under an open one: that one stays open.
  const paths = ["g:Double_VPN", "g:Double_VPN/g:Double_VPN:US"], groupRows = open => Rows.specialtyRows(groups, [], open)
  assert.ok(groupRows(paths[1]).find(r => r.path === paths[1]).expanded)
  stays(groupRows(paths[0]), groupRows(paths[1]), paths[1])
  stays(groupRows(paths[1]), groupRows(paths[0]), paths[1])
  stays(groupRows(paths[1]), groupRows(""), paths[0])

  // Nothing has opened or closed: the row with the cursor, when it moves.
  const long = places(""), short = long.slice(1), us = at(long, "c:US")
  assert.deepEqual(anchor(long, short, { locIndex: us }), { from: us, to: us - 1 })
  for (const over of [{ area: "main" }, { active: false }]) assert.deepEqual(anchor(long, short, { locIndex: us, ...over }), none, JSON.stringify(over))
  assert.deepEqual(anchor(long, long.slice(), { locIndex: us }), none, "it does not move")
  const recent = keys => Rows.favoritesTab(catalog, [], unlisted, [], keys, ""), tab = recent(["c:DE", "c:US"])
  assert.deepEqual(anchor(tab, recent(["c:US", "c:DE"]), { view: "favorites", locIndex: at(tab, "c:US") }), none, "a new recent place")
  // Another list starts at its top.
  assert.equal(Cursor.fit({ ...start, active: true, locIndex: us }, page(), false, null).anchor, null)
})

test("fit: another list starts at its first row, whatever row number the last one had", () => {
  const places = page({ rows: Rows.locationRows(catalog, [], "") })
  const tab = Cursor.fit({ ...start, active: true, locIndex: 3 }, places, false, null)
  assert.deepEqual([tab.active, tab.locIndex], [true, 0])
  // "p" had a header first, "po" has none: Enter must not take its second row.
  const found = query => page({ areas: ["main", "content"], rows: Rows.searchRows(catalog, groups, () => [], query, [], "", null, false) })
  const typed = (over, query) => Cursor.fit({ ...start, active: false, area: "main", ...over }, found(query), false, null, true)
  for (const query of ["ger", "united"]) assert.deepEqual((c => [c.active, c.area, c.locIndex])(typed({ locIndex: 1 }, query)), [true, "content", 0], query)
  const half = page({ areas: ["main", "content"], rows: [{ type: "header", label: "servers" }, { type: "server", key: "s:pl318", path: "s:pl318", meant: false }] })
  assert.deepEqual((c => [c.active, c.locIndex])(Cursor.fit({ ...start, active: true }, half, false, null, true)), [false, 1])
})

test("fit: a plain country that gets its code stays the plain one, not the same country in a server group", () => {
  const names = Catalog.localize(Catalog.catalogFromNames(["Germany"]), c => c.name)
  const rows = (places, group) => Rows.searchRows(places, group, () => [], "germany", [], "", null, true)
  const before = { rows: rows(names, []) }
  const now = page({ rows: rows(catalog, [groups.find(g => g.group === "Double_VPN")]) })
  assert.equal(now.rows.filter(r => r.target?.code === "DE" && r.type === "country").length, 2)
  const c = Cursor.fit({ ...start, active: true, view: "specialty", locIndex: 0 }, now, false, before)
  assert.deepEqual(Cursor.activate(c, now).row.key, "c:DE")
})

test("fit: results that come late get no cursor when the query does not name the first server", () => {
  const fitted = (meant, over = {}) => Cursor.fit({ ...start, active: true, area: "content", locIndex: 0, ...over },
    page({ areas: ["main", "content"], rows: [{ type: "header", label: "servers" }, { type: "server", key: "s:pl318", path: "s:pl318", meant }] }), false, { rows: [] })
  assert.deepEqual([fitted(true), fitted(false), fitted(false, { area: "main" })].map(c => [c.active, c.locIndex]), [[true, 1], [false, 1], [true, 1]])
})

test("fit: Enter presses Resume now when Pause gives way to the paused buttons", () => {
  const c = { ...start, active: true, area: "main", mainIndex: 1 }
  const paused = page({ main: ["resume", "disconnect"] })
  const fitted = Cursor.fit(c, paused, true)
  assert.deepEqual(Cursor.activate(fitted, paused), { action: "main", id: "resume" })
})

test("sign-in: the cursor follows the paste field's text, so Enter signs in while it has text and presses the card once it is empty", () => {
  const p = page({ areas: ["signin"], signin: ["login", "paste", "tokens"] })
  const c = { ...start, active: true, area: "signin", signinIndex: 0 }
  const typed = Cursor.followPaste(c, p, true)
  assert.equal(typed.signinIndex, 1)
  assert.deepEqual(Cursor.activate(typed, p), { action: "paste" })
  // Before any key or hover moved it, text still brings the cursor.
  assert.equal(Cursor.followPaste({ ...c, active: false }, p, true).active, true)
  assert.equal(Cursor.followPaste(typed, p, true).signinIndex, 1)
  assert.deepEqual(Cursor.activate(Cursor.followPaste(typed, p, false), p), { action: "login" })
  // Moved off the field by a key, emptying it leaves the cursor there.
  const onTokens = keys(typed, p, [0, 1])
  assert.deepEqual(Cursor.activate(onTokens, p), { action: "tokens" })
  assert.equal(Cursor.followPaste(onTokens, p, false).signinIndex, 2)
  // With Kill Switch on, its button is first and the field is still second.
  assert.equal(Cursor.followPaste(c, page({ areas: ["signin"], signin: ["killSwitchOff", "paste"] }), true).signinIndex, 1)
  // Not on the sign-in screen: nothing moves.
  assert.deepEqual(Cursor.followPaste({ ...start, active: true, area: "main" }, p, true), { ...start, active: true, area: "main" })
})
