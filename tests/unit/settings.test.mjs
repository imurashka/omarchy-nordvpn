// Tests for Settings.js. Run: node --test tests/
import { test } from "node:test"
import assert from "node:assert/strict"
import { load } from "./load.mjs"
import { tr, vpn } from "./fixtures.mjs"

const Settings = load("Settings.js")
const Cli = load("Cli.js")
const pages = Object.keys(Settings.PAGES)
const all = pages.flatMap(page => Array.from(Settings.rows(page)))

test("each row has one line in the table and stands on one page, and every setting the panel can switch is a switch", () => {
  assert.deepEqual([...all].sort(), Object.keys(Settings.ROWS).sort())
  assert.deepEqual(all.filter(id => Settings.kind(id) === "switch" && Settings.listOf(id) === "").sort(), Object.keys(Cli.OPTIONS).sort())
})

test("every page has a row that opens it, and going back ends on the tab", () => {
  for (const page of pages.filter(p => p !== "")) {
    assert.equal(Settings.kind(page), "opens", page)
    assert.ok(all.includes(page), page)
    // Its rows are places.
    if (page !== "autoconnect-place") assert.ok(Settings.rows(page).length > 0, page)
    let at = page
    for (let n = 0; at !== "" && n < pages.length; n++) at = Settings.pageOf(at)
    assert.equal(at, "", page)
  }
  // A page inside a page goes back one level.
  assert.deepEqual([Settings.pageOf("allowlist"), Settings.pageOf("security")], ["security", ""])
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

// A Service whose rows all take a press, but for these properties and settings.
function service({ settings = {}, saving = [], ...props } = {}) {
  return vpn("", { saving: name => saving.includes(name), ...props, vpnSettings: { ...Cli.parseSettings("Protocol: NordLynx"), ech: false, autoConnect: true, ...settings } })
}
const port = { from: 53, to: 53, protocols: ["UDP"] }

test("which rows take no press: one that is being saved, one that hangs on another setting, and all of NordVPN's while the settings cannot be read", () => {
  const lists = { dns: ["1.1.1.1"], allowedPorts: [port], allowedSubnets: ["192.0.2.0/24"] }
  const entries = ["dns:1.1.1.1", "port:53/UDP", "subnet:192.0.2.0/24"]
  const allowlist = ["allowlist-use", "allowlist-port", "allowlist-subnet", "port:53/UDP", "subnet:192.0.2.0/24"]
  const none = { settings: { dns: [], allowedPorts: [], allowedSubnets: [] } }
  const off = ({ settings, ui = {}, ...state }) => [...all, ...entries].filter(id => Settings.off(id, service({ ...state, settings: { ...lists, ...settings } }), { page: "", wanted: false, places: [], ...ui }))
  const table = [
    [{}, []],
    [{ connecting: true }, ["protocol"]],
    [{ settings: { protocol: "openvpn_udp" } }, ["post-quantum"]],
    [{ settings: { ech: null } }, ["ech"]],
    [{ settings: { firewall: false } }, ["killswitch", "fwmark"]],
    [{ settings: { autoConnect: false } }, ["autoconnect-place"]],
    [{ settings: { dns: ["1.1.1.1", "8.8.8.8", "9.9.9.9", "9.9.9.9"] } }, ["dns-add"]],
    [{ settings: { dns: ["1.1.1.1", "8.8.8.8", "8.8.8.8"] } }, []],
    // With no entry a list is on only by its switch, on its own page, and custom DNS not over Real-time protection.
    [none, ["dns-add", ...allowlist.slice(1)]],
    [{ ...none, ui: { page: "dns", wanted: true } }, allowlist.slice(1)],
    [{ settings: { ...none.settings, protection: true }, ui: { page: "dns", wanted: true } }, ["dns-add", ...allowlist.slice(1)]],
    [{ ...none, ui: { page: "allowlist", wanted: true } }, ["dns-add"]],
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

const row = (id, state, ui = {}) => Settings.row(id, service(state), { page: "", wanted: false, places: [], ...ui }, tr)
const help = id => `setting.${id}.help`

test("the title and the line of each row", () => {
  const says = Object.fromEntries(all.map(id => { const { title, lines } = row(id); return [id, [title, ...lines]] }))
  const plain = id => ["setting." + id, help(id)]
  assert.deepEqual(says, {
    killswitch: plain("killswitch"), autoconnect: plain("autoconnect"), "autoconnect-place": ["setting.autoconnect-place", "setting.autoconnect-place.unsaid"],
    protocol: ["setting.protocol", ""], security: plain("security"), protection: plain("protection"), general: plain("general"),
    account: ["account.title", "account.unknown"], plan: ["plan.title", "plan.unknown"], "account-details": plain("account-details"),
    "post-quantum": plain("post-quantum"), allowlist: ["setting.allowlist", "setting.allowlist-use.help"], dns: ["setting.dns", "setting.dns-use.help"],
    "lan-discovery": plain("lan-discovery"), firewall: plain("firewall"), routing: plain("routing"), fwmark: plain("fwmark"),
    "arp-ignore": ["setting.arp-ignore", "setting.arp-ignore.off"], ech: plain("ech"),
    "allowlist-use": plain("allowlist-use"), "allowlist-port": ["setting.allowlist-port", "1 - 65535"], "allowlist-subnet": ["setting.allowlist-subnet", "IPv4"],
    "dns-use": plain("dns-use"), "dns-add": plain("dns-add"),
    notify: ["setting.notify", "setting.notify.needsTray"], tray: plain("tray"), analytics: plain("analytics"), defaults: ["defaults.title", "defaults.help"],
    "account-created": ["setting.account-created", "—"], "dedicated-ip": ["Dedicated IP", "—"], "dedicated-server": ["Dedicated Server", "—"], mfa: ["setting.mfa", "—"],
    terms: ["terms.title", "my.nordaccount.com"], renewal: ["renewal.title", "my.nordaccount.com"], privacy: ["consent.policy", "my.nordaccount.com"]
  })
  assert.deepEqual(all.filter(id => row(id).note !== ""), ["allowlist-port", "dns-add"])
  assert.deepEqual(all.filter(id => row(id).button !== ""), ["account", "plan", "defaults"])
})

test("the line of a row follows the settings and the account", () => {
  const table = [
    ["killswitch", { settings: { firewall: false } }, "setting.killswitch.turnOnFirewall"],
    ["fwmark", { settings: { firewall: false } }, "setting.killswitch.needsFirewall"],
    ["routing", { settings: { firewall: false } }, "setting.routing.helpNoFirewall"],
    ["arp-ignore", { settings: { arpIgnore: true } }, help("arp-ignore")],
    ["ech", { settings: { ech: null } }, "setting.ech.needsWhisper"],
    ["notify", { settings: { tray: true } }, help("notify")],
    ["dns", { settings: { dns: ["9.9.9.9", "1.1.1.1", "9.9.9.9"] } }, "9.9.9.9, 1.1.1.1"],
    ["autoconnect-place", { settings: { autoConnect: false } }, ""],
    ["account", { email: "a@example.com" }, "a@example.com"],
    ["plan", { subscription: "Inactive" }, "Inactive"],
    ["plan", { subscription: "Active %1 until %2" }, "Active %1 until %2"],
    ["mfa", { accountDetails: { mfa: "enabled" } }, "enabled"]
  ]
  for (const [id, state, want] of table) assert.deepEqual(row(id, state).lines, [want], id)
  // While the settings cannot be read, no line hangs on an old value.
  const old = { settingsOld: true, settings: { firewall: false, arpIgnore: false, ech: null, tray: false, dns: ["1.1.1.1"], allowedPorts: [port] } }
  for (const id of ["killswitch", "fwmark", "routing", "arp-ignore", "ech", "notify"]) assert.deepEqual(row(id, old).lines, [help(id)], id)
  assert.deepEqual(["dns", "allowlist", "autoconnect-place"].map(id => row(id, old).lines[0]), ["setting.dns-use.help", "setting.allowlist-use.help", ""])
})

test("a long line has shorter forms", () => {
  assert.deepEqual(row("autoconnect-place", {}, { places: ["Berlin, Germany", "Berlin"] }).lines, ["setting.autoconnect-place.set|Berlin, Germany", "setting.autoconnect-place.set|Berlin"])
  const allowedPorts = Array.from({ length: 11 }, (_, n) => ({ from: n + 1, to: n + 1, protocols: ["TCP"] }))
  assert.deepEqual(row("allowlist", { settings: { allowedPorts } }).lines, ["1, 2, 3, 4, 5, 6, 7, 8, 9, 10 …\u00a0(11)", "1, 2, 3, 4 …\u00a0(11)", "1, 2 …\u00a0(11)"])
})

test("the entries of a list: what each is, and a DNS server that NordVPN's firewall blocks", () => {
  const said = (id, settings) => { const { title, lines, wrong } = row(id, { settings }); return [title, lines, wrong] }
  assert.deepEqual(said("port:53/UDP|TCP"), ["53", ["TCP+UDP"], false])
  assert.deepEqual(said("subnet:192.0.2.0/24"), ["192.0.2.0/24", [""], false])
  assert.deepEqual(said("dns:1.1.1.1"), ["1.1.1.1", [""], false])
  assert.deepEqual(said("dns:192.168.1.1"), ["192.168.1.1", ["setting.dns.blocked"], true])
  for (const id of ["port:53/UDP", "subnet:192.0.2.0/24", "dns:1.1.1.1"]) assert.equal(Settings.kind(id), "entry", id)
})

test("a switch: what NordVPN has, the user's own list, and no value while it cannot be read", () => {
  const on = (state, ui) => all.filter(id => row(id, state, ui).checked)
  assert.deepEqual(on({ settings: { killSwitch: true, firewall: false, routing: false, autoConnect: false } }), ["killswitch"])
  assert.deepEqual(on({ settings: { firewall: false, routing: false, autoConnect: false, dns: ["1.1.1.1"], allowedPorts: [port] } }), ["allowlist-use", "dns-use"])
  assert.ok(row("dns-use", {}, { page: "dns", wanted: true }).checked)
  assert.deepEqual(all.filter(id => row(id, { settingsOld: true }).unknown), all.filter(id => Settings.kind(id) === "switch"))
  assert.deepEqual(all.filter(id => row(id, { settings: { ech: null } }).unknown), ["ech"])
})

test("the key hints on a row: what Enter does there, and the arrows only where there are protocols", () => {
  const said = { killswitch: { "←→": "" }, protocol: {}, "dns:1.1.1.1": { "←→": "" }, "allowlist-port": { Enter: "keys.open|Enter" }, security: { Enter: "keys.open|Enter", "←→": "" }, mfa: { Enter: "", "←→": "" } }
  for (const id in said) assert.deepEqual(Settings.hints(id, tr), said[id], id)
})

test("the list of the user's own that a row changes", () => {
  const lists = { "dns-use": "dns", "dns-add": "dns", "dns:1.1.1.1": "dns", "allowlist-port": "allowlist", "port:53/UDP": "allowlist", "subnet:192.0.2.0/24": "allowlist", dns: "", allowlist: "", killswitch: "" }
  for (const id in lists) assert.equal(Settings.listOf(id), lists[id], id)
})
