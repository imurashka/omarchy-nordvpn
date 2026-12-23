// Tests for Pause.js. Run: node --test tests/
import { test } from "node:test"
import assert from "node:assert/strict"
import { load } from "./load.mjs"

const Pause = load("Pause.js")

const paused = left => ({ state: "paused", pauseLeft: left })
const last = paused(-1)
const [connected, connecting, off, silent] = ["connected", "connecting", "disconnected", "unknown"].map(state => ({ state, pauseLeft: -1 }))
const WISH = "wish"

// Whether the VPN failed to come back, after a list of [seconds, status or WISH].
function failed(...steps) {
  return steps.reduce((watch, [at, what]) => what === WISH ? Pause.wish(watch) : Pause.next(watch, what, at * 1000), Pause.none()).failed
}

test("a pause that ends without the VPN: at once, or after the daemon's try of 30 s", () => {
  assert.equal(failed([0, paused(2)], [1, paused(1)], [2, last], [3, off]), true)
  const tries = Array.from({ length: 30 }, (_, i) => [3 + i, connecting])
  assert.equal(failed([0, paused(1)], [1, last], ...tries, [33, off]), true)
  // The closed panel looks every 1.5 s then.
  assert.equal(failed([0, paused(2)], [1.5, last], [3, connecting], [4.5, connecting], [6, off]), true)
  // A poll that comes a little early.
  assert.equal(failed([0, paused(1)], [0.98, off]), true)
})

test("it stays so while the VPN is off, and ends with any other state", () => {
  const start = [[0, last], [1, off], [2, off], [600, off]]
  assert.equal(failed(...start), true)
  for (const state of [connecting, connected, paused(300)]) {
    assert.equal(failed(...start, [601, state]), false, state.state)
    assert.equal(failed(...start, [601, state], [602, off]), false, state.state + ", then off")
    assert.equal(failed(...start, [601, silent], [602, state]), false, "no answer, then " + state.state)
  }
})

test("a status with no answer does not end it", () => {
  assert.equal(failed([0, last], [1, off], [2, silent]), true)
  assert.equal(failed([0, last], [1, off], [2, silent], [3, silent], [4, off]), true)
  assert.equal(failed([0, last], [1, off], [2, silent], [3, WISH], [4, off]), false)
})

test("a pause that ends well is no error, nor is a disconnect after it", () => {
  assert.equal(failed([0, last], [1, connected]), false)
  assert.equal(failed([0, last], [1, connecting], [2, connected], [3, off]), false)
})

test("a pause ended before its time from elsewhere: a disconnect, a sign-out, a connect that fails, a quick restart", () => {
  assert.equal(failed([0, paused(120)], [1, off]), false)
  assert.equal(failed([0, paused(12)], [10, off]), false)
  assert.equal(failed([0, paused(120)], [1, connecting], [31, off]), false)
  assert.equal(failed([0, paused(120)], [1, connecting], [200, off]), false)
})

test("no answer ends the watch: a daemon that restarts forgets the pause", () => {
  assert.equal(failed([0, paused(3)], [1, silent], [5, off]), false)
  assert.equal(failed([0, last], [1, connecting], [2, silent], [3, off]), false)
  // Unless it is still paused afterwards.
  assert.equal(failed([0, paused(5)], [1, silent], [4, paused(1)], [5, last], [6, off]), true)
})

test("a look long after the end says nothing: the VPN may have come back meanwhile", () => {
  assert.equal(failed([0, paused(5)], [600, off]), false)
  assert.equal(failed([0, last], [1, connecting], [60, off]), false)
})

test("a computer that slept: the pause goes on after it, with the time it had", () => {
  assert.equal(failed([0, paused(100)], [3600, paused(99)], [3601, off]), false)
  assert.equal(failed([0, paused(2)], [3600, paused(1)], [3601, last], [3602, connected]), false)
})

test("the user ended the pause in the panel, in its last second too", () => {
  assert.equal(failed([0, last], [0.1, WISH], [0.2, off]), false)
  // An answer from before the disconnect comes after the press.
  assert.equal(failed([0, last], [0.1, WISH], [0.2, last], [1, off]), false)
  // Cancel during the daemon's try, and Resume now that fails with its own error.
  assert.equal(failed([0, last], [1, connecting], [2, WISH], [3, connecting], [30, off]), false)
  assert.equal(failed([0, paused(1)], [0.5, WISH], [1, connecting], [31, off]), false)
})

test("a press ends the error, and a wish without a pause does not hide the next one", () => {
  assert.equal(failed([0, last], [1, off], [2, WISH], [3, off]), false)
  assert.equal(failed([0, connected], [1, WISH], [2, connected], [3, last], [4, off]), true)
  assert.equal(failed([0, connected], [1, WISH], [2, last], [3, off]), true)
  // Nor does a wish for the pause before.
  assert.equal(failed([0, last], [0.1, WISH], [1, connected], [2, last], [3, off]), true)
})
