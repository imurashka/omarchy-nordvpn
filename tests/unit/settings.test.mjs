// Tests for Settings.js. Run: node --test tests/
import { test } from "node:test"
import assert from "node:assert/strict"
import { load } from "./load.mjs"

const Settings = load("Settings.js")
const Cli = load("Cli.js")
const pages = Object.keys(Settings.PAGES)
const all = pages.flatMap(page => Array.from(Settings.rows(page)))

test("every setting the panel can switch has one row, on one page", () => {
  assert.equal(new Set(all).size, all.length)
  for (const id of Object.keys(Cli.OPTIONS)) assert.ok(all.includes(id), id)
})

test("every page has a row that opens it, and going back ends on the tab", () => {
  for (const page of pages.filter(p => p !== "")) {
    assert.equal(Settings.kind(page), "opens", page)
    assert.ok(all.includes(page), page)
    assert.ok(Settings.rows(page).length > 0, page)
    let at = page
    for (let n = 0; at !== "" && n < pages.length; n++) at = Settings.pageOf(at)
    assert.equal(at, "", page)
  }
})

test("a page inside a page goes back one level", () => {
  const own = load("Settings.js")
  own.PAGES.security.push("inner")
  own.PAGES.inner = ["protocol"]
  assert.deepEqual([own.kind("inner"), own.pageOf("inner"), own.pageOf("security")], ["opens", "security", ""])
})

test("what a row does", () => {
  const kinds = { killswitch: "switch", "post-quantum": "switch", security: "opens", "autoconnect-place": "opens", protocol: "protocol", fwmark: "field", defaults: "button", account: "button", plan: "button" }
  for (const id in kinds) assert.equal(Settings.kind(id), kinds[id], id)
})

test("a page that does not exist has no rows", () => {
  assert.equal(Settings.rows("toString").length, 0)
  assert.equal(Settings.pageOf("toString"), "")
})
