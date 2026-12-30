// The fake `nordvpn` (fake.mjs): where a connect goes, how it fails and what stops it.
// Run: node --test tests/
import { test } from "node:test"
import assert from "node:assert/strict"
import { spawnSync } from "node:child_process"
import { readFileSync } from "node:fs"
import { fileURLToPath } from "node:url"
import { fresh, until, connecting } from "./fake.mjs"
import { load } from "./load.mjs"
import { block, escaped, said } from "./page.mjs"

const Catalog = load("Catalog.js")
const Rows = load("Rows.js")
const Servers = load("Servers.js")
const Target = load("Target.js")

test("fake: connect prints two lines; the same place is another server; a refusal leaves the VPN", t => {
  const shape = s => s.replace(/#\d+/g, "#N").replace(/[a-z]+\d+\.nordvpn/g, "HOST.nordvpn")
  const f = fresh(t, "off")
  const first = f.run(["connect", "de"])
  assert.deepEqual([shape(first.stdout), first.status], [shape(block("`connect`")), 0])
  assert.notEqual(f.run(["connect", "de"]).stdout, first.stdout)
  assert.equal(f.run(["connect", "Nowhere"]).status, 1)
  assert.equal(f.status(), "Connected")
  // But a pause ends with any connect, also a refused one.
  f.run(["pause", "5m"])
  f.run(["connect", "Nowhere"])
  assert.equal(f.status(), "Disconnected")
})

test("fake: a server by its name is that one again and again, with no Group line; with --group it has one", t => {
  const f = fresh(t, "off")
  const now = () => ["Server", "Country", "City", "Group"].map(key => f.run(["status"]).stdout.match(new RegExp(`^${key}: (.*)$`, "m"))?.[1])
  for (const name of ["pl277", "PL277"]) {
    f.run(["connect", name])
    assert.deepEqual(now(), ["Poland #277", "Poland", "Warsaw", undefined], name)
  }
  f.run(["connect", "--group", "Double_VPN", "se-nl18"])
  assert.deepEqual(now(), ["Sweden - Netherlands #18", "Netherlands", "Amsterdam", "Double VPN"])
  // A refused one leaves the VPN, but not the group.
  f.run(["connect", "pl99999"])
  assert.deepEqual(now(), ["Sweden - Netherlands #18", "Netherlands", "Amsterdam", undefined])
  f.run(["connect", "ch-onion2"])
  assert.deepEqual(now(), ["Switzerland Onion #2", "Switzerland", "Zurich", undefined])
  f.run(["pause", "5m"])
  assert.equal(f.run(["connect", "pl99999"]).status, 1)
  assert.equal(f.status(), "Disconnected")
})

test("fake: a group in a place lands there, or is refused where it has no server", t => {
  const f = fresh(t, "off")
  const go = (...args) => { const r = f.run(["connect", "--group", ...args]); return r.status === 0 ? /to (.*) \(/.exec(r.stdout)[1] : r.stdout.trim() }
  const none = said("The specified server is not available at the moment or does not support your connection settings.")
  assert.equal(go("Double_VPN", "nl"), "United Kingdom - Netherlands #10")
  assert.match(go("Double_VPN", "uk"), / - United Kingdom #\d+$/)
  assert.match(go("Double_VPN", "United_States", "Ashburn"), /^Canada - United States #\d+$/)
  assert.match(f.run(["status"]).stdout, /^City: Ashburn\nGroup: Double VPN$/m)
  assert.match(go("Onion_Over_VPN", "Sweden", "Stockholm"), /^Sweden Onion #\d+$/)
  assert.deepEqual([go("Double_VPN", "pl"), go("Onion_Over_VPN", "us"), go("Obfuscated", "nl"), go("Double_VPN", "Nowhere")], [none, none, none, "The specified server does not exist."])
  const g = fresh(t, "off", "PROTOCOL=nordwhisper")
  // The client takes a name with no apostrophe and prints it with one.
  g.run(["connect", "--group", "Obfuscated", "Lao_Peoples_Democratic_Republic", "Vientiane"])
  assert.match(g.run(["status"]).stdout, /^Country: Lao People's Democratic Republic\nCity: Vientiane\nGroup: Obfuscated$/m)
})

test("fake: auto-connect goes to the group in the place that was saved, and a refusal leaves it", async t => {
  const f = fresh(t, "off")
  f.run(["set", "autoconnect", "on", "--group", "Onion_Over_VPN", "se"])
  assert.equal(f.run(["set", "autoconnect", "on", "se-nl18"]).status, 1)
  f.run(["restart", "0"])
  await until(() => f.status() === "Connected", "a connect after the restart")
  assert.match(f.run(["status"]).stdout, /^Server: Sweden Onion #\d+$[\s\S]*^Group: Onion Over VPN$/m)
})

test("auto-connect takes every place that its list has under a server group, and all that a search there finds", t => {
  const read = file => readFileSync(new URL("../../" + file, import.meta.url), "utf8")
  const filter = fileURLToPath(new URL("../../app/logic/servers.jq", import.meta.url))
  const catalog = Catalog.parseCatalog(read("tools/sandbox/countries.json"))
  const servers = Servers.parse(spawnSync("jq", ["-c", "-f", filter], { input: read("tools/sandbox/servers.json"), encoding: "utf8" }).stdout)
  const groups = Servers.withPlaces(["Double_VPN", "Onion_Over_VPN", "Standard_VPN_Servers"], servers, catalog, "nordlynx")
  const f = fresh(t, "off")
  const taken = {}
  const walk = (open, query) => Rows.autoConnectRows(catalog, groups, open, query, null).forEach(row => {
    // The countries of Locations are in it with no query: they are 150.
    if (!row.target || taken[row.key] || !(row.group || query)) return
    const args = Target.autoConnectArgs(row.target)
    assert.equal(f.run(args).status, 0, args.join(" "))
    taken[row.key] = true
    if (row.expandable) walk(row.path, query)
  })
  // A server that a search finds elsewhere is refused here, by its number and by its name.
  for (const query of ["", "sweden", "double netherlands", "#18", "#318", "pl318", "Poland 318", "se-nl18", "sweden netherlands"]) walk("", query)
  walk("g:Double_VPN/g:Double_VPN:NL", "")
  for (const key of ["g:Double_VPN", "g:Double_VPN:US:New York", "g:Onion_Over_VPN:SE", "c:SE"]) assert.ok(taken[key], key)
})

test("fake: a connect that fails late says so after its first line, and the old VPN is gone", t => {
  for (const vars of [["CONNECT_SECONDS=9", "CONNECT_TIMEOUT=0.1"], ["CONNECT_FAIL_LATE=We couldn't connect you to the VPN."], ["CONNECT_LIMIT=0"]]) {
    const f = fresh(t, "connected", ...vars)
    const r = f.run(["connect", "se"])
    const reason = vars[0] === "CONNECT_LIMIT=0" ? block("Too many connects").trimEnd() : "We couldn't connect you to the VPN."
    assert.match(r.stdout, new RegExp("^Connecting to Sweden #400 \\(se400\\.nordvpn\\.com\\)\n" + escaped(reason)))
    assert.deepEqual([r.status, f.status()], [1, "Disconnected"])
  }
  const f = fresh(t, "off", "CONNECT_LIMIT=1")
  assert.deepEqual([f.run(["connect", "se"]).status, f.run(["connect", "de"]).status], [0, 1])
  f.set("CONNECTS=0")
  assert.equal(f.run(["connect", "de"]).status, 0, "forgiven")
  const g = fresh(t, "connected", "CONNECT_FAIL=It failed.")
  const r = g.run(["connect", "se"])
  assert.deepEqual([r.stdout, r.status, g.status()], ["It failed.\n", 1, "Connected"], "refused before it starts")
})

test("fake: SIGINT cancels a connect, exit 0, and the old VPN does not come back", async t => {
  const f = fresh(t, "connected", "CONNECT_SECONDS=9")
  const c = await connecting(f, "de")
  c.child.kill("SIGINT")
  const r = await c.ended
  const shape = s => s.replace(/#\d+/g, "#N").replace(/de\d+/g, "deN")
  assert.deepEqual([shape(r.stdout), r.status, f.status()], [shape(block("Cancel a connect")), 0, "Disconnected"])
})

test("fake: LOOKUP_SECONDS: a SIGINT and a disconnect before the server is chosen do nothing", async t => {
  const f = fresh(t, "off", "CONNECT_SECONDS=0.1", "LOOKUP_SECONDS=1.5")
  let c = f.start("connect", "de")
  await until(() => f.status() === "Connecting", "Connecting")
  assert.equal(c.stdout, "")
  c.child.kill("SIGINT")
  assert.equal(f.run(["disconnect"]).stdout, "You are not connected to NordVPN.\n")
  let r = await c.ended
  assert.match(r.stdout, /^Connecting to .*\nYou are connected to /)
  assert.deepEqual([r.status, f.status()], [0, "Connected"])
  // A second SIGINT, later, works.
  f.set("CONNECT_SECONDS=9", "LOOKUP_SECONDS=0.2")
  c = f.start("connect", "de")
  await until(() => f.status() === "Connecting", "Connecting")
  c.child.kill("SIGINT")
  await until(() => c.stdout !== "", "the server")
  c.child.kill("SIGINT")
  assert.match((await c.ended).stdout, /canceled\.\n$/)
})

test("fake: a stopped connect goes on in the daemon", async t => {
  const f = fresh(t, "off", "CONNECT_SECONDS=0.8")
  for (const signal of ["SIGTERM", "SIGKILL"]) {
    f.run(["disconnect"])
    const c = await connecting(f, "de")
    c.child.kill(signal)
    assert.equal((await c.ended).signal, signal)
    assert.equal(f.status(), "Connecting")
    assert.equal(f.run(["connect", "se"]).stdout, "Connecting to NordVPN is already in progress.\n")
    await until(() => f.status() === "Connected", "Connected")
  }
})
