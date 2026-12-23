// Tests for Answer.js. Run: node --test tests/
import { test } from "node:test"
import assert from "node:assert/strict"
import { load } from "./load.mjs"
import { connectedText } from "./fixtures.mjs"

const Answer = load("Answer.js")

const good = { code: 0, out: connectedText }
const off = { code: 0, out: "Status: Disconnected\n" }
const denied = { code: 1, out: "Permission denied. Please grant necessary permissions before using the application\n" }
const stopped = { code: 1, out: "Couldn't find /run/nordvpn/nordvpnd.sock.\nThe NordVPN background service isn't running.\n" }
const unreached = { code: 1, out: "We couldn't reach System Daemon.\n" }
const cutOff = { code: 1, out: "Error reading from server: EOF.\n" }
const late = { code: 15, out: "", late: true }

// The problems after each read, from the start; a read is [milliseconds, read].
function problems(...reads) {
  let answer = Answer.none()
  return reads.map(([now, read]) => {
    answer = Answer.next(answer, read, now)
    assert.equal(answer.status.known, answer.problem === "", "a state with a problem")
    return answer.problem
  })
}

test("no answer yet: starting, and the state is unknown", () => {
  assert.deepEqual([Answer.none().problem, Answer.none().status.state], ["starting", "unknown"])
})

test("one status that fails or takes too long: silent; the next answer ends it", () => {
  for (const bad of [late, unreached, cutOff, { code: 0, out: "" }, { code: 0, out: "Status: Reconnecting\n" }, { code: 127, out: "" }])
    assert.deepEqual(problems([0, good], [1000, bad], [2000, bad], [3000, good]), ["", "silent", "silent", ""], JSON.stringify(bad))
  assert.deepEqual(problems([0, late]), ["silent"])
})

test("a status stopped at its limit is no answer, whatever it had printed", () => {
  assert.deepEqual(problems([0, { ...good, late: true }], [1, { ...stopped, late: true }]), ["silent", "silent"])
})

test("the service is not running: at once", () => {
  assert.deepEqual(problems([0, stopped], [1000, good], [2000, stopped]), ["daemon", "", "daemon"])
})

test("Permission denied is believed when it lasts: a service that stops says it too, for 0.7 s", () => {
  assert.deepEqual(problems([0, good], [1000, denied], [1700, denied], [2000, good]), ["", "silent", "silent", ""])
  assert.deepEqual(problems([0, good], [1000, denied], [2000, denied], [3000, denied]), ["", "silent", "access", "access"])
  // Two of them with something else between are not one long one.
  assert.deepEqual(problems([0, denied], [100, stopped], [1000, denied]), ["starting", "daemon", "daemon"])
  // From the start there is no "does not answer" in between.
  assert.deepEqual(problems([0, denied], [1000, denied]), ["starting", "access"])
})

test("asks again soon after news, and while not sure; then as always", () => {
  let answer = Answer.none()
  const soon = (now, read) => (answer = Answer.next(answer, read, now)).soon
  assert.deepEqual([soon(0, good), soon(1, good)], [true, false])
  assert.deepEqual([soon(1000, late), soon(8000, late), soon(9000, good), soon(9100, good)], [true, false, true, false])
  assert.deepEqual([soon(9200, off), soon(9300, off), soon(9400, good), soon(9500, good)], [true, false, true, false])
  assert.deepEqual([soon(10000, denied), soon(10100, denied), soon(11000, denied), soon(12000, denied)], [true, true, true, false])
})

test("another tunnel, or another state, than in the status before", () => {
  const up = (server, uptime) => ({ state: "connected", server, uptime })
  const state = name => ({ state: name, server: "", uptime: -1 })
  const changed = (before, after) => Answer.changed(before, after)
  assert.equal(changed(up("Poland #282", 100), up("Poland #282", 101)), false)
  assert.equal(changed(up("Poland #282", 100), up("Poland #282", 100)), false)
  assert.equal(changed(up("Poland #282", 100), up("Germany #1234", 101)), true, "another server")
  assert.equal(changed(up("Poland #282", 100), up("Poland #282", 0)), true, "the same server again")
  assert.equal(changed(up("Poland #282", 100), state("connecting")), true)
  assert.equal(changed(state("connecting"), up("Germany #1234", 0)), false, "the end of a connect that was seen")
  assert.equal(changed(state("disconnected"), up("Germany #1234", 0)), true, "a connect that was not seen")
  assert.equal(changed(state("paused"), state("paused")), false)
  assert.equal(changed(up("Poland #282", 100), state("unknown")), true)
})
