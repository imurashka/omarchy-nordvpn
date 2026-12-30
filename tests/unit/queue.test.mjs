// app/logic/Queue.js: which `nordvpn` command starts, waits, is taken back or stopped.
// Run: node --test tests/
import { test } from "node:test"
import assert from "node:assert/strict"
import { load } from "./load.mjs"

const Queue = load("Queue.js")

// A Service without processes: it gives the queue its events and keeps what
// came back. `now` is the clock.
function service() {
  const s = { queue: Queue.none(), now: 1000, ids: {}, log: [], done: null, accepted: true }
  s.step = event => {
    const r = Queue.step(s.queue, event, s.now)
    s.queue = r.queue
    s.done = r.done
    s.accepted = r.accepted
    r.signal.forEach(x => s.log.push(`${s.ids[x.id]} signal ${x.signal}`))
    r.start.forEach(x => { s.ids[x.id] = x.args.join(" "); s.log.push(x.args.join(" ")) })
    return s
  }
  s.press = (line, more = {}) => s.step({ press: line.split(" "), ...more })
  s.cancel = (more = {}) => s.step({ cancel: true, ...more })
  // The last command started with this line ends.
  s.end = (line, code = 0, out = "") => {
    const id = Object.keys(s.ids).filter(k => s.ids[k] === line).pop()
    assert.ok(id, `${line} never started`)
    return s.step({ end: Number(id), code, out, err: "" })
  }
  // Time passes, and the queue is asked again whenever it wants to be.
  s.pass = ms => {
    const end = s.now + ms
    for (let at = Queue.wakeAt(s.queue); at >= 0 && at <= end; at = Queue.wakeAt(s.queue)) {
      s.now = Math.max(s.now, at)
      s.step({})
    }
    s.now = end
    return s
  }
  // What was started and signalled since the last look.
  s.take = () => s.log.splice(0)
  return s
}

const PAIR = { entry: "SE", exit: "NL", protocol: "nordlynx" }

const CONNECTED = "Connecting to Germany #1 (de1.nordvpn.com)\nYou are connected to Germany #1 (de1.nordvpn.com)!"
const CANCELED = "Connecting to Germany #1 (de1.nordvpn.com)\nConnection to Germany #1 (de1.nordvpn.com) canceled."

test("a press starts its command at once, with nothing between it and the client", () => {
  for (const line of ["connect de", "disconnect", "pause 5m", "set killswitch on", "set protocol openvpn_udp", "set defaults", "logout"]) {
    const s = service().press(line)
    assert.equal(s.accepted, true, line)
    assert.deepEqual(s.take(), [line])
  }
})

test("auto-connect's end says which place NordVPN took, and is no connect", () => {
  const s = service().press("set autoconnect on de", { key: "c:DE" })
  assert.equal(Queue.saving(s.queue, "autoconnect"), true)
  s.end("set autoconnect on de", 0, "Auto-connect has been successfully set to 'enabled'.")
  assert.deepEqual([s.done.name, s.done.key, s.done.error, s.done.landed, s.done.needsReconnect], ["autoconnect", "c:DE", "", false, false])
  s.press("set autoconnect on Dedicated_IP", { key: "g:Dedicated_IP" }).end("set autoconnect on Dedicated_IP", 1, "You don’t have a dedicated IP subscription.")
  assert.notEqual(s.done.error, "")
})

test("a step leaves the queue it was given as it was", () => {
  const before = Queue.step(Queue.none(), { press: ["connect", "de"], key: "c:DE" }, 0).queue
  const seen = JSON.stringify(before)
  Queue.step(before, { cancel: true }, 10)
  Queue.step(before, { end: 1, code: 0, out: CONNECTED, err: "" }, 10)
  assert.equal(JSON.stringify(before), seen)
})

// --- side by side ----------------------------------------------------------

test("a connect starts at once while another setting is being saved", () => {
  const s = service().press("set killswitch on").press("connect de")
  assert.deepEqual(s.take(), ["set killswitch on", "connect de"])
})

test("every switch goes out at once while a connect runs", () => {
  const s = service().press("connect de")
  s.press("set killswitch on").press("set notify off").press("set post-quantum off")
  assert.equal(s.accepted, true)
  assert.deepEqual(s.take(), ["connect de", "set killswitch on", "set notify off", "set post-quantum off"])
})

test("two switches do not wait for each other", () => {
  assert.deepEqual(service().press("set killswitch on").press("set notify on").take(), ["set killswitch on", "set notify on"])
})

