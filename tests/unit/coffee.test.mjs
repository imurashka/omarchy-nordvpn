// Tests for Coffee.js. Run: node --test tests/
import { test } from "node:test"
import assert from "node:assert/strict"
import { load } from "./load.mjs"

const Coffee = load("Coffee.js")

test("every cup is whole: SIZE rows of SIZE dots in every frame", () => {
  assert.ok(Coffee.CUPS.length > 1)
  for (const c of Coffee.CUPS) {
    assert.ok(c.fps > 0 && c.frames.length > 1, c.name)
    for (const f of c.frames) {
      assert.equal(f.length, Coffee.SIZE, c.name)
      for (const row of f) assert.match(row, new RegExp(`^[#+\\-.]{${Coffee.SIZE}}$`), c.name)
    }
  }
})

test("pick: one cup per minute, in turn, and its frame from the clock", () => {
  const n = Coffee.CUPS.length
  assert.equal(Coffee.pick(0).cup, Coffee.CUPS[0])
  assert.equal(Coffee.pick(59999).cup, Coffee.CUPS[0])
  assert.equal(Coffee.pick(60000).cup, Coffee.CUPS[1])
  assert.equal(Coffee.pick(60000 * n).cup, Coffee.CUPS[0])
  const c = Coffee.CUPS[0]
  assert.equal(Coffee.pick(0).frame, 0)
  assert.equal(Coffee.pick(1000 / c.fps).frame, 1)
  assert.equal(Coffee.pick(c.frames.length * 1000 / c.fps).frame, 0)
})

test("level: the brightness of each dot mark", () => {
  assert.deepEqual(["#", "+", "-", "."].map(Coffee.level), [1, 0.55, 0.25, 0])
})
