// Tests for tests/integration/cases.mjs: the IDs, and which cases a run has.
// Run: node --test tests/
import { test } from "node:test"
import assert from "node:assert/strict"
import { integrationCases, plan } from "../integration/cases.mjs"

test("the parts of a run have every case once", () => {
  const cases = integrationCases(["en", "de"])
  const ids = cases.filter(c => c.run && (c.language || "en") === "en").map(c => c.id)
  const parts = Array.from({ length: 12 }, (_, i) => plan(cases, `${i + 1}/12`, ["en"])[0].slice(1))
  assert.ok(ids.length > 400, ids.length + " cases")
  assert.deepEqual(plan(cases, "1/1", ["en"]), [["en", ...ids]])
  assert.deepEqual(parts.flat().sort(), [...ids].sort())
  assert.deepEqual(plan(cases, "1/1", ["en", "de"]).map(line => line[0]), ["en", "de"])
})

test("a plan has no language without a script, and no case for a person", () => {
  const cases = [{ id: "A-1", run() {} }, { id: "A-2", bar: "by hand" }, { id: "A-3", run() {}, language: "de" }]
  assert.deepEqual(plan(cases, "1/2", ["en"]), [["en", "A-1"]])
  assert.deepEqual(plan(cases, "2/2", ["en"]), [])
  assert.deepEqual(plan(cases, "1/1", ["en", "de"]), [["en", "A-1"], ["de", "A-3"]])
})

test("two scripts with one ID are no plan: the shell finds a case by its ID", () => {
  const cases = [{ id: "A-1", run() {} }, { id: "A-1", run() {}, language: "de" }]
  assert.throws(() => plan(cases, "1/1", ["en"]), /A-1/)
})

test("an ID names one case, or a script and its entry for the real bar", () => {
  for (const kind of ["run", "bar"]) {
    const ids = integrationCases(["en"]).filter(c => c[kind]).map(c => c.id)
    assert.deepEqual(ids.filter((id, i) => ids.indexOf(id) !== i), [], kind)
  }
})

test("a title is short enough to be read under a failure", () => {
  assert.deepEqual(integrationCases(["en"]).filter(c => c.run && c.title.length > 120).map(c => c.id), [])
})