// --- in order --------------------------------------------------------------

test("a connect waits for the protocol, post-quantum encryption and the defaults", () => {
  for (const line of ["set protocol openvpn_udp", "set post-quantum off", "set defaults"]) {
    const s = service().press(line).press("connect de", { key: "c:DE" })
    assert.equal(s.accepted, true, line)
    assert.deepEqual(s.take(), [line])
    assert.equal(Queue.connectKey(s.queue), "c:DE", "the panel shows where it goes")
    assert.deepEqual(s.end(line).take(), ["connect de"])
  }
})

const REFUSED = "This setting is not compatible with post-quantum encryption. To use OpenVPN (UDP), turn off post-quantum encryption first."
const then = { args: ["connect", "Double_VPN"], key: "g:Double_VPN" }

test("the answer to a question of the command goes with it to the start", () => {
  const start = event => Queue.step(Queue.none(), event, 0).start[0].input
  assert.equal(start({ press: ["allowlist", "add", "subnet", "10.0.0.0/8"], input: "n\n" }), "n\n")
  assert.equal(start({ press: ["disconnect"] }), "")
})

test("Kill Switch and the firewall: in the order of the presses; a connect waits for ECH, the defaults for the mark; DNS servers and Real-time protection for each other", () => {
  for (const [first, second] of [["set killswitch off", "set firewall off"], ["set firewall on", "set killswitch on"], ["set ech off", "connect"], ["set fwmark 0x1", "set defaults"],
    ["set dns 1.1.1.1", "set protection on"], ["set protection on", "set dns 1.1.1.1"], ["set dns off", "set defaults"],
    ["allowlist add port 53", "set lan-discovery on"], ["set lan-discovery off", "allowlist add subnet 10.0.0.0/8"], ["allowlist add port 53", "set defaults"]]) {
    const s = service()
    s.press(first).press(second)
    assert.deepEqual(s.log, [first])
    s.end(first)
    assert.deepEqual(s.log, [first, second])
  }
})

test("a new protocol and its reconnect are one press: the reconnect starts once the protocol is saved", () => {
  const s = service().press("set protocol openvpn_udp", { then })
  assert.deepEqual(s.take(), ["set protocol openvpn_udp"])
  assert.equal(Queue.connectKey(s.queue), "g:Double_VPN", "the panel shows where it goes")
  assert.deepEqual(s.end("set protocol openvpn_udp", 0, "VPN Protocol has been successfully set to 'OpenVPN (UDP)'.").take(), ["connect Double_VPN"])
  // Already set, by another client: NordVPN's app reconnects then too.
  const same = service().press("set protocol openvpn_udp", { then })
  same.take()
  assert.deepEqual(same.end("set protocol openvpn_udp", 0, "VPN Protocol is already set to 'OpenVPN (UDP)'.").take(), ["connect Double_VPN"])
})

test("a protocol that NordVPN refuses, or does not answer about, costs no reconnect", () => {
  const refused = service().press("set protocol openvpn_udp", { then })
  refused.take()
  refused.end("set protocol openvpn_udp", 1, REFUSED)
  assert.deepEqual([refused.take(), refused.queue.commands, refused.done.error], [[], [], "protocol.postQuantumOn"])
  const late = service().press("set protocol openvpn_udp", { then }).pass(Queue.LIMIT_MS)
  late.take()
  late.end("set protocol openvpn_udp", 143)
  assert.deepEqual([late.take(), late.queue.commands, late.done.error], [[], [], "signin.timeout"])
})

test("while it connects, a new protocol is refused with its reconnect", () => {
  const s = service().press("connect de")
  s.take()
  assert.equal(s.press("set protocol openvpn_udp", { then }).accepted, false)
  assert.deepEqual([s.take(), s.queue.commands.length], [[], 1])
})

test("a refused protocol does not stop a connect the user pressed after it, nor other settings", () => {
  const s = service().press("set protocol openvpn_udp").press("connect de")
  s.take()
  assert.deepEqual(s.end("set protocol openvpn_udp", 1, REFUSED).take(), ["connect de"])
  const other = service().press("set protocol openvpn_udp", { then }).press("set post-quantum off").press("set notify on")
  other.take()
  assert.deepEqual(other.end("set protocol openvpn_udp", 1, REFUSED).take(), ["set post-quantum off"])
})

