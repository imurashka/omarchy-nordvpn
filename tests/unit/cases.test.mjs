// Tests for tests/integration/cases.mjs: the IDs, and how many cases a run must have.
// Run: node --test tests/
import { test } from "node:test"
import assert from "node:assert/strict"
import { countPart, integrationCases } from "../integration/cases.mjs"

test("the parts of a run have every case once", () => {
  const cases = integrationCases(["en", "de"])
  const all = cases.filter(c => c.run && (c.language || "en") === "en").length
  const parts = Array.from({ length: 12 }, (_, i) => countPart(cases, `${i + 1}/12`, ["en"]))
  assert.ok(all > 400, all + " cases")
  assert.equal(countPart(cases, "1/1", ["en"]), all)
  assert.equal(parts.reduce((a, b) => a + b), all)
  assert.ok(countPart(cases, "1/1", ["en", "de"]) > all)
})

test("a part can have no case, and a case for a person is none", () => {
  const cases = [{ id: "A-1", run() {} }, { id: "A-2", bar: "by hand" }, { id: "A-3", run() {}, language: "de" }]
  assert.deepEqual([countPart(cases, "1/2", ["en"]), countPart(cases, "2/2", ["en"]), countPart(cases, "1/1", ["en", "de"])], [1, 0, 2])
})

test("an ID names one case, or a script and its entry for the real bar", () => {
  for (const kind of ["run", "bar"]) {
    const ids = integrationCases(["en"]).filter(c => c[kind]).map(c => c.id)
    assert.deepEqual(ids.filter((id, i) => ids.indexOf(id) !== i), [], kind)
  }
})
