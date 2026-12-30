// The fake `nordvpn` (fake.mjs): what waits for a connect, the daemon that hangs or
// restarts, and the state itself.
// Run: node --test tests/
import { test } from "node:test"
import assert from "node:assert/strict"
import { existsSync, readFileSync } from "node:fs"
import { join } from "node:path"
import { words, prints, fresh, sleep, until, connecting } from "./fake.mjs"
import { load } from "./load.mjs"
import { said, table } from "./page.mjs"

const Cli = load("Cli.js")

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
  const f = fresh(t, "connected", "SET_SECONDS=0.2", "DISCONNECT_SECONDS=0.6")
  await Promise.all([["killswitch", "on"], ["notify", "on"], ["tray", "on"], ["protection", "on"]].map(args => f.start("set", ...args).ended))
  assert.deepEqual(["Kill Switch", "Notify", "Tray", "Real-time protection"].map(f.setting), ["enabled", "enabled", "enabled", "enabled"])
  const d = f.start("disconnect")
  await sleep(60)
  assert.equal(f.status(), "Connected")
  await d.ended
  assert.equal(f.status(), "Disconnected")
})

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
