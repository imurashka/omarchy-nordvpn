// The fake `nordvpn` (fake.mjs): settings, status and account, what the tables do not say.
// Run: node --test tests/
import { test } from "node:test"
import assert from "node:assert/strict"
import { words, fresh, sleep, until } from "./fake.mjs"
import { load } from "./load.mjs"
import { block, networkValues, said } from "./page.mjs"

const Cli = load("Cli.js")

test("fake: set, what the tables do not say", t => {
  const reconnect = said("You're connected to the VPN. Please reconnect to apply the setting.") + "\n"
  let f = fresh(t, "connected")
  assert.equal(f.run(["set", "post-quantum", "off"]).stdout.split("\n").slice(1).join("\n"), reconnect)
  assert.equal(f.run(["set", "protocol", "openvpn_tcp"]).stdout.split("\n").slice(1).join("\n"), reconnect)
  assert.match(f.run(["status"]).stdout, /^Protocol: NordLynx\nPost-quantum VPN: Enabled$/m, "the tunnel keeps the old values")
  f.run(["connect", "de"])
  assert.match(f.run(["status"]).stdout, /^Protocol: OpenVPN \(TCP\)\nPost-quantum VPN: Disabled$/m, "the next connect takes the new ones")

  f = fresh(t, "off", "FIREWALL=disabled")
  assert.deepEqual([f.run(["set", "killswitch", "on"]).stdout, f.setting("Kill Switch")], [said("Firewall must be enabled to use 'Kill Switch'.") + "\n", "disabled"])
  f = fresh(t, "blocked")
  assert.deepEqual([f.run(["set", "firewall", "off"]).stdout, f.setting("Firewall")], [said("Firewall is currently used by Kill Switch. Disable it first.") + "\n", "enabled"])
  f.set("FIREWALL=disabled")
  assert.equal(f.run(["set", "firewall", "off"]).stdout, said("Firewall is already set to 'disabled'.") + "\n")

  f = fresh(t, "off")
  let r = f.run(["set", "autoconnect", "on", "Nowhere"])
  assert.deepEqual([r.stdout, r.status, f.setting("Auto-connect")], ["The specified server does not exist.\n", 1, "disabled"])
  r = f.run(["set", "killswitch", "maybe"])
  assert.deepEqual([r.stdout, r.status], [said("The command you entered is not valid. Run 'nordvpn set <name> --help' to view available options.").replace("<name>", "killswitch") + "\n", 1])

  f = fresh(t, "signed-out")
  assert.equal(f.run(["set", "tray", "on"]).status, 0, "signed out")
  for (const value of ["on", "off"]) {
    r = f.run(["set", "autoconnect", value])
    assert.deepEqual([r.stdout, r.status], ["You're not logged in.\n", 1])
  }
  f.set("SET_FAIL=It failed.")
  r = f.run(["set", "analytics", "on"])
  assert.deepEqual([r.stdout, r.status], ["It failed.\n", 1])
})

test("fake: the network settings and the allowlist, as the parser reads them", t => {
  let f = fresh(t, "off")
  for (const [calls, values] of networkValues) {
    for (const call of ["set defaults", ...calls]) f.run(words(call))
    const s = Cli.parseSettings(f.run(["settings"]).stdout)
    for (const [field, value] of Object.entries(values)) assert.deepEqual(s[field], value, calls.join("; "))
  }
  f = fresh(t, "off", "LAN=disabled")
  const count = said("The command you entered has an incorrect number of arguments. Run 'nordvpn set <name> --help' to view available options.") + "\n"
  for (const name of ["dns", "firewall", "fwmark", "routing", "arp-ignore", "ech"]) {
    const r = f.run(["set", name])
    assert.deepEqual([r.stdout, r.status], [count.replace("<name>", name), 1])
  }
  for (const args of ["add port", "add port 22 TCP", "add ports 22", "add subnet", "remove subnet 192.0.2.0/24 192.0.2.0/24"]) {
    const r = f.run(["allowlist", ...words(args)])
    assert.deepEqual([r.stdout, r.status], [count.replace("set <name>", "allowlist " + words(args).slice(0, 2).join(" ")), 1])
  }
  // The daemon's restart changes none of them.
  f.run(["set", "routing", "off"])
  f.run(["restart", "0"])
  assert.equal(f.setting("Routing"), "disabled")
})

