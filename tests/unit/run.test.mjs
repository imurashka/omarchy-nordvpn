// What tests/integration/run.sh counts on: how many cases a run must have, and
// that the shell which runs them knows every case file.
// Run: node --test tests/
import { test } from "node:test"
import assert from "node:assert/strict"
import { readdirSync, readFileSync } from "node:fs"
import { countPart, integrationCases } from "../integration/cases.mjs"

const dir = new URL("../integration/", import.meta.url)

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

test("shell.qml runs every case file", () => {
  const shell = readFileSync(new URL("shell.qml", dir), "utf8")
  const files = readdirSync(dir).filter(f => f.endsWith(".js") && f !== "common.js")
  const left = files.filter(f => {
    const name = new RegExp(`import "${f}" as (\\w+)`).exec(shell)?.[1]
    const more = /^function languageCases/m.test(readFileSync(new URL(f, dir), "utf8"))
    return !name || !shell.includes(`${name}.cases`) || (more && !shell.includes(`${name}.languageCases(language)`))
  })
  assert.deepEqual(left, [])
})