test("Cancel before the protocol is saved takes the reconnect back, not the protocol", () => {
  const s = service().press("set protocol openvpn_udp", { then }).cancel()
  s.take()
  assert.deepEqual([s.queue.commands.map(c => c.name), s.end("set protocol openvpn_udp").take()], [["protocol"], []])
})

test("post-quantum encryption, then the protocol: in the order of the presses", () => {
  const s = service().press("set post-quantum off").press("set protocol openvpn_udp").press("set autoconnect on")
  assert.deepEqual(s.take(), ["set post-quantum off"])
  assert.deepEqual(s.end("set post-quantum off").take(), ["set protocol openvpn_udp"])
  assert.deepEqual(s.end("set protocol openvpn_udp").take(), ["set autoconnect on"])
})

test("connect, pause and sign out follow a disconnect that runs", () => {
  for (const line of ["connect de", "pause 5m", "logout"]) {
    const s = service().press("disconnect").press(line)
    assert.deepEqual(s.take(), ["disconnect"], line)
    assert.deepEqual(s.end("disconnect").take(), [line])
  }
})

test("the defaults wait for the settings before them", () => {
  const s = service().press("set killswitch on").press("set defaults")
  assert.deepEqual(s.take(), ["set killswitch on"])
  assert.deepEqual(s.end("set killswitch on").take(), ["set defaults"])
})

// --- what cannot be pressed --------------------------------------------------

test("while a connect runs, waits or goes on elsewhere: no second connect and no other protocol", () => {
  const runs = service().press("connect de")
  const waits = service().press("set protocol nordlynx").press("connect de")
  for (const s of [runs, waits]) {
    s.take()
    assert.equal(s.press("connect se").accepted, false)
    assert.equal(s.press("set protocol openvpn_tcp").accepted, false)
    assert.deepEqual(s.take(), [])
  }
  const elsewhere = service()
  assert.equal(elsewhere.press("connect se", { connecting: true }).accepted, false)
  assert.equal(elsewhere.press("set protocol openvpn_tcp", { connecting: true }).accepted, false)
  assert.equal(elsewhere.press("set killswitch on", { connecting: true }).accepted, true)
  assert.deepEqual(elsewhere.take(), ["set killswitch on"])
})

test("what is being saved cannot be pressed again; everything else can", () => {
  const s = service().press("set killswitch on")
  assert.equal(Queue.saving(s.queue, "killswitch"), true)
  assert.equal(Queue.saving(s.queue, "notify"), false)
  assert.equal(s.press("set killswitch off").accepted, false)
  assert.deepEqual(s.take(), ["set killswitch on"])
  s.end("set killswitch on")
  assert.equal(Queue.saving(s.queue, "killswitch"), false)
  assert.deepEqual(s.press("set killswitch off").take(), ["set killswitch off"])
})

test("the defaults save every setting, and sign out is on its own", () => {
  const s = service().press("set defaults")
  for (const name of ["killswitch", "tray", "protocol", "defaults"]) assert.equal(Queue.saving(s.queue, name), true, name)
  assert.equal(s.press("set tray on").accepted, false)
  assert.equal(Queue.saving(s.queue, "logout"), false)
  s.press("logout")
  assert.equal(s.press("logout").accepted, false)
  assert.equal(Queue.saving(s.queue, "logout"), true)
})

// --- Cancel and Disconnect ---------------------------------------------------

test("Cancel stops the panel's own connect at once, and sends SIGINT again while it runs", () => {
  const s = service().press("connect de", { key: "c:DE" })
  s.now += 50
  assert.deepEqual(s.cancel().take(), ["connect de", "connect de signal 2"])
  assert.deepEqual(s.pass(450).take(), ["connect de signal 2", "connect de signal 2"])
  s.end("connect de", 0, CANCELED)
  assert.deepEqual([s.done.landed, s.done.error, s.done.key], [false, "", "c:DE"])
  assert.equal(Queue.wakeAt(s.queue), -1)
  assert.deepEqual(s.pass(60000).take(), [])
})

test("a connect that got through before the cancel is a connect", () => {
  const s = service().press("connect de").cancel().end("connect de", 0, CONNECTED)
  assert.deepEqual([s.done.landed, s.done.error], [true, ""])
})

test("a cancelled connect shows no error, whatever the client said", () => {
  assert.equal(service().press("connect de").cancel().end("connect de", 1, "We couldn't connect you to the VPN.").done.error, "")
})

test("Cancel before the connect has started: it never starts, and nothing else runs", () => {
  const s = service().press("set protocol nordlynx").press("connect de").cancel()
  assert.equal(Queue.connectKey(s.queue), "")
  assert.deepEqual(s.end("set protocol nordlynx").take(), ["set protocol nordlynx"])
})