test("fake: ports in settings, from the commands and from PORTS", t => {
  const ports = f => f.run(["settings"]).stdout.split("ARP Ignore: enabled\n")[1]
  const f = fresh(t, "off")
  for (const args of ["port 22", "port 80 protocol UDP", "ports 3000 3010", "ports 3011 3020 protocol TCP"]) f.run(["allowlist", "add", ...words(args)])
  assert.equal(ports(f), block("`settings`", 2))
  assert.equal(ports(fresh(t, "off", "PORTS=22 80/UDP 3000-3010 3011-3020/TCP")), block("`settings`", 2))
  assert.equal(ports(fresh(t, "off", "PORTS=80/TCP", "SUBNETS=192.0.2.0/24")), "Allowlisted ports:\n       80 (TCP)\nAllowlisted subnets:\n\t192.0.2.0/24\n")
})

test("fake: ECH of the tunnel stays until the next connect, and shows with NordWhisper only", t => {
  const f = fresh(t, "connected", "PROTOCOL=nordwhisper")
  const ech = () => [f.setting("ECH"), (/^ECH: (.*)$/m.exec(f.run(["status"]).stdout) || [])[1]]
  assert.deepEqual(ech(), ["enabled", "Enabled"])
  f.run(["set", "ech", "off"])
  assert.deepEqual(ech(), ["disabled", "Enabled"])
  f.run(["connect", "de"])
  assert.deepEqual(ech(), ["disabled", "Disabled"])
  assert.equal(fresh(t, "off", "PROTOCOL=nordwhisper", "ECH_BLOCKED=1").setting("ECH"), "disabled")
})

test("fake: a range that covers subnets of the allowlist asks, and only n is a no", t => {
  const question = block("`allowlist`").trimEnd()
  const wide = "Subnet 192.0.0.0/16 has been successfully added to the allowlist.\n"
  for (const [input, printed, left] of [
    ["n\n", question, "198.51.100.0/24 192.0.2.0/24 192.0.3.0/24"], ["No\n", question, "198.51.100.0/24 192.0.2.0/24 192.0.3.0/24"],
    ["", question + wide, "198.51.100.0/24 192.0.0.0/16"], ["y\n", question + wide, "198.51.100.0/24 192.0.0.0/16"], ["x\n", question + wide, "198.51.100.0/24 192.0.0.0/16"]
  ]) {
    const f = fresh(t, "off", "SUBNETS=198.51.100.0/24 192.0.2.0/24 192.0.3.0/24")
    const r = f.run(["allowlist", "add", "subnet", "192.0.0.0/16"], input)
    assert.deepEqual([r.stdout, r.status], [printed, 0], input)
    assert.deepEqual(Cli.parseSettings(f.run(["settings"]).stdout).allowedSubnets, left.split(" "), input)
  }
  // With LAN discovery on a private one is refused, not asked about; its removal says nothing.
  const f = fresh(t, "off", "SUBNETS=10.0.0.0/24")
  assert.match(f.run(["allowlist", "add", "subnet", "10.0.0.0/16"]).stdout, /^Allowlisting a private subnet is not available/)
  const r = f.run(["allowlist", "remove", "subnet", "10.0.0.0/24"])
  assert.deepEqual([r.stdout, r.status], ["", 0])
  f.set("SET_FAIL=It failed.")
  assert.deepEqual([f.run(["allowlist", "remove", "all"]).stdout, f.run(["allowlist", "add", "port", "1"]).status], ["It failed.\n", 1])
})

test("fake: DNS servers and subnets in settings, and what a switch leaves of them", t => {
  const own = block("`settings`", 1)
  const lines = f => f.run(["settings"]).stdout.split("\n").filter(l => /^(DNS|Allowlisted|\t)/.test(l)).join("\n") + "\n"
  const f = fresh(t, "off", "LAN=disabled", "DNS=1.1.1.1, 8.8.8.8", "SUBNETS=8.8.8.0/24 192.168.1.0/24")
  assert.equal(lines(f), own)
  f.run(["set", "protection", "off"])
  f.run(["set", "lan-discovery", "off"])
  assert.equal(lines(f), own, "off deletes nothing")
  f.run(["set", "protection", "on"])
  f.run(["set", "lan-discovery", "on"])
  assert.equal(lines(f), "DNS: disabled\nAllowlisted subnets:\n\t8.8.8.0/24\n")
  f.set("DNS=9.9.9.9", "PORTS=22")
  f.run(["set", "defaults"])
  assert.equal(lines(f), "DNS: disabled\n")
})

