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
  const kinds = { killswitch: "switch", "post-quantum": "switch", security: "opens", "autoconnect-place": "opens", protocol: "protocol", fwmark: "field", dns: "opens", "dns-use": "switch", "dns-add": "field", "dns:1.1.1.1": "entry", allowlist: "opens", "allowlist-use": "switch", "allowlist-port": "field", "allowlist-subnet": "field", "port:53/UDP": "entry", defaults: "button", account: "button", plan: "button", "account-details": "opens", "account-created": "info", "dedicated-ip": "info", "dedicated-server": "info", mfa: "info", terms: "button", renewal: "button", privacy: "button" }
  for (const id in kinds) assert.equal(Settings.kind(id), kinds[id], id)
})

test("the entries of a list: the servers in their order, each once, on their own page only", () => {
  const settings = { dns: ["9.9.9.9", "1.1.1.1", "9.9.9.9"] }
  assert.deepEqual(Array.from(Settings.entries("dns", settings)), ["dns:9.9.9.9", "dns:1.1.1.1"])
  assert.equal(Settings.entries("security", settings).length, 0)
  assert.deepEqual({ ...Settings.entry("dns:9.9.9.9") }, { list: "dns", value: "9.9.9.9" })
  assert.equal(Settings.entry("dns"), null)
  const allowlist = { allowedPorts: [{ from: 53, to: 53, protocols: ["UDP", "TCP"] }, { from: 3000, to: 3010, protocols: ["TCP"] }], allowedSubnets: ["192.0.2.0/24"] }
  assert.deepEqual(Array.from(Settings.entries("allowlist", allowlist)), ["port:53/UDP|TCP", "port:3000-3010/TCP", "subnet:192.0.2.0/24"])
})

test("the page of the account has a row for each line that nordvpn account adds to the tab", () => {
  const details = Object.keys(Cli.parseAccount("Account information\n", 0).details)
  assert.deepEqual(Array.from(Settings.rows("account-details")).filter(id => Settings.kind(id) === "info"), details)
})

test("a page that does not exist has no rows", () => {
  assert.equal(Settings.rows("toString").length, 0)
  assert.equal(Settings.pageOf("toString"), "")
})
