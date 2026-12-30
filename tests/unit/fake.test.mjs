// The fake `nordvpn` (tools/fake-nordvpn.sh) against docs/nordvpn-cli.md. The
// texts and exit codes are read from the tables and code blocks of the page, so
// a change there fails here until the fake follows, and a new row of a table
// fails until it has a line below. Run: node --test tests/
import { test } from "node:test"
import assert from "node:assert/strict"
import { spawn, spawnSync } from "node:child_process"
import { existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { fileURLToPath } from "node:url"
import { load } from "./load.mjs"
import { block, escaped, networkCalls, networkValues, outputPattern, quoted, rows as pageRows, said, section, table } from "./page.mjs"

const Catalog = load("Catalog.js")
const Cli = load("Cli.js")
const Rows = load("Rows.js")
const Servers = load("Servers.js")
const fake = fileURLToPath(new URL("../../tools/fake-nordvpn.sh", import.meta.url))
const TOKEN = "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855"
const LINK = "nordvpn://login?action=login&exchange_token=abc&status=done"

// The run printed the texts of `cell`, a cell of the page, and exited with `rc`.
function prints(r, cell, rc, what) {
  assert.match(r.stdout, outputPattern(cell), what)
  assert.equal(r.status, rc, what + ": rc")
}

const CONSENT_TEXT = block("The consent question")
const PROMPT = quoted(/Then the prompt.*/.exec(section("The consent question"))[0])[0]
const INVALID = PROMPT + "Invalid response. Please answer with yes/no.\n"
const WELCOME = block("`login --token <token>`")
const TOKEN_LOGOUT = block("`logout`")
const answered = value => `Analytics has been successfully set to '${value}'.\n`

// --- the fake --------------------------------------------------------------

// A fake in its own folder, started with `init <preset> [vars]`. `run` gives
// stdin `input`, or closes it at once (EOF) when there is none; `start` lets it
// run beside others and resolves `ended` with what it printed. `clock` stops the
// fake's clock at a second: it takes the seconds from `date`.
function fresh(t, preset, ...vars) {
  const dir = mkdtempSync(join(tmpdir(), "fake-nordvpn-"))
  const env = { PATH: process.env.PATH, FAKE_NORDVPN_DIR: dir }
  const run = (args, input = "") => {
    const r = spawnSync("bash", [fake, ...args], { env, input, encoding: "utf8", timeout: 5000 })
    assert.ifError(r.error)
    return r
  }
  t.after(() => { run(["init", "off"]); rmSync(dir, { recursive: true, force: true }) })
  assert.equal(run(["init", preset, ...vars]).status, 0)
  const start = (...args) => {
    const child = spawn("bash", [fake, ...args], { env, stdio: ["ignore", "pipe", "inherit"] })
    const began = Date.now()
    let stdout = ""
    child.stdout.on("data", d => { stdout += d })
    const ended = new Promise(resolve => child.on("close", (status, signal) => resolve({ stdout, status, signal, ms: Date.now() - began })))
    return { child, ended, get stdout() { return stdout } }
  }
  const set = (...vars) => assert.equal(run(["put", ...vars]).stderr, "")
  const clock = seconds => {
    mkdirSync(join(dir, "bin"), { recursive: true })
    writeFileSync(join(dir, "bin/date"), `#!/bin/bash\necho ${seconds}\n`, { mode: 0o755 })
    env.PATH = join(dir, "bin") + ":" + process.env.PATH
  }
  const value = (command, key) => (new RegExp(`^${key}: (.*)$`, "m").exec(run([command]).stdout) || [])[1]
  return { dir, env, run, start, set, clock, status: () => value("status", "Status"), setting: key => value("settings", key) }
}

const sleep = ms => new Promise(resolve => setTimeout(resolve, ms))
async function until(fn, what) {
  for (let waited = 0; waited < 3000; waited += 10) { if (fn()) return; await sleep(10) }
  assert.fail("never: " + what)
}
// A connect that has printed its first line and runs on.
async function connecting(f, ...args) {
  const c = f.start("connect", ...args)
  await until(() => c.stdout.startsWith("Connecting to "), "Connecting to")
  return c
}

// --- the tables, row by row --------------------------------------------------

const MARK_ADVICE = / For example, use the command `[^`]+` on systemd distributions\./

// The lines for the shared rows of a table, and those of its own.
const network = (title, own = {}) => [title, {
  ...Object.fromEntries(Object.entries(networkCalls[title]).map(([key, calls]) => [key, ["off", [], ["set defaults", ...calls.slice(0, -1)], calls.at(-1)]])),
  ...own
}]

// [section, { the key of the row: how the fake gets there }]. A line is
// [preset, [vars], [calls before], the call]; a text is why the fake does not
// do it, or which test below does.
const tables = [
  ["`connect`", {
    "the servers do not answer, or the network drops the protocol": ["off", ["CONNECT_SECONDS=9", "CONNECT_TIMEOUT=0.1"], [], "connect de"],
    "a second one while a connect runs": ["connecting", [], [], "connect de"],
    "signed out": ["signed-out", [], [], "connect de"],
    "an unknown place": ["off", [], [], "connect Nowhere"],
    "an unknown server, or a group the protocol does not have (Double VPN with NordWhisper)": ["off", ["PROTOCOL=nordwhisper"], [], "connect Double_VPN"],
    "`--group` with an unknown group": ["off", [], [], "connect --group Nope nl"],
    "`P2P`": ["off", [], [], "connect P2P"],
    "`Dedicated_IP`, no subscription": ["off", [], [], "connect Dedicated_IP"],
    "`Dedicated_Server`, no subscription, NordLynx, post-quantum off": ["off", ["PQ=disabled"], [], "connect Dedicated_Server"],
    "`Dedicated_Server`, post-quantum on": ["off", [], [], "connect Dedicated_Server"],
    "`Dedicated_Server`, another protocol": ["off", ["PROTOCOL=openvpn_tcp"], [], "connect Dedicated_Server"],
    "too many in a short time": "too many connects, below"
  }],
  ["`disconnect`", {
    "connected": ["connected", [], [], "disconnect"],
    "connected, every fifth time since the daemon started": ["connected", ["DISCONNECTS=4"], [], "disconnect"],
    "paused": ["paused", [], [], "disconnect"],
    "disconnected, signed out too": ["signed-out", [], [], "disconnect"],
    "a connect runs": "what waits for a connect, below"
  }],
  ["`pause`", {
    "connected": ["connected", [], [], "pause 5m"],
    "disconnected, or paused already": ["paused", [], [], "pause 5m"],
    "no duration or another one": ["connected", [], [], "pause 10m"]
  }],
  ["A server by its name", {
    "any: `connect pl277`, an ordinary server": ["off", [], [], "connect pl277"],
    "connected to `pl277`: `connect pl277`": ["off", [], ["connect pl277"], "connect pl277"],
    "any: `connect se-nl18`, a Double VPN server": ["connected", [], [], "connect se-nl18"],
    "any: `connect --group Double_VPN se-nl18`": ["off", [], [], "connect --group Double_VPN se-nl18"],
    "any: `connect pl99999`, no such server": ["connected", [], [], "connect pl99999"],
    "NordWhisper: `connect se-nl18` or `connect de678`, which do not have it": ["off", ["PROTOCOL=nordwhisper"], [], "connect de678"],
    "NordLynx, no subscription for a dedicated IP: `connect de678`, a dedicated IP server": ["off", [], [], "connect de678"],
    "any: `connect \"Poland #277\"`": ["off", [], [], ["connect", "Poland #277"]]
  }],
  ["The place of auto-connect", {
    "NordLynx: `set autoconnect on --group Double_VPN nl`": ["off", [], [], "set autoconnect on --group Double_VPN nl"],
    "NordLynx: `set autoconnect on --group Double_VPN nl amsterdam`": ["off", [], [], "set autoconnect on --group Double_VPN nl amsterdam"],
    "NordWhisper: `set autoconnect on --group Obfuscated nl`": ["off", ["PROTOCOL=nordwhisper"], [], "set autoconnect on --group Obfuscated nl"],
    "any: `set autoconnect on pl277`, any server's name": ["off", [], [], "set autoconnect on pl277"],
    "any: `set autoconnect on --group Double_VPN se-nl18`": ["signed-out", [], [], "set autoconnect on --group Double_VPN se-nl18"],
    "any: `set autoconnect on Nowhere`, an unknown place": ["off", [], [], "set autoconnect on Nowhere"],
    "any: `set autoconnect on --group Nope nl`": ["off", [], [], "set autoconnect on --group Nope nl"],
    "NordLynx: `set autoconnect on --group Double_VPN pl`, where the group has no server": ["off", [], [], "set autoconnect on --group Double_VPN pl"],
    "NordLynx: `set autoconnect on --group Obfuscated nl`": ["off", [], [], "set autoconnect on --group Obfuscated nl"],
    "NordWhisper: `set autoconnect on --group Double_VPN nl`": ["off", ["PROTOCOL=nordwhisper"], [], "set autoconnect on --group Double_VPN nl"],
    "no subscription for a dedicated IP: `set autoconnect on --group Dedicated_IP nl`": ["off", [], [], "set autoconnect on --group Dedicated_IP nl"],
    "auto-connect to Double VPN in the Netherlands, post-quantum off: `set protocol nordwhisper`": ["off", ["PQ=disabled"], ["set autoconnect on --group Double_VPN nl"], "set protocol nordwhisper"],
    "auto-connect to Obfuscated in the Netherlands, NordWhisper: `set protocol nordlynx`": ["off", ["PROTOCOL=nordwhisper"], ["set autoconnect on --group Obfuscated nl"], "set protocol nordlynx"]
  }],
  ["The protocol and post-quantum encryption", {
    "post-quantum on: `set protocol openvpn_udp`": ["off", [], [], "set protocol openvpn_udp"],
    "post-quantum on: `set protocol openvpn_tcp`": ["off", [], [], "set protocol openvpn_tcp"],
    "post-quantum on: `set protocol nordwhisper`": ["off", [], [], "set protocol nordwhisper"],
    "OpenVPN or NordWhisper: `set post-quantum on`": ["off", ["PROTOCOL=openvpn_udp"], [], "set post-quantum on"],
    "OpenVPN or NordWhisper: `set post-quantum off`": ["off", ["PROTOCOL=nordwhisper"], [], "set post-quantum off"],
    "post-quantum on: `set autoconnect on Dedicated_Server`": ["off", [], [], "set autoconnect on Dedicated_Server"],
    "auto-connect to a place the new protocol does not have (`Onion_Over_VPN`): `set protocol nordwhisper`": ["off", ["PQ=disabled"], ["set autoconnect on Onion_Over_VPN"], "set protocol nordwhisper"],
    "Meshnet on (source): `set post-quantum on`": "the fake has no Meshnet"
  }],
  ["What a switch deletes", {
    "DNS servers of the user's own: `set protection on`": ["off", ["DNS=1.1.1.1"], [], "set protection on"],
    "private subnets on the allowlist: `set lan-discovery on`": ["off", ["LAN=disabled", "SUBNETS=10.0.0.0/8"], [], "set lan-discovery on"]
  }],
  network("`set dns`"),
  network("`set fwmark`"),
  network("`set routing`", { "Meshnet on (source): `set routing off`": "the fake has no Meshnet" }),
  network("`set arp-ignore`"),
  network("`set ech`", {
    "NordWhisper, connected: `set ech off`": ["connected", ["PROTOCOL=nordwhisper"], [], "set ech off"],
    "NordWhisper, turned off by NordVPN for everybody (source): `set ech on` or `off`": ["off", ["PROTOCOL=nordwhisper", "ECH_BLOCKED=1"], [], "set ech off"]
  }),
  network("`allowlist`"),
  ["`set analytics on|off`", {
    "undefined, either value": ["consent", [], [], "set analytics on"],
    "the other value": ["off", [], [], "set analytics TRUE"],
    "the same value": ["off", [], [], "set analytics 0"],
    "any, a value not in the lists": ["off", [], [], "set analytics yes"],
    "any, two values": ["off", [], [], "set analytics on off"]
  }],
  ["`login` (browser) and `register`", {
    "signed out, Kill Switch on or off": ["signed-out", ["KILLSWITCH=enabled"], [], "login"],
    "signed in": ["off", [], [], "login"]
  }],
  ["`login --callback <link>`", {
    "no argument": ["signed-out", [], [], "login --callback"],
    "a scheme other than `nordvpn`": ["signed-out", [], [], "login --callback https://nordaccount.com/product/nordvpn/login/success?exchange_token=abc"],
    "a `nordvpn://` link without `exchange_token`": ["signed-out", [], [], "login --callback nordvpn://login?action=login&status=done"],
    "an unknown or used exchange token": ["signed-out", [], ["login"], `login --callback ${LINK}`],
    "a real Continue link (6.1.1)": "browser-continue, below",
    "signed in, any link": ["off", [], [], `login --callback ${LINK}`]
  }],
  ["`login --token <token>`", {
    "no argument or `\"\"`": ["signed-out", [], [], "login --token"],
    "only spaces": ["signed-out", [], [], ["login", "--token", "   "]],
    "wrong, revoked or too long": ["signed-out", [], [], "login --token abc"],
    "valid (64 hex characters); spaces around it are trimmed": "the Welcome text, below",
    "signed in": ["off", [], [], `login --token ${TOKEN}`]
  }],
  ["`logout`", {
    "signed in through the browser (6.1.1)": ["connected", [], [], "logout"],
    "signed in with a token, Kill Switch on or off": "the three lines, below",
    "a token, `--revoke-token` (6.1.1)": "the panel never revokes a token",
    "a connect runs": "what waits for a connect, below",
    "signed out": ["signed-out", [], [], "logout"]
  }]
]

