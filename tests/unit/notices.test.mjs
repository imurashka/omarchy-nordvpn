// Tests for Notices.js. Run: node --test tests/
import { test } from "node:test"
import assert from "node:assert/strict"
import { load } from "./load.mjs"

const Notices = load("Notices.js")

const tunnel = (server, uptime) => ({ state: "connected", server, uptime })
const [paused, off, silent, connecting] = ["paused", "disconnected", "unknown", "connecting"].map(state => ({ state, server: "", uptime: -1 }))
const WARSAW = tunnel("Poland #282", 100)
const BERLIN = tunnel("Germany #1234", 5)

// Whatever is said, in the order of the table below.
const NAMES = ["error", "reconnect", "routing", "restart", "subnet", "token"]
const said = notices => NAMES.filter(name => notices[name]).join(" ")

// The notices after a list of [event, what].
const after = (...events) => events.reduce((notices, [event, what]) => Notices.next(notices, event, what), Notices.none())

const status = (status, more) => ["status", { status, again: false, open: true, ...more }]
// The end of a command (Queue.finish), with what the client said of it, while the VPN is up and the panel open.
const ended = (command, said, more) => ["ended", {
  done: { name: command.split(" ")[0], args: ["set", ...command.split(" ")], error: "", changed: true, needsReconnect: false, needsRestart: false, largeSubnet: false, tokenStillValid: false, ...said },
  state: "connected", connects: false, open: true, ...more
}]
const FAILS = ended("connect", { error: "No." })
const RECONNECT = ended("post-quantum on", { needsReconnect: true })
const ROUTING = ended("routing on")
const RESTART = ended("fwmark 0x77", { needsRestart: true })
const SUBNET = ended("allowlist", { largeSubnet: true })
const LOGOUT = ended("logout", { tokenStillValid: true })
const ALL = [FAILS, RECONNECT, ROUTING, RESTART, SUBNET, LOGOUT]

test("which notice outlives what", () => {
  const all = "error reconnect routing restart subnet token"
  for (const [what, open, event, left] of [
    ["the next press, or Cancel",               true,  ["pressed"],                     "token"],
    ["the close of the last open panel",        true,  ["closed"],                      ""],
    ["another screen",                          true,  ["screen"],                      "reconnect routing restart subnet token"],
    ["a login that starts",                     true,  ["login"],                       "reconnect routing restart subnet"],
    ["logged in",                               true,  ["loggedIn"],                    "reconnect routing restart subnet token"],
    ["NordVPN's service is down",               true,  ["down"],                        "error reconnect routing subnet token"],
    ["the same tunnel, a poll later",           true,  status(tunnel("Poland #282", 101)), all],
    ["another server",                          true,  status(BERLIN),                  "error restart subnet token"],
    ["another server, not seen by a panel yet", false, status(BERLIN),                  "restart subnet token"],
    ["the same server, connected again",        true,  status(tunnel("Poland #282", 0)), "error restart subnet token"],
    ["disconnected",                            true,  status(off),                     "error restart subnet token"],
    ["paused",                                  true,  status(paused),                  "error restart subnet token"],
    ["no answer",                               false, status(silent),                  all],
    ["the settings are read",                   true,  ["settings", { mark: "0x1" }],   all],
    ...NAMES.map(name => ["the x of " + name,   true,  ["dismissed", { name }],         all.split(" ").filter(other => other !== name).join(" ")])
  ]) assert.equal(said(after(...ALL, status(WARSAW, { open }), event)), left, what)
})

test("what a command leaves behind", () => {
  for (const [what, event, left] of [
    ["it worked", ended("connect"), ""],
    ["it failed", FAILS, "error"],
    ["NordVPN asks for a reconnect", RECONNECT, "reconnect"],
    ["and one is on its way", ended("post-quantum on", { needsReconnect: true }, { connects: true }), ""],
    // Of a paused VPN only NordVPN's app says it.
    ["post-quantum in a pause", ended("post-quantum on", {}, { state: "paused" }), "reconnect"],
    ["it was on already", ended("post-quantum on", { changed: false }, { state: "paused" }), ""],
    ["another setting in a pause", ended("ech on", {}, { state: "paused" }), ""],
    ["routing on", ROUTING, "routing"],
    ["and a reconnect is on its way", ended("routing on", {}, { connects: true }), ""],
    ["routing off", ended("routing off"), ""],
    ["routing on, as it was", ended("routing on", { changed: false }), ""],
    ["routing on with no VPN", ended("routing on", {}, { state: "disconnected" }), ""],
    ["routing on in a pause", ended("routing on", {}, { state: "paused" }), ""],
    ["a new firewall mark", RESTART, "restart"],
    ["a large subnet", SUBNET, "subnet"],
    ["a logout, and the token still works", LOGOUT, "token"],
    ["a logout after a login in the browser", ended("logout"), ""],
    // It would show days later. What was saved after the close shows at the next opening.
    ["a logout after the panel closed", ended("logout", { tokenStillValid: true }, { open: false }), ""],
    ["a reconnect to do, a restart to do, after the panel closed", ended("post-quantum on", { needsReconnect: true, needsRestart: true }, { open: false }), "reconnect restart"]
  ]) assert.equal(said(after(event)), left, what)
  assert.equal(after(FAILS).of, "connect")
  // The next command that works takes no error of another one away.
  assert.equal(after(FAILS, ended("tray on")).error, "No.")
})

