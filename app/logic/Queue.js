.pragma library
.import "Cli.js" as Cli

// The `nordvpn` commands the user asks for, each from the press until the panel
// can see its result: which one starts now, which one waits, what a press takes
// back, and when a command is stopped. Nothing here runs a process or reads a
// clock: Service.qml gives every event to step() and does what comes back.
//
// NordVPN's daemon puts the calls it gets in order, and NordVPN's app sends
// each press at once. So does the queue: commands run side by side, and one
// waits only where the order of the presses matters (waitsFor).
//
// Not here: the reads (`status`, `settings`, ...) and `login`, which has a
// screen of its own and is read line by line (Service.qml).

// The daemon ends a connect by itself after 30 s, and until then most other
// commands wait for it (docs/nordvpn-cli.md, "When two commands meet"). A
// command that is over this limit has no answer to wait for.
var LIMIT_MS = 40000
// A SIGINT in the first 0.1 s of a connect can be lost: it is sent again
// until the command ends.
var AGAIN_MS = 200
// How long a command has after the signal that should end it.
var GRACE_MS = 5000

var INT = 2
var KILL = 9
var TERM = 15

// A command: { id, name, args, input, key, needs, want, phase, after, limit, since, canceled, timedOut, signal, signaledAt }
//   name       "connect", "disconnect", "pause", "logout", "defaults",
//              "protocol", "fwmark", "dns", "allowlist" or a switch of Cli.OPTIONS
//   args       the arguments after `nordvpn`
//   input      what it reads if it asks a question, or ""
//   key        a connect's place (Catalog.targetKey)
//   needs      what must be read before `args` are whole, or "": "server", the server
//              of a pair of Double VPN, or "settings", for a change of a list of the
//              user's own. Until then `args` have only what names the command
//   want       what the rest is made from: the pair, or { list, change }
//   phase      "waits" for an earlier command, "prepares" (what it needs is being
//              read), "runs", or "ended": no read has shown yet what it did
//   after      the id of the command it was pressed as one with, or 0: it runs
//              only when that one succeeded
//   since      when it began to prepare or to run
//   canceled   the user took it back
//   timedOut   it was stopped at its limit
//   signal     the last signal it got, at signaledAt
function none() {
  return { last: 0, commands: [] }
}

// One event. `now` is a clock in milliseconds that only goes forward.
//   { press: args, key, needs, want, then, connecting, limit }
//       the user asks for a command. `then`, { args, key, needs, want }, is a
//       second one of the same press: a new protocol, then the reconnect that
//       applies it. `connecting`: the last `nordvpn status` said Connecting.
//       `limit` replaces LIMIT_MS
//   { cancel: true, limit }        Cancel
//   { prepared: id, args, error }  the server that a command needs is chosen, or not
//   { end: id, code, out, err }    a process ended
//   { read: "status" }             a status that is not Connecting
//   { read: "settings", settings } the settings, or null when they cannot be read.
//                                  Not by a read that began before the last press or end
//   {}                             the time wakeAt() named has come
// Gives:
//   queue      the queue after it
//   accepted   false: this cannot be pressed now, and the panel shows it so
//   signal     [{ id, signal }] to send
//   prepare    [{ id, needs, want, key }] whose needs to read
//   start      [{ id, args, input }] to start, `id` for the end event
//   done       what each command that ended means (finish)
function step(queue, event, now) {
  var q = { last: queue.last, commands: queue.commands.map(copy) }
  var out = { queue: q, accepted: true, signal: [], prepare: [], start: [], done: [] }
  if (event.press) out.accepted = press(q, event)
  else if (event.cancel) cancel(q, event)
  else if (event.prepared !== undefined) prepared(q, out, event.prepared, event)
  else if (event.end !== undefined) finish(q, out, event.end, event)
  else if (event.read) read(q, out, event)
  q.commands.forEach(function(c) {
    var next = isLive(c) ? nextSignal(c) : null
    if (!next || next.at > now) return
    if (!c.canceled) c.timedOut = true
    c.signal = next.signal
    c.signaledAt = now
    out.signal.push({ id: c.id, signal: c.signal })
  })
  q.commands.forEach(function(c, i) {
    if (c.phase !== "waits" || q.commands.slice(0, i).some(function(earlier) { return waitsFor(c, earlier) })) return
    c.since = now
    c.phase = c.needs !== "" ? "prepares" : "runs"
    if (c.needs !== "") out.prepare.push({ id: c.id, needs: c.needs, want: c.want, key: c.key })
    else out.start.push({ id: c.id, args: c.args, input: c.input })
  })
  return out
}