const words = call => typeof call === "string" ? call.split(" ") : call
for (const [title, rows] of tables) {
  test(`fake: every row of the table ${title}`, t => {
    const found = pageRows(title)
    for (const { key, output, rc } of found) {
      assert.ok(key in rows, `the row "${key}" has no line here`)
      if (typeof rows[key] === "string") continue
      const [preset, vars, before, call] = rows[key]
      const f = fresh(t, preset, ...vars)
      for (const c of before) f.run(words(c))
      // The fake is in tools/, which must hold no command that asks for root.
      prints(f.run(words(call)), output.replace(MARK_ADVICE, ""), rc, key)
    }
    assert.deepEqual(Object.keys(rows).filter(k => !found.some(r => r.key === k)), [], "lines here with no row in the document")
  })
}

test("fake: every row of the table `set`, a new value and the one it has", t => {
  // name of the row: [vars, the set that gives its first text, the set after it that gives its second]
  const rows = {
    "`killswitch`": [[], "killswitch on", "killswitch on"],
    "`autoconnect on [<place>]`": [[], "autoconnect on de", ""],
    "`autoconnect off`": [["AUTOCONNECT=enabled"], "autoconnect off", "autoconnect off"],
    "`lan-discovery`": [[], "lan-discovery off", "lan-discovery off"],
    "`protection`": [["PROTECTION=enabled"], "protection off", "protection off"],
    "`post-quantum`": [["PQ=disabled"], "post-quantum on", "post-quantum on"],
    "`protocol`": [["PQ=disabled"], "protocol openvpn_udp", ""],
    "`notify`": [["NOTIFY=enabled"], "notify off", "notify off"],
    "`tray`": [[], "tray on", "tray on"],
    "`firewall`": [[], "firewall off", "firewall off"],
    "`analytics`": [[], "", ""]
  }
  for (const [name, fresh_, has] of table("`set`")) {
    assert.ok(name in rows, `the row ${name} has no line here`)
    const [vars, first, second] = rows[name]
    if (first === "") continue
    const f = fresh(t, "off", ...vars)
    prints(f.run(words("set " + first)), fresh_, 0, name)
    if (second !== "") prints(f.run(words("set " + second)), has, Number(/rc (\d)/.exec(has)[1]), name + " again")
  }
  const f = fresh(t, "off")
  prints(f.run(["set", "protocol", "nordlynx"]), table("`set`").find(r => r[0] === "`protocol`")[2], 0, "protocol again")
  assert.equal(f.run(["set", "autoconnect", "on"]).stdout, f.run(["set", "autoconnect", "on"]).stdout, "autoconnect on again")
})