test("Cancel on a connect from elsewhere asks for a disconnect; a second press asks again", () => {
  const s = service().cancel()
  assert.equal(Queue.pending(s.queue, "disconnect"), true)
  s.now += 3000
  s.cancel()
  assert.deepEqual(s.take(), ["disconnect", "disconnect signal 15", "disconnect"])
  // The one that was stopped ends in silence, the other counts.
  s.step({ end: 1, code: 15, out: "", err: "" })
  assert.equal(s.done.error, "")
  assert.equal(Queue.pending(s.queue, "disconnect"), true)
  s.step({ end: 2, code: 0, out: "You are disconnected from NordVPN.", err: "" })
  assert.equal(Queue.pending(s.queue, "disconnect"), false)
})

test("Disconnect during the panel's own connect cancels it, then disconnects", () => {
  const s = service().press("connect de").press("disconnect")
  assert.deepEqual(s.take(), ["connect de", "connect de signal 2"])
  s.press("disconnect")
  assert.deepEqual(s.end("connect de", 0, CANCELED).take(), ["disconnect"])
})

test("Disconnect waits for nothing else, and takes back a connect and a pause that wait", () => {
  const s = service().press("logout").press("connect de").press("pause 5m").press("disconnect")
  assert.deepEqual(s.take(), ["logout", "disconnect"])
  assert.deepEqual(s.end("disconnect").end("logout").take(), [])
})

test("Disconnect while a pause runs: both go to the daemon", () => {
  assert.deepEqual(service().press("pause 5m").press("disconnect").take(), ["pause 5m", "disconnect"])
})

// --- time limits -------------------------------------------------------------

test("the limit is longer than the 30 s in which the daemon ends a connect", () => {
  assert.ok(Queue.LIMIT_MS >= 40000)
  for (const line of ["connect de", "disconnect", "pause 5m", "set killswitch on", "logout"])
    assert.deepEqual(service().press(line).pass(39999).take(), [line])
})

test("a command over its limit is stopped, says so, and lets the next one start", () => {
  for (const line of ["disconnect", "pause 5m", "set defaults", "logout"]) {
    const s = service().press(line).press("connect de")
    s.take()
    assert.deepEqual(s.pass(40000).take(), [`${line} signal 15`])
    s.end(line, 15)
    assert.equal(s.done.error, "signin.timeout", line)
    assert.deepEqual(s.take(), ["connect de"])
  }
})

test("a setting that was stopped is read again: the daemon may have saved it", () => {
  const s = service().press("set killswitch on").pass(40000).end("set killswitch on", 15)
  assert.equal(s.done.rereadSettings, true)
})

test("a command that did its work as the limit came is no error", () => {
  const s = service().press("set killswitch on").pass(40000).end("set killswitch on", 0, "Kill Switch has been successfully set to 'enabled'.")
  assert.equal(s.done.error, "")
})

test("a connect over its limit gets SIGINT, which cancels it, and never starts again", () => {
  const s = service().press("connect de").pass(40000)
  assert.deepEqual(s.take(), ["connect de", "connect de signal 2"])
  s.end("connect de", 0, CANCELED)
  assert.deepEqual([s.done.landed, s.done.error], [false, "signin.timeout"])
  assert.deepEqual(s.pass(600000).take(), [])
})

test("a connect that does not listen to SIGINT gets SIGTERM, then SIGKILL", () => {
  const s = service().press("connect de").pass(39999)
  s.take()
  const sent = s.pass(11000).take().map(x => x.split(" ").pop())
  assert.equal(sent[0], "2")
  assert.deepEqual(sent.filter(x => x !== "2"), ["15", "9"])
  assert.deepEqual(sent.slice(-2), ["15", "9"])
})

test("a command that does not listen to SIGTERM gets SIGKILL", () => {
  assert.deepEqual(service().press("logout").pass(45000).take(), ["logout", "logout signal 15", "logout signal 9"])
})

test("a press can bring its own limit", () => {
  assert.deepEqual(service().press("disconnect", { limit: 1500 }).pass(1500).take(), ["disconnect", "disconnect signal 15"])
  assert.deepEqual(service().cancel({ limit: 1500 }).pass(1500).take(), ["disconnect", "disconnect signal 15"])
})

// --- the end of a command ------------------------------------------------------

