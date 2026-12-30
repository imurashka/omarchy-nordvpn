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

test("which rows take no press: one that is being saved, one that hangs on another setting, and all of NordVPN's while the settings cannot be read", () => {
  const entries = ["dns:1.1.1.1", "port:53/UDP", "subnet:192.0.2.0/24"]
  const allowlist = ["allowlist-use", "allowlist-port", "allowlist-subnet", "port:53/UDP", "subnet:192.0.2.0/24"]
  // The rows that are off in a state, compared with one where every row takes a press.
  function off({ settings = {}, saving = [], on = {}, ...vpn }) {
    const service = { settingsOld: false, connecting: false, saving: name => saving.includes(name), ...vpn,
      vpnSettings: { protocol: "nordlynx", ech: false, firewall: true, autoConnect: true, dns: ["1.1.1.1"], ...settings } }
    return [...all, ...entries].filter(id => Settings.off(id, service, { dns: true, allowlist: true, ...on }))
  }
  const table = [
    [{}, []],
    [{ connecting: true }, ["protocol"]],
    [{ settings: { protocol: "openvpn_udp" } }, ["post-quantum"]],
    [{ settings: { ech: null } }, ["ech"]],
    [{ settings: { firewall: false } }, ["killswitch", "fwmark"]],
    [{ settings: { autoConnect: false } }, ["autoconnect-place"]],
    [{ on: { dns: false } }, ["dns-add"]],
    [{ settings: { dns: ["1.1.1.1", "8.8.8.8", "9.9.9.9", "9.9.9.9"] } }, ["dns-add"]],
    [{ settings: { dns: ["1.1.1.1", "8.8.8.8", "8.8.8.8"] } }, []],
    [{ on: { allowlist: false } }, allowlist.slice(1)],
    [{ saving: ["killswitch"] }, ["killswitch"]],
    [{ saving: ["logout"] }, ["account"]],
    [{ saving: ["autoconnect"] }, ["autoconnect", "autoconnect-place"]],
    [{ saving: ["protection"] }, ["protection", "dns-use", "dns-add", "dns:1.1.1.1"]],
    [{ saving: ["dns"] }, ["dns", "protection", "dns-use", "dns-add", "defaults", "dns:1.1.1.1"]],
    [{ saving: ["lan-discovery"] }, ["lan-discovery", ...allowlist]],
    [{ saving: ["allowlist"] }, ["allowlist", "lan-discovery", "defaults", ...allowlist]],
    // The pages still open; the account is no setting.
    [{ settingsOld: true }, [...all, ...entries].filter(id => !["security", "general", "account", "plan", "allowlist", "dns"].includes(id) && !id.startsWith("account-") && !Settings.rows("account-details").includes(id))]
  ]
  for (const [state, want] of table) assert.deepEqual(off(state).sort(), [...want].sort(), JSON.stringify(state))
})

test("the list of the user's own that a row changes", () => {
  const lists = { "dns-use": "dns", "dns-add": "dns", "dns:1.1.1.1": "dns", "allowlist-port": "allowlist", "port:53/UDP": "allowlist", "subnet:192.0.2.0/24": "allowlist", dns: "", allowlist: "", killswitch: "" }
  for (const id in lists) assert.equal(Settings.listOf(id), lists[id], id)
})