// --- texts outside the tables --------------------------------------------------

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
  for (const [calls, values] of networkValues) {
    const f = fresh(t, "off")
    for (const call of ["set defaults", ...calls]) f.run(words(call))
    const s = Cli.parseSettings(f.run(["settings"]).stdout)
    for (const [field, value] of Object.entries(values)) assert.deepEqual(s[field], value, calls.join("; "))
  }
  const f = fresh(t, "off", "LAN=disabled")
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

test("fake: a token sign-in, and the sign-out after it", t => {
  const f = fresh(t, "connected", "LOGIN=no", "VALID_TOKENS=aaa bbb")
  let r = f.run(["login", "--token", "  bbb "])
  assert.deepEqual([r.stdout, r.status], [WELCOME, 0])
  f.set("LOGOUT_FAIL=It failed.")
  r = f.run(["logout"])
  assert.deepEqual([r.stdout, r.status], ["It failed.\n", 1])
  assert.match(f.run(["account"]).stdout, /^Account information$/m, "still signed in")
  assert.equal(f.status(), "Disconnected", "the VPN is down already")
  f.set("LOGOUT_FAIL=")
  r = f.run(["logout"])
  assert.deepEqual([r.stdout, r.status, f.status(), f.setting("User Consent")], [TOKEN_LOGOUT, 0, "Disconnected", "disabled"])
  f.set("LOGIN_FAIL=You’re offline.")
  r = f.run(["login"])
  assert.deepEqual([r.stdout, r.status], ["You’re offline.\n", 1])
})