test("a connect that is refused because another one runs is not a connect", () => {
  const s = service().press("connect de").end("connect de", 0, "Connecting to NordVPN is already in progress.")
  assert.deepEqual([s.done.landed, s.done.error], [false, "Connecting to NordVPN is already in progress."])
})

test("an error is the client's own words", () => {
  const s = service().press("set killswitch on").end("set killswitch on", 1, "Something went wrong.")
  assert.deepEqual([s.done.name, s.done.error, s.done.rereadSettings], ["killswitch", "Something went wrong.", true])
})

test("the end of a command that is not in the queue changes nothing", () => {
  const s = service().press("connect de").step({ end: 99, code: 0, out: "", err: "" })
  assert.equal(s.done, null)
  assert.equal(Queue.pending(s.queue, "connect"), true)
})

test("which commands change what the VPN does", () => {
  for (const args of [["connect"], ["connect", "de"], ["disconnect"], ["logout"], ["set", "defaults"], ["pause", "5m"]]) assert.equal(Queue.movesVpn(args), true, args.join(" "))
  for (const args of [["set", "protocol", "nordlynx"], ["set", "autoconnect", "on", "de"], ["set", "killswitch", "on"], ["set", "notify", "off"]]) assert.equal(Queue.movesVpn(args), false, args.join(" "))
})

test("a connect to a pair of Double VPN is one command from the press on, also while its server is chosen", () => {
  const s = service()
  const r = Queue.step(s.queue, { press: ["connect"], key: "p:SE:NL", pair: PAIR }, s.now)
  assert.deepEqual(r.start, [{ id: 1, args: ["connect"], key: "p:SE:NL", pair: PAIR, input: "" }])
  s.press("connect", { key: "p:SE:NL", pair: PAIR })
  assert.deepEqual([Queue.connectKey(s.queue), Queue.stopped(s.queue, 1)], ["p:SE:NL", false])
  assert.equal(s.press("connect pl").accepted, false)
  s.cancel()
  assert.deepEqual([s.take(), Queue.stopped(s.queue, 1)], [["connect", "connect signal 2"], true])
  s.end("connect", 1)
  assert.deepEqual([s.done.error, s.done.landed, s.queue.commands.length], ["", false, 0])
  assert.equal(Queue.stopped(s.queue, 1), true, "gone")
})

test("no server for a pair is an error of the connect, in the panel's words", () => {
  const s = service()
  s.press("connect", { key: "p:SE:NL", pair: PAIR })
  s.step({ end: 1, code: 1, out: "", err: "pair.none" })
  assert.deepEqual([s.done.error, s.done.landed], ["pair.none", false])
})

test("what would end the VPN waits for a connect, which the daemon may not know of yet; a setting does not", () => {
  for (const pair of [null, PAIR]) for (const line of ["logout", "set defaults", "pause 5m"]) {
    const s = service()
    s.press("connect", { pair })
    s.press(line)
    s.press("set killswitch on")
    assert.deepEqual(s.take(), line === "set defaults" ? ["connect"] : ["connect", "set killswitch on"], line)
    s.end("connect", 0, CONNECTED)
    assert.equal(s.take()[0], line)
  }
})

test("a logout or the defaults do not overtake a connect that waits for a new protocol", () => {
  for (const line of ["logout", "set defaults"]) {
    const s = service().press("set protocol openvpn_udp", { then }).press(line)
    assert.deepEqual(s.take(), ["set protocol openvpn_udp"], line)
    assert.deepEqual(s.end("set protocol openvpn_udp").take(), ["connect Double_VPN"], line)
    assert.deepEqual(s.end("connect Double_VPN", 0, CONNECTED).take(), [line])
    // Cancel takes the connect back, and nothing is left to wait for.
    const canceled = service().press("set protocol openvpn_udp", { then }).press(line).cancel()
    assert.deepEqual(canceled.end("set protocol openvpn_udp").take(), ["set protocol openvpn_udp", line])
  }
})

test("a new protocol, then the reconnect to a pair: what to choose the server by goes along", () => {
  const s = service()
  s.press("set protocol openvpn_udp", { then: { args: ["connect"], key: "p:SE:NL", pair: { ...PAIR, protocol: "openvpn_udp" } } })
  assert.equal(Queue.connectKey(s.queue), "p:SE:NL")
  const r = Queue.step(s.queue, { end: 1, code: 0, out: "", err: "" }, s.now)
  assert.deepEqual(r.start.map(x => x.pair), [{ ...PAIR, protocol: "openvpn_udp" }])
})