test("a change that the command itself made is not a new one", () => {
  const closed = { open: false }
  // Connected to Warsaw, then a switch to Berlin fails and leaves the VPN off.
  const failed = [status(WARSAW, closed), FAILS, status(off, closed)]
  assert.equal(said(after(...failed)), "error")
  assert.equal(said(after(...failed, status(off, closed))), "error")
  assert.equal(said(after(...failed, status(BERLIN, closed))), "")
  // The first status began before the end of the command, so the one after it counts.
  assert.equal(said(after(status(WARSAW, closed), FAILS, status(WARSAW, { again: true, open: false }), status(off, closed))), "error")
  // One with no answer is not the first one either.
  assert.equal(said(after(status(WARSAW, closed), FAILS, status(silent, closed), status(off, closed))), "error")
  assert.equal(said(after(...failed, status(silent, closed), status(BERLIN, closed))), "")
  // Refused, since a connect from elsewhere runs. That one lands, or it does not.
  const refused = [status(off, closed), FAILS, status(connecting, closed)]
  assert.equal(said(after(...refused, status(BERLIN, closed))), "")
  assert.equal(said(after(...refused, status(off, closed))), "error")
  // A panel that is open keeps the error, and any panel the note: that connect can be older than the setting.
  assert.equal(said(after(RECONNECT, FAILS, status(connecting), status(BERLIN))), "error reconnect")
  assert.equal(said(after(RECONNECT, FAILS, status(connecting, closed), status(BERLIN, closed))), "reconnect")
  // The panel opened, and the status of the opening brings the change.
  assert.equal(said(after(...failed, status(BERLIN))), "")
  // The x of an error does not make the next change the first one for a note under it.
  assert.equal(said(after(RECONNECT, FAILS, status(WARSAW), ["dismissed", { name: "error" }], status(BERLIN))), "")
})

test("Restore asks for a restart when it puts back another firewall mark", () => {
  const restore = ["restoring", { mark: "0x77" }], done = ended("defaults"), read = mark => ["settings", { mark }]
  assert.equal(said(after(restore, done, read("0xe1f1"))), "restart")
  assert.equal(said(after(restore, done, read("0x77"))), "")
  // Only by the first settings after it, not by those of a poll before its end.
  assert.equal(said(after(restore, read("0xe1f1"), done)), "")
  assert.equal(said(after(restore, read("0xe1f1"), done, read("0xe1f1"))), "restart")
  assert.equal(said(after(restore, done, read("0x77"), read("0xe1f1"))), "")
  assert.equal(said(after(restore, done, read("0xe1f1"), ["pressed"], read("0xe1f1"))), "")
  assert.equal(said(after(restore, ended("defaults", { error: "No." }), read("0xe1f1"))), "error")
})

test("a pause that ended without the VPN is a connect that failed, until the VPN is not off any more", () => {
  const [failed, over] = [true, false].map(failed => ["pause", { failed }])
  const notices = after(failed)
  assert.deepEqual([notices.error, notices.of], ["pause.failed", "connect"])
  assert.equal(said(after(failed, over)), "")
  assert.equal(said(after(failed, FAILS, over)), "error")
  // The status that shows the end of the pause comes first.
  assert.equal(said(after(status(paused, { open: false }), status(off, { open: false }), failed, status(off, { open: false }))), "error")
})

test("a login that did not work", () => {
  assert.equal(after(["notLoggedIn", { error: "signin.notSecret" }]).error, "signin.notSecret")
  assert.equal(said(after(LOGOUT, ["login"], ["notLoggedIn", { error: "No." }])), "error")
})