// The panel's login with a token (Cli.TOKEN_LOGIN) with the fake as `nordvpn`:
// a terminal of its own, stdin and stdout pipes. `echo` is that of the terminal
// at the start.
function tokenLogin(f) {
  mkdirSync(join(f.dir, "bin"), { recursive: true })
  writeFileSync(join(f.dir, "bin/nordvpn"), `#!/bin/bash\nexec bash '${fake}' "$@"\n`, { mode: 0o755 })
  return { command: [...Cli.TOKEN_LOGIN], env: { ...f.env, ...Cli.LOGIN_ENV, PATH: join(f.dir, "bin") + ":" + process.env.PATH } }
}
function inTerminal(f, echo = "never") {
  const { command: [program, ...args], env } = tokenLogin(f)
  args[args.indexOf("-E") + 1] = echo
  const child = spawn(program, args, { env })
  let out = ""
  child.stdout.on("data", d => { out += d })
  const ended = new Promise(resolve => child.on("close", status => resolve({ stdout: out.replaceAll("\r\n", "\n"), status })))
  return { child, ended, get out() { return out } }
}

test("fake: in a terminal `login --token` asks for the token and shows nothing of the answer", async t => {
  const ask = quoted(/With no token and stdin a terminal.*/.exec(section("`login --token <token>`"))[0])[0]
  const text = key => pageRows("`login --token <token>`").find(r => r.key === key).output
  for (const [typed, cell, rc] of [[TOKEN, "", 0], ["abc", text("wrong, revoked or too long"), 1], ["", text("only spaces"), 1]]) {
    const c = inTerminal(fresh(t, "signed-out"))
    await until(() => c.out === ask, "the prompt")
    await sleep(100)
    assert.equal(c.out, ask, "it did not wait")
    c.child.stdin.write(typed + "\n")
    const r = await c.ended
    assert.ok(typed === "" || !r.stdout.includes(typed), "the answer shows")
    if (cell) assert.match(r.stdout.slice(ask.length + 1), outputPattern(cell))
    else assert.equal(r.stdout, ask + "\n" + WELCOME)
    assert.equal(r.status, rc, typed)
  }
  // No prompt when there is nothing to ask.
  let c = inTerminal(fresh(t, "off"))
  assert.deepEqual(await c.ended, { stdout: "You're already logged in.\n", status: 1 })
  // A newer version is named first, only here.
  const f = fresh(t, "off", "LATEST=9.9.9")
  c = inTerminal(f)
  assert.equal((await c.ended).stdout, said("NordVPN <version> is available.").replace("<version>", "9.9.9") + "\n"
    + said("See what's changed: https://github.com/NordSecurity/nordvpn-linux/releases") + "\nYou're already logged in.\n")
  assert.equal(f.run(["login"]).stdout, "You're already logged in.\n")
  // The consent question comes before the prompt, and waits.
  c = inTerminal(fresh(t, "consent"))
  await until(() => c.out.endsWith(PROMPT), "the consent question")
  await sleep(100)
  assert.equal(c.out.includes(ask), false)
  c.child.kill("SIGKILL")
})

