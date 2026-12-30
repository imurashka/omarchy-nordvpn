import assert from "node:assert/strict"
import { execFileSync } from "node:child_process"
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { test } from "node:test"
import { fileURLToPath } from "node:url"
import { featureColumns, featureCounts, featureShare, parseFeatures, splitColumns } from "../../.github/ci/features-card.mjs"
import { shortCount } from "../../.github/ci/preview-card.mjs"
import { shareColor } from "../../.github/ci/stats-card.mjs"

test("NordVPN features read the areas and the status column of their tables", () => {
  const md = `# NordVPN features

Intro with a | pipe | Yes | row outside any area.

## Connecting

| Feature | Command | Status | Notes |
|---|---|---|---|
| Connect | \`nordvpn connect\` | Yes | |
| Status | \`nordvpn status\` | Partly | Leaves out the hostname |
| Server | \`nordvpn connect <server>\` | Not yet | [#57](https://example.com/57) |
| Odd | \`nordvpn odd\` | Maybe | |

## Empty

No table here.

## Extras

| Feature | Command | Status | Notes |
|---|---|---|---|
| Rate | \`nordvpn rate\` | Not yet | |
`
  const areas = parseFeatures(md)
  assert.deepEqual(areas.map(a => a.name), ["Connecting", "Extras"])
  assert.deepEqual(areas[0].rows[2], { name: "Server", command: "nordvpn connect <server>", status: "notYet", issue: "#57" })
  assert.deepEqual(featureCounts(areas), { yes: 1, partly: 1, notYet: 2 })
  assert.deepEqual(featureCounts(parseFeatures("# NordVPN")), { yes: 0, partly: 0, notYet: 0 })
})

test("the features picture splits the areas, in order, into two columns of about the same height", () => {
  const area = n => ({ name: "A" + n, rows: Array(n).fill({ name: "x", command: "y", status: "yes", issue: "" }) })
  const [left, right] = splitColumns([area(10), area(2), area(3), area(9)])
  assert.deepEqual(left.map(a => a.name), ["A10", "A2"])
  assert.deepEqual(right.map(a => a.name), ["A3", "A9"])
  const svgs = featureColumns([area(10), area(2), area(3), area(9)])
  assert.equal(svgs.length, 2)
  assert.equal(svgs[0].match(/height="(\d+)"/)[1], svgs[1].match(/height="(\d+)"/)[1])
})

const features = readFileSync(new URL("../../docs/nordvpn-features.md", import.meta.url), "utf8")

test("every row of docs/nordvpn-features.md has a status that is counted", () => {
  const lines = features.slice(features.indexOf("\n## ")).split("\n").filter(line => line.startsWith("|"))
  const tables = lines.filter(line => /^[|-]+$/.test(line)).length
  assert.equal(parseFeatures(features).flatMap(area => area.rows).length, lines.length - 2 * tables)
})

// What badges.mjs writes for these reports: the file `name` of its folder.
function written(t, unit, integration) {
  const dir = mkdtempSync(join(tmpdir(), "nordvpn-badges-"))
  t.after(() => rmSync(dir, { recursive: true, force: true }))
  writeFileSync(join(dir, "unit.tap"), unit)
  writeFileSync(join(dir, "integration.txt"), integration)
  const script = fileURLToPath(new URL("../../.github/ci/badges.mjs", import.meta.url))
  // The map of preview.svg loads WorldMask.js, which the coverage must not count.
  execFileSync(process.execPath, [script, join(dir, "unit.tap"), join(dir, "integration.txt"), dir], { env: { ...process.env, NODE_V8_COVERAGE: undefined } })
  return name => readFileSync(join(dir, name), "utf8")
}
const texts = svg => [...svg.matchAll(/<text[^>]*>([^<]*)<\/text>/g)].map(match => match[1])

test("the cards show feature support even when the test reports are empty", t => {
  const file = written(t, "", "")
  const share = featureShare(featureCounts(parseFeatures(features))), percent = Math.round(share * 100) + "%"
  assert.deepEqual(texts(file("stats.svg")), ["UNIT TESTS", "—", "INTEGRATION TESTS", "—", "CODE COVERAGE", "—", "NORDVPN FEATURES", percent, "LANGUAGES", "50"])
  assert.ok(file("stats.svg").includes(`width="${(96 * share).toFixed(1)}" height="3"`))
  assert.deepEqual(texts(file("preview.svg")), ["LANGUAGES", "50", "TESTS", "—", "FEATURES", percent, "COVERAGE", "—"])
})

test("the badges and the cards take their numbers from the reports", t => {
  const file = written(t, "# tests 371\n# pass 371\n# all files | 99.53 | 90 | 90 |\n", "ACT-01 pass\npassed 1000, failed 0\n")
  assert.equal(JSON.parse(file("integration.json")).message, "1000 passing")
  assert.equal(JSON.parse(file("coverage.json")).message, "99%")
  assert.deepEqual(texts(file("stats.svg")).slice(0, 6), ["UNIT TESTS", "371", "INTEGRATION TESTS", "1000", "CODE COVERAGE", "99%"])
  assert.deepEqual(texts(file("preview.svg")).filter((_, i) => i % 4 === 3), ["1K+", "99%"])
})

test("a run that stopped early is red, also when all that ran passed", t => {
  const file = written(t, "", "passed 700, failed 0\nOnly 700 of 1000 cases ran. Is every case file in the list?\n")
  const { message, color } = JSON.parse(file("integration.json"))
  assert.deepEqual([message, color], ["300 of 1000 failing", "red"])
})

test("a bar's color goes from red through yellow to green by its share", () => {
  assert.equal(shareColor(0), "#e05a52")
  assert.equal(shareColor(0.5), "#e0b84c")
  assert.equal(shareColor(0.9), "#4caf7d")
  assert.equal(shareColor(1), "#4caf7d")
  assert.equal(shareColor(-1), "#e05a52")
  assert.equal(shareColor(0.7), "#96b465")
})

test("feature support counts a partly row as half, and is null with no rows", () => {
  assert.equal(featureShare({ yes: 22, partly: 4, notYet: 17 }), 24 / 43)
  assert.equal(featureShare({ yes: 0, partly: 0, notYet: 0 }), null)
})

test("the Marketplace preview shortens a count from 1000 up", () => {
  assert.deepEqual([999, 1000, 1251, 1299, 12345].map(shortCount), [999, "1K+", "1K+", "1K+", "12K+"])
})