// When step() wants its next {} event, or -1 while nothing runs.
function wakeAt(queue) {
  var at = -1
  queue.commands.forEach(function(c) {
    if (!isLive(c)) return
    var next = nextSignal(c).at
    if (at < 0 || next < at) at = next
  })
  return at
}

// Is a command of this name in the queue, also one whose result the panel
// cannot see yet?
function holds(queue, name) {
  return queue.commands.some(function(c) { return c.name === name })
}

// Has a command of this name not ended yet? Without a name: has any?
function pending(queue, name) {
  return queue.commands.some(function(c) { return c.phase !== "ended" && (!name || c.name === name) })
}

// The place of the last connect in the queue, or "".
function connectKey(queue) {
  var c = queue.commands.filter(function(c) { return c.name === "connect" }).pop()
  return c ? c.key : ""
}

// Can this one not be pressed, because it is being saved? `name` is a
// setting, "defaults" or "logout". `set defaults` saves every setting.
function saving(queue, name) {
  return holds(queue, name) || (name !== "logout" && holds(queue, "defaults"))
}

// Does this command change what the VPN does, so that a pause ends with it?
function movesVpn(args) {
  return touches({ name: args[0] === "set" ? args[1] : args[0], args: args }).indexOf("vpn") !== -1
}

// --- behind step() -------------------------------------------------------

function copy(c) {
  var out = {}
  for (var k in c) out[k] = c[k]
  return out
}

function press(q, event) {
  var args = event.press
  var name = args[0] === "set" ? args[1] : args[0]
  // While it connects NordVPN takes no second connect and its app greys out
  // the protocol.
  if ((name === "connect" || name === "protocol") && (event.connecting || pending(q, "connect"))) return false
  if ((args[0] === "set" || name === "logout" || name === "allowlist") && saving(q, name)) return false
  if (name === "disconnect") takeBack(q, ["connect", "pause", "disconnect"])
  add(q, name, args, event, 0, event.limit)
  if (event.then) add(q, event.then.args[0], event.then.args, event.then, q.last, event.limit)
  return true
}

function add(q, name, args, more, after, limit) {
  q.last += 1
  q.commands.push({ id: q.last, name: name, args: args, input: "", key: more.key || "", needs: more.needs || "", want: more.want || null, phase: "waits",
    after: after, limit: limit || LIMIT_MS, since: 0, canceled: false, timedOut: false, signal: 0, signaledAt: 0 })
}

// Only the command that started a connect can cancel it. For a connect from a
// terminal or by auto-connect there is `disconnect`, which waits for its end.
function cancel(q, event) {
  if (pending(q, "connect")) takeBack(q, ["connect"])
  else press(q, { press: ["disconnect"], limit: event.limit })
}

// A command that waits here goes; one that runs is stopped. A pause that runs
// is left alone: the disconnect after it ends the pause. A second Disconnect
// replaces the first, which may hang.
function takeBack(q, names) {
  q.commands = q.commands.filter(function(c) { return c.phase !== "waits" || names.indexOf(c.name) === -1 })
  q.commands.forEach(function(c) { if (c.name !== "pause" && names.indexOf(c.name) !== -1) c.canceled = true })
}

// Settings the daemon checks against each other. A connect uses the protocol,
// post-quantum encryption and ECH as they are when it starts.
var CHECKED_TOGETHER = ["protocol", "post-quantum", "autoconnect", "ech"]

function touches(c) {
  if (c.name === "connect") return ["vpn", "protocol"]
  if (c.name === "defaults") return ["vpn", "protocol"].concat(Object.keys(Cli.OPTIONS), "fwmark", "dns", "allowlist")
  // LAN discovery deletes private subnets, and refuses them while it is on.
  if (c.name === "allowlist" || c.name === "lan-discovery") return ["allowlist", "lan-discovery"]
  if (c.args[0] !== "set") return ["vpn"]
  // Each of the two is refused by what the other is.
  if (c.name === "firewall") return ["firewall", "killswitch"]
  // Each of the two turns the other off.
  if (c.name === "dns" || c.name === "protection") return ["dns", "protection"]
  return CHECKED_TOGETHER.indexOf(c.name) !== -1 ? ["protocol"] : [c.name]
}