test("fake: a token that is sent before the prompt comes back in a terminal with its echo on", async t => {
  for (const [echo, shown] of [["always", true], ["never", false]]) {
    const c = inTerminal(fresh(t, "signed-out", `VALID_TOKENS=${TOKEN}`), echo)
    c.child.stdin.write(TOKEN + "\n")
    const r = await c.ended
    assert.deepEqual([r.stdout.includes(TOKEN), r.status], [shown, 0], echo)
  }
})

test("the panel's token login ends with the shell that started it, also while the prompt waits", async t => {
  const f = fresh(t, "signed-out")
  const { command, env } = tokenLogin(f)
  // A shell that runs the login and is killed, as in a crash.
  const start = "const [c, ...a] = JSON.parse(process.argv[1]); require('child_process').spawn(c, a, { stdio: ['pipe', 'inherit', 'inherit'] }); setInterval(() => {}, 1000)"
  const shell = spawn(process.execPath, ["-e", start, JSON.stringify(command)], { env })
  let out = ""
  shell.stdout.on("data", d => { out += d })
  const running = () => readdirSync("/proc").filter(pid => /^\d+$/.test(pid) && Number(pid) !== shell.pid).filter(pid => {
    try {
      return readFileSync(`/proc/${pid}/environ`, "utf8").split("\0").includes("FAKE_NORDVPN_DIR=" + f.dir) && !/^State:\tZ/m.test(readFileSync(`/proc/${pid}/status`, "utf8"))
    } catch { return false }
  })
  await until(() => out === "Enter access token: ", "the prompt")
  assert.notDeepEqual(running(), [], "the login does not show")
  shell.kill("SIGKILL")
  await until(() => running().length === 0, "the end of the login")
})