test("fake: set defaults gives the settings of a fresh install, but keeps Kill Switch, the consent and the sign-in", t => {
  const f = fresh(t, "connected", "KILLSWITCH=enabled", "CONSENT=enabled", "PROTOCOL=openvpn_tcp", "AUTOCONNECT=enabled", "LAN=enabled", "PROTECTION=enabled", "PQ=disabled", "NOTIFY=disabled", "TRAY=disabled",
    "FWMARK=0x1", "ROUTING=disabled", "ARP_IGNORE=disabled", "ECH=disabled", "DNS=1.1.1.1", "PORTS=22", "SUBNETS=192.0.2.0/24")
  assert.equal(f.run(["set", "defaults"]).stdout, said("Settings were successfully restored to defaults.") + "\n")
  assert.equal(f.run(["settings"]).stdout, block("`settings`").replace("User Consent: undefined", "User Consent: enabled").replace("Kill Switch: disabled", "Kill Switch: enabled"))
  assert.equal(f.status(), "Disconnected")
  assert.match(f.run(["account"]).stdout, /^Account information$/m)
})

test("fake: status, connected and paused", async t => {
  const names = text => text.trimEnd().split("\n").map(l => l.split(":")[0])
  const f = fresh(t, "connected")
  assert.deepEqual(names(f.run(["status"]).stdout), names(block("`status`", 1)))
  assert.deepEqual(names(fresh(t, "paused").run(["status"]).stdout), names(block("`status`", 0)))
  assert.equal(fresh(t, "connecting").run(["status"]).stdout, "Status: Connecting\n")
  // The last moment of a pause has no time; then the same place, another
  // server. The clock stands still for each step: with the real one the second
  // could turn before the fake looked, and it said Connecting.
  f.clock(1000)
  f.run(["pause", "5m"])
  f.clock(1299)
  assert.equal(f.run(["status"]).stdout, "Status: Paused\nPause time left: 00:01\n")
  f.clock(1300)
  assert.equal(f.run(["status"]).stdout, "Status: Paused\n")
  f.clock(1301)
  await until(() => f.status() === "Connected", "back after the pause")
  assert.match(f.run(["status"]).stdout, /^Server: Poland #283\n[\s\S]*^City: Warsaw$/m)
  // One that was asked for by its name is the same server after it.
  f.run(["connect", "pl277"])
  f.run(["pause", "5m"])
  f.clock(1700)
  f.run(["status"])
  await until(() => f.status() === "Connected", "back after the second pause")
  assert.match(f.run(["status"]).stdout, /^Server: Poland #277\n/m)
})

test("fake: a pause that ends without the VPN: the daemon tries once, then status says Disconnected", async t => {
  const f = fresh(t, "paused", "CONNECT_SECONDS=9", "CONNECT_TIMEOUT=0.5", "PAUSE_END=1")
  assert.equal(f.run(["status"]).stdout, "Status: Connecting\n")
  assert.equal(f.run(["connect", "de"]).stdout, "Connecting to NordVPN is already in progress.\n")
  await until(() => f.status() !== "Connecting", "the end of the try")
  await sleep(300)
  assert.equal(f.run(["status"]).stdout, "Status: Disconnected\n")
  for (const why of ["CONNECT_FAIL=The specified server does not exist.", "CONNECT_LIMIT=0"]) {
    const g = fresh(t, "paused", why, "PAUSE_END=1")
    await until(() => g.status() === "Disconnected", why)
  }
})

test("fake: account", t => {
  const page = block("`account`").replace("Apr 15, 2026", "Jan 3, 2020")
  assert.equal(fresh(t, "off").run(["account"]).stdout, page)
  const r = fresh(t, "consent").run(["account"])
  assert.deepEqual([r.stdout, r.status], ["You're not logged in.\n", 1])
})
