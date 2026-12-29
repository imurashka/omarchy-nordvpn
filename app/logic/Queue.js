.pragma library
.import "Cli.js" as Cli

// The `nordvpn` commands the user asks for: which one starts now, which one
// waits, what a press takes back, and when a command is stopped. Nothing here
// runs a process or reads a clock. Service.qml gives every event to step()
// and does what comes back; the views ask connectKey(), pending() and saving().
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

// A command: { id, name, args, key, pair, input, after, limit, since, canceled, timedOut, signal, signaledAt }
//   name       "connect", "disconnect", "pause", "logout", "defaults",
//              "protocol", "fwmark", "dns", "allowlist" or a switch of Cli.OPTIONS
//   args       the arguments after `nordvpn`
//   key        a connect's place (Catalog.targetKey)
//   pair       null, or for a connect to a pair of Double VPN what its server is
//              chosen by (Servers.js): that is a part of the command, before
//              `nordvpn` runs, so it can be cancelled and counts as connecting
//   input      what it reads if it asks a question, or ""
//   after      the id of the command it was pressed as one with, or 0: it runs
//              only when that one succeeded
//   since      when it started, or -1 while it waits
//   canceled   the user took it back
//   timedOut   it was stopped at its limit
//   signal     the last signal it got, at signaledAt
function none() {
  return { last: 0, commands: [] }
}

// One event. `now` is a clock in milliseconds that only goes forward.
//   { press: args, key, pair, input, then, connecting, limit }
//       the user asks for a command. `then`, { args, key, pair }, is a second one
//       of the same press: a new protocol, then the reconnect that applies
//       it. `connecting`: the last `nordvpn status` said Connecting. `limit`
//       replaces LIMIT_MS
//   { cancel: true, limit }        Cancel
//   { end: id, code, out, err }    a process ended
//   {}                             the time wakeAt() named has come
// Gives:
//   queue      the queue after it
//   accepted   false: this cannot be pressed now, and the panel shows it so
//   signal     [{ id, signal }] to send
//   start      [{ id, args, key, pair, input }] to start, `id` for the end event
//   done       what the ended command means (finish), or null
function step(queue, event, now) {
  var q = { last: queue.last, commands: queue.commands.map(copy) }
  var out = { queue: q, accepted: true, signal: [], start: [], done: null }
  if (event.press) out.accepted = press(q, event)
  else if (event.cancel) cancel(q, event)
  else if (event.end !== undefined) out.done = finish(q, event)
  q.commands.forEach(function(c) {
    var next = c.since < 0 ? null : nextSignal(c)
    if (!next || next.at > now) return
    if (!c.canceled) c.timedOut = true
    c.signal = next.signal
    c.signaledAt = now
    out.signal.push({ id: c.id, signal: c.signal })
  })
  q.commands.forEach(function(c, i) {
    if (c.since >= 0 || q.commands.slice(0, i).some(function(earlier) { return waitsFor(c, earlier) })) return
    c.since = now
    out.start.push({ id: c.id, args: c.args, key: c.key, pair: c.pair, input: c.input })
  })
  return out
}

// When step() wants its next {} event, or -1 while nothing runs.
function wakeAt(queue) {
  var at = -1
  queue.commands.forEach(function(c) {
    if (c.since < 0) return
    var next = nextSignal(c).at
    if (at < 0 || next < at) at = next
  })
  return at
}

// The place of the connect that runs or waits, or "".
function connectKey(queue) {
  var c = queue.commands.filter(function(c) { return c.name === "connect" })[0]
  return c ? c.key : ""
}

// Does a command of this name run or wait?
function pending(queue, name) {
  return queue.commands.some(function(c) { return c.name === name })
}

// Can this one not be pressed, because it is being saved? `name` is a
// setting, "defaults" or "logout". `set defaults` saves every setting.
function saving(queue, name) {
  return pending(queue, name) || (name !== "logout" && pending(queue, "defaults"))
}

// Has the user taken this command back, or is it over its limit?
function stopped(queue, id) {
  return !queue.commands.some(function(c) { return c.id === id && c.signal === 0 })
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
  q.commands.push({ id: q.last, name: name, args: args, key: more.key || "", pair: more.pair || null, input: more.input || "", after: after, limit: limit || LIMIT_MS,
    since: -1, canceled: false, timedOut: false, signal: 0, signaledAt: 0 })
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
  q.commands = q.commands.filter(function(c) { return c.since >= 0 || names.indexOf(c.name) === -1 })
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

// Does `later` start only after `earlier` has ended? A connect holds nothing
// back: the daemon takes or orders what comes while it runs. Only a
// disconnect follows the connect it has just cancelled, and it waits for
// nothing else, so Disconnect works while another command hangs. While the
// server of a pair is chosen the daemon knows of no connect yet, so a logout or
// Restore that would end it waits here, or the VPN would go up after it.
function waitsFor(later, earlier) {
  if (earlier.name === "connect") return later.name === "disconnect" || (earlier.pair !== null && touches(later).indexOf("vpn") !== -1)
  if (later.name === "disconnect") return false
  var both = touches(earlier)
  return touches(later).some(function(t) { return both.indexOf(t) !== -1 })
}

// The next signal of a command that runs: { at, signal }. SIGTERM ends a
// `nordvpn connect` but leaves the daemon connecting, so a connect gets
// SIGINT first, which cancels it.
function nextSignal(c) {
  if (c.signal === TERM || c.signal === KILL) return { at: c.signaledAt + GRACE_MS, signal: KILL }
  var limit = c.since + c.limit
  var first = c.canceled ? c.since : limit
  if (c.name !== "connect") return { at: first, signal: TERM }
  var again = c.signal === INT ? c.signaledAt + AGAIN_MS : first
  return again < limit + GRACE_MS ? { at: again, signal: INT } : { at: limit + GRACE_MS, signal: TERM }
}

// A process ended: { name, key, args } and what Cli.actionResult says of it, or
// null for an id that is not in the queue. What the user took back is no
// error. A command stopped at its limit says that NordVPN did not answer;
// the daemon may still carry it out, so the settings are read again as after
// any other end. After an error the second command of the same press goes: a
// refused protocol must not cost a reconnect.
function finish(q, event) {
  var c = q.commands.filter(function(c) { return c.id === event.end })[0]
  if (!c) return null
  q.commands = q.commands.filter(function(o) { return o !== c })
  var done = Cli.actionResult(c.args, event.code, event.out, event.err)
  done.name = c.name
  done.key = c.key
  done.args = c.args
  if (c.canceled) done.error = ""
  else if (c.timedOut && (c.name === "connect" ? !done.landed : event.code !== 0)) done.error = "signin.timeout"
  if (done.error !== "") q.commands = q.commands.filter(function(o) { return o.after !== c.id })
  return done
}
