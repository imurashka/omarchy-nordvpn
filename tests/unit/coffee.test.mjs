// Tests for Coffee.js. Run: node --test tests/
import { test } from "node:test"
import assert from "node:assert/strict"
import { load } from "./load.mjs"

const Coffee = load("Coffee.js")

test("every cup is whole: SIZE rows, each with the same number of frames of SIZE dots", () => {
  assert.ok(Coffee.CUPS.length > 1)
  Coffee.CUPS.forEach((c, i) => {
    assert.ok(c.fps > 0, `cup ${i}`)
    assert.equal(c.rows.length, Coffee.SIZE, `cup ${i}`)
    assert.equal(new Set(c.rows.map(row => row.length)).size, 1, `cup ${i}`)
    for (const row of c.rows) assert.match(row, new RegExp(`^[#+\\-.]{${Coffee.SIZE}}( [#+\\-.]{${Coffee.SIZE}})+$`), `cup ${i}`)
  })
})

test("pick: one cup per minute, in turn, and its frame from the clock", () => {
  const n = Coffee.CUPS.length
  assert.equal(Coffee.pick(0).cup, Coffee.CUPS[0])
  assert.equal(Coffee.pick(59999).cup, Coffee.CUPS[0])
  assert.equal(Coffee.pick(60000).cup, Coffee.CUPS[1])
  assert.equal(Coffee.pick(60000 * n).cup, Coffee.CUPS[0])
  const c = Coffee.CUPS[0]
  const frames = (c.rows[0].length + 1) / (Coffee.SIZE + 1)
  assert.equal(Coffee.pick(0).left, 0)
  assert.equal(Coffee.pick(1000 / c.fps).left, Coffee.SIZE + 1)
  assert.equal(Coffee.pick(frames * 1000 / c.fps).left, 0)
})

test("level: the brightness of each dot mark", () => {
  assert.deepEqual(["#", "+", "-", "."].map(Coffee.level), [1, 0.55, 0.25, 0])
})