// Does `later` start only after `earlier` has ended? Behind a connect waits only
// what would end its VPN. The daemon puts that after a connect that runs, but it
// does not know of one that still waits here, or whose server is being chosen,
// and the VPN would go up after the logout. A disconnect waits for nothing else,
// so Disconnect works while another command hangs.
function waitsFor(later, earlier) {
  if (earlier.phase === "ended") return false
  if (earlier.name === "connect") return touches(later).indexOf("vpn") !== -1
  if (later.name === "disconnect") return false
  var both = touches(earlier)
  return touches(later).some(function(t) { return both.indexOf(t) !== -1 })
}

// Is something under way for this command, which a signal can stop?
function isLive(c) { return c.phase === "prepares" || c.phase === "runs" }

// The next signal of a live command: { at, signal }. SIGTERM ends a
// `nordvpn connect` but leaves the daemon connecting, so a connect gets
// SIGINT first, which cancels it. Not while its server is chosen, by a curl:
// Omarchy starts its shell in the background of a script, where SIGINT is
// ignored, and so by curl. `nordvpn` listens for it by itself.
function nextSignal(c) {
  if (c.signal === TERM || c.signal === KILL) return { at: c.signaledAt + GRACE_MS, signal: KILL }
  var limit = c.since + c.limit
  var first = c.canceled ? c.since : limit
  if (c.name !== "connect" || c.phase === "prepares") return { at: first, signal: TERM }
  var again = c.signal === INT ? c.signaledAt + AGAIN_MS : first
  return again < limit + GRACE_MS ? { at: again, signal: INT } : { at: limit + GRACE_MS, signal: TERM }
}

// What a command needs was read. { args, input } make it whole, and it starts.
// { error } ends it. With neither there is nothing to do: it goes with no word.
function prepared(q, out, id, what) {
  var c = q.commands.filter(function(c) { return c.id === id })[0]
  if (!c) return
  if (c.signal !== 0 || what.error) finish(q, out, id, { code: 1, out: "", err: what.error || "" })
  else if (!what.args) q.commands = q.commands.filter(function(o) { return o !== c })
  else {
    c.args = what.args
    c.input = what.input || ""
    c.needs = ""
    c.phase = "waits"
  }
}

// The commands that ended go: the panel shows now what they did. After a read
// that failed it still shows how it was before them.
function read(q, out, event) {
  if (event.settings !== null) q.commands = q.commands.filter(function(c) { return c.phase !== "ended" || (c.name === "connect" ? "status" : "settings") !== event.read })
  if (event.read !== "settings") return
  q.commands.filter(function(c) { return c.phase === "prepares" && c.needs === "settings" })
    .forEach(function(c) { prepared(q, out, c.id, Cli.changeCommand(event.settings, c.want.list, c.want.change)) })
}

// A live command ended: { name, key, args } and what Cli.actionResult says of
// it go to out.done. What the user took back is no error. A command stopped at
// its limit says that NordVPN did not answer; the daemon may still carry it
// out, so the settings are read again as after any other end. After an error
// the second command of the same press goes: a refused protocol must not cost
// a reconnect. One with a result that a read must show stays until then.
function finish(q, out, id, event) {
  var c = q.commands.filter(function(c) { return c.id === id && isLive(c) })[0]
  if (!c) return
  var done = Cli.actionResult(c.args, event.code, event.out, event.err)
  done.name = c.name
  done.key = c.key
  done.args = c.args
  if (c.canceled) done.error = ""
  else if (c.timedOut && (c.name === "connect" ? !done.landed : event.code !== 0)) done.error = "signin.timeout"
  if (done.error !== "") q.commands = q.commands.filter(function(o) { return o.after !== c.id })
  // Nothing ran, so there is nothing new to read.
  if (c.phase === "prepares") done.rereadSettings = false
  if (done.landed || done.rereadSettings) c.phase = "ended"
  else q.commands = q.commands.filter(function(o) { return o !== c })
  out.done.push(done)
}
