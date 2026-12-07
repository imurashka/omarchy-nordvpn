// Tests for KeyLayouts.js. Run: node --test tests/
import { test } from "node:test"
import assert from "node:assert/strict"
import { load } from "./load.mjs"

const KeyLayouts = load("KeyLayouts.js")

// A piece of us,ru as layout_keys.py prints it: a position per key.
const usRu = [["g", "G", "e", "E", "r", "R", "q"], ["п", "П", "у", "У", "к", "К", "й"]]

test("retypes a query typed on the wrong layout, both ways", () => {
  assert.deepEqual(KeyLayouts.retypings("пук", usRu), ["ger"])
  assert.deepEqual(KeyLayouts.retypings("Ger", usRu), ["Пук"])
  assert.deepEqual(KeyLayouts.retypings("п у", usRu), ["g e"])
})

test("leaves what no single layout types, and bad reader output", () => {
  assert.deepEqual(KeyLayouts.retypings("gу", usRu), [])
  assert.deepEqual(KeyLayouts.retypings("x", usRu), [])
  assert.deepEqual(KeyLayouts.retypings("ger", []), [])
  assert.deepEqual(KeyLayouts.retypings("ger", null), [])
  assert.deepEqual(KeyLayouts.retypings("ger", "junk"), [])
  assert.deepEqual(KeyLayouts.retypings("  ", usRu), [])
})

test("a character outside the basic Unicode range uses one key", () => {
  assert.deepEqual(KeyLayouts.retypings("😀у", [["g", "e"], ["😀", "у"]]), ["ge"])
})

test("a character on two keys uses the first key", () => {
  assert.deepEqual(KeyLayouts.retypings("aa", [["a", "a"], ["x", "y"]]), ["xx"])
})

test("a missing key on the other layout keeps the original character", () => {
  assert.deepEqual(KeyLayouts.retypings("ger", [["g", "e", "r"], ["п", "", "к"]]), ["пeк"])
})

test("retyped queries are unique and follow the layout order", () => {
  assert.deepEqual(KeyLayouts.retypings("ab", [
    ["a", "b"], ["x", "y"], ["x", "z"], ["x", "y"], ["a", "b"]
  ]), ["xy", "xz"])
})