test("fake: browser-continue gives a Continue link that signs in once", t => {
  const f = fresh(t, "signed-out")
  const none = f.run(["browser-continue"])
  assert.deepEqual([none.status, none.stdout], [1, ""])
  assert.match(none.stderr, /no login ran/)

  assert.notEqual(f.run(["login"]).stdout, f.run(["login"]).stdout, "every login makes a new attempt")
  const link = f.run(["browser-continue"]).stdout
  assert.match(link, /^nordvpn:\/\/login\?action=login&exchange_token=[0-9a-f]{32}&status=done\n$/)
  const other = f.run(["browser-continue"]).stdout.trim()
  assert.equal(f.run(["login", "--callback", link.trim()]).stdout, WELCOME, "first use")
  f.run(["logout"])
  assert.match(f.run(["login", "--callback", link.trim()]).stdout, /Invalid exchange token/, "second use")
  // No "latest attempt only" rule: an older token still works.
  assert.equal(f.run(["login", "--callback", other]).stdout, WELCOME, "the other token")
  assert.doesNotMatch(readFileSync(join(f.dir, "calls"), "utf8"), /browser-continue/)
})

// --- the consent question ------------------------------------------------------

test("fake: the consent question, answered, and then the login goes on", t => {
  for (const [input, value, args] of [["n\n", "disabled", []], ["Y", "enabled", []], ["no\n", "disabled", ["--token", TOKEN]], ["n\n", "disabled", ["--token", "abc"]]]) {
    const f = fresh(t, "consent")
    const r = f.run(["login", ...args], input)
    const head = CONSENT_TEXT + PROMPT + answered(value)
    assert.equal(r.stdout.slice(0, head.length), head, input)
    assert.match(r.stdout.slice(head.length), args[1] === TOKEN ? /^Welcome to NordVPN!/ : args[1] ? /^We couldn't log you in/ : /^Continue in the browser: /)
    // It stays set, also after a sign-in that failed.
    assert.equal(f.setting("User Consent"), value)
  }
  assert.match(fresh(t, "signed-out").run(["login"]).stdout, /^Continue in the browser: /, "no question when it is set")
  assert.equal(fresh(t, "consent").setting("User Consent"), "undefined")
})

test("fake: the question loops at EOF, capped at 2000 lines, exit 124, before any other check", t => {
  said(INVALID.trimEnd())
  for (const args of [["login"], ["login", "--token"], ["login", "--token", TOKEN], ["login", "--callback", "x"]]) {
    const f = fresh(t, "consent")
    const began = Date.now()
    const r = f.run(args)
    assert.ok(Date.now() - began < 2000, "took " + (Date.now() - began) + " ms")
    assert.deepEqual([r.stdout === CONSENT_TEXT + INVALID.repeat(2000), r.status], [true, 124], args.join(" "))
    assert.equal(f.setting("User Consent"), "undefined")
  }
})

test("fake: the question waits on an open stdin, then takes the answer", async t => {
  const f = fresh(t, "consent")
  const child = spawn("bash", [fake, "login"], { env: f.env })
  let out = ""
  child.stdout.on("data", d => { out += d })
  const exited = new Promise(resolve => child.on("close", resolve))
  await until(() => out.endsWith(PROMPT), "the prompt")
  await sleep(200)
  assert.equal(child.exitCode, null, "it did not wait")
  assert.equal(out, CONSENT_TEXT + PROMPT, "printed more than the question")
  child.stdin.end("y")
  assert.equal(await exited, 0)
  assert.equal(out.indexOf(CONSENT_TEXT + PROMPT + answered("enabled") + "Continue in the browser: "), 0)
})

// --- connects, and what meets them ---------------------------------------------

test("fake: connect prints two lines; the same place is another server; a refusal leaves the VPN", t => {
  const shape = s => s.replace(/#\d+/g, "#N").replace(/[a-z]+\d+\.nordvpn/g, "HOST.nordvpn")
  const f = fresh(t, "off", "CONNECT_SECONDS=0")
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
  const catalog = Catalog.parseCatalog(read("tools/look-panel/countries.json"))
  const servers = Servers.parse(spawnSync("jq", ["-c", "-f", filter], { input: read("tools/look-panel/servers.json"), encoding: "utf8" }).stdout)
  const groups = Servers.withPlaces(["Double_VPN", "Onion_Over_VPN", "Standard_VPN_Servers"], servers, catalog, "nordlynx")
  const f = fresh(t, "off")
  const taken = {}
  const walk = (open, query) => Rows.autoConnectRows(catalog, groups, open, query, null).forEach(row => {
    // The countries of Locations are in it with no query: they are 150.
    if (!row.target || taken[row.key] || !(row.group || query)) return
    const args = Catalog.autoConnectArgs(row.target)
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
  const f = fresh(t, "off", "CONNECT_LIMIT=1", "CONNECT_SECONDS=0")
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
  const f = fresh(t, "off", "CONNECT_SECONDS=0.1", "LOOKUP_SECONDS=0.8")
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

test("fake: what waits for a connect, and what does not", async t => {
  const f = fresh(t, "off", "CONNECT_SECONDS=9", "CONNECT_TIMEOUT=2", "PQ=disabled")
  const c = await connecting(f, "de")
  for (const args of [["status"], ["settings"], ["groups"], ["account"], ["set", "notify", "on"], ["set", "tray", "on"], ["set", "analytics", "on"], ["set", "autoconnect", "on"]]) assert.equal(f.run(args).status, 0)
  const waiting = [["set", "killswitch", "on"], ["set", "protection", "on"], ["set", "protocol", "openvpn_udp"], ["pause", "5m"], ["disconnect"], ["logout"]].map(args => f.start(...args))
  // Stopped while it waits, and carried out all the same.
  const stopped = f.start("set", "lan-discovery", "off")
  await sleep(150)
  stopped.child.kill("SIGTERM")
  assert.equal(f.status(), "Connecting", "the cases above took too long")
  const during = f.run(["settings"]).stdout
  for (const line of ["Notify: enabled", "Auto-connect: enabled", "Protocol: OpenVPN (UDP)", "Kill Switch: disabled", "Real-time protection: disabled", "LAN Discovery: enabled"]) assert.ok(during.includes(line), "during: " + line)
  assert.deepEqual(waiting.map(w => w.stdout), ["", "", "", "", "", ""])
  assert.match(f.run(["account"]).stdout, /^Account information/)
  assert.equal((await c.ended).status, 1)
  const ended = await Promise.all(waiting.map(w => w.ended))
  assert.deepEqual(ended.map(r => r.status), [0, 0, 0, 1, 0, 0])
  assert.equal(ended[4].stdout, "You are not connected to NordVPN.\n")
  await until(() => f.setting("LAN Discovery") === "disabled", "the stopped set")
  // Side by side, and none lost the change of another.
  assert.deepEqual(["Kill Switch", "Real-time protection", "Protocol", "Notify"].map(f.setting), ["enabled", "enabled", "OpenVPN (UDP)", "enabled"])
  assert.equal(f.run(["account"]).status, 1)
})

test("fake: the network settings behind a connect: what waits, what is saved at once, and what is lost", async t => {
  const f = fresh(t, "off", "CONNECT_SECONDS=9", "CONNECT_TIMEOUT=2", "PROTOCOL=nordwhisper")
  const c = await connecting(f, "de")
  assert.equal(f.run(["set", "fwmark", "0x1234"]).status, 0)
  const calls = ["set dns 9.9.9.9", "set arp-ignore off", "set routing off", "set ech off", "set firewall off", "set killswitch on"]
  const waiting = calls.map(call => f.start(...words(call)))
  const lists = ["allowlist add port 22", "allowlist add subnet 192.0.2.0/24"].map(call => f.start(...words(call)))
  await until(() => f.setting("ECH") === "disabled" && f.setting("Routing") === "disabled", "the values that are saved at once")
  await sleep(300)
  assert.equal(f.status(), "Connecting", "the steps above took too long")
  const values = () => ["Firewall Mark", "DNS", "ARP Ignore", "Firewall", "Kill Switch"].map(f.setting)
  assert.deepEqual(values(), ["0x1234", "disabled", "enabled", "enabled", "disabled"])
  assert.deepEqual([...waiting, ...lists].map(w => w.stdout).join(""), "")
  await c.ended
  const ended = await Promise.all([...waiting, ...lists].map(w => w.ended))
  assert.deepEqual(ended.map(r => r.status), ended.map(() => 0))
  // Each of the last two is refused after the other, but not when both wait.
  assert.deepEqual(values(), ["0x1234", "9.9.9.9", "disabled", "disabled", "enabled"])
  // Both changes of the allowlist said success, and one is lost.
  const s = Cli.parseSettings(f.run(["settings"]).stdout)
  assert.equal(s.allowedPorts.length + s.allowedSubnets.length, 1)
})

test("fake: a disconnect that waits takes the new VPN down", async t => {
  const f = fresh(t, "off", "CONNECT_SECONDS=0.6")
  const c = await connecting(f, "de")
  assert.equal(f.run(["disconnect"]).stdout, "You are disconnected from NordVPN.\n")
  assert.deepEqual([(await c.ended).status, f.status()], [0, "Disconnected"])
})

test("fake: a slow login keeps what changed while NordVPN looked at the token", async t => {
  const f = fresh(t, "signed-out", "LOGIN_SECONDS=0.5")
  const login = f.start("login", "--token", TOKEN)
  await sleep(100)
  f.run(["set", "tray", "on"])
  assert.equal((await login.ended).stdout, WELCOME)
  assert.equal(f.setting("Tray"), "enabled")
})

test("fake: init and put refuse a variable that does not exist, and change nothing", t => {
  const f = fresh(t, "connected")
  for (const args of [["init", "off", "CONNECT_FAILL=No."], ["put", "STATUS=disconnected", "CTIY=Paris"], ["put", "tray"], ["init", "nope"]]) {
    const r = f.run(args)
    assert.deepEqual([r.status, r.stdout, /^fake-nordvpn: .+\n$/.test(r.stderr), f.status()], [2, "", true, "Connected"], args.join(" "))
  }
  f.run(["put", "EMAIL=a b'c\"$d"])
  assert.match(f.run(["account"]).stdout, /^Email address: a b'c"\$d$/m)
})

test("fake: slow sets side by side keep each other's change; DISCONNECT_SECONDS", async t => {
  const f = fresh(t, "connected", "SET_SECONDS=0.2", "DISCONNECT_SECONDS=0.2")
  await Promise.all([["killswitch", "on"], ["notify", "on"], ["tray", "on"], ["protection", "on"]].map(args => f.start("set", ...args).ended))
  assert.deepEqual(["Kill Switch", "Notify", "Tray", "Real-time protection"].map(f.setting), ["enabled", "enabled", "enabled", "enabled"])
  const d = f.start("disconnect")
  await sleep(60)
  assert.equal(f.status(), "Connected")
  await d.ended
  assert.equal(f.status(), "Disconnected")
})

// --- the daemon ------------------------------------------------------------------

test("fake: the daemon stopped, no access, frozen", async t => {
  const rows = Object.fromEntries(table("When the daemon does not answer").map(r => [r[0], r]))
  for (const args of [["status"], ["connect"], ["disconnect"], ["login"], ["set", "tray", "on"]]) {
    prints(fresh(t, "daemon-down").run(args), rows["stopped"][1], 1, args[0])
    prints(fresh(t, "no-access").run(args), "`Permission denied. Please grant necessary permissions ...`", 1, args[0])
  }
  said("Permission denied. Please grant necessary permissions before using the application by executing the following commands:")

  const f = fresh(t, "connected", "FROZEN=1", "FROZEN_SECONDS=0.3")
  const status = f.start("status")
  // Given up in the freeze: it changes nothing.
  const given = f.start("disconnect")
  await sleep(100)
  given.child.kill("SIGTERM")
  const r = await status.ended
  prints(r, rows["frozen (SIGSTOP)"][1], 1, "frozen")
  assert.ok(r.ms >= 300, "after " + r.ms + " ms")
  f.set("FROZEN_SECONDS=9")
  const patient = f.start("status")
  await sleep(100)
  assert.equal(patient.stdout, "")
  f.set("FROZEN=")
  assert.match((await patient.ended).stdout, /^Status: Connected\n/)
})

test("fake: a cancel sent to a frozen daemon works once it is back", async t => {
  const f = fresh(t, "off", "CONNECT_SECONDS=9")
  const c = await connecting(f, "de")
  f.set("FROZEN=1")
  await sleep(80)
  c.child.kill("SIGINT")
  await sleep(150)
  assert.equal(c.child.exitCode, null)
  f.set("FROZEN=")
  assert.match((await c.ended).stdout, /canceled\.\n$/)
})

test("fake: a restart and a crash forget the connection; auto-connect connects again", async t => {
  let f = fresh(t, "off", "CONNECT_SECONDS=9")
  const c = await connecting(f, "de")
  const waiting = f.start("disconnect")
  await sleep(50)
  f.run(["restart", "0.6"])
  for (const w of [c, waiting]) {
    const r = await w.ended
    assert.deepEqual([r.stdout.trimEnd().split("\n").pop(), r.status], [said("Error reading from server: EOF."), 1])
  }
  assert.match(f.run(["status"]).stdout, /^Permission denied\. /)
  await until(() => f.status() === "Disconnected", "Disconnected")

  f = fresh(t, "connected", "AUTOCONNECT=enabled")
  f.run(["crash", "0.5"])
  assert.match(f.run(["status"]).stdout, /^Couldn't find \/run\/nordvpn\/nordvpnd\.sock\./)
  await until(() => f.status() === "Connected", "Connected")
  assert.doesNotMatch(readFileSync(join(f.dir, "calls"), "utf8"), /restart|crash/)
})

test("fake: init stops what still runs on the state before", async t => {
  const f = fresh(t, "off", "CONNECT_SECONDS=0.5")
  const c = await connecting(f, "de")
  const began = Date.now()
  f.run(["init", "off"])
  assert.ok(Date.now() - began < 500, "init took " + (Date.now() - began) + " ms")
  await c.ended
  await sleep(500)
  assert.equal(f.status(), "Disconnected")
  assert.equal(existsSync(join(f.dir, "state")), true)
})
