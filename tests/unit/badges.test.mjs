import assert from "node:assert/strict"
import { execFileSync } from "node:child_process"
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { test } from "node:test"
import { fileURLToPath } from "node:url"
import { featureColumns, featureCounts, featureShare, parseFeatures, splitColumns } from "../../.github/ci/features-card.mjs"
import { shortCount, testCount } from "../../.github/ci/preview-card.mjs"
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

test("docs/nordvpn-features.md counts 30 yes, 3 partly, and 10 not yet", () => {
  const md = readFileSync(new URL("../../docs/nordvpn-features.md", import.meta.url), "utf8")
  assert.deepEqual(featureCounts(parseFeatures(md)), { yes: 30, partly: 3, notYet: 10 })
})

test("the stats card shows feature support even when the test reports are empty", t => {
  const dir = mkdtempSync(join(tmpdir(), "nordvpn-badges-"))
  t.after(() => rmSync(dir, { recursive: true, force: true }))
  const unit = join(dir, "unit.tap")
  const integration = join(dir, "integration.txt")
  writeFileSync(unit, "")
  writeFileSync(integration, "")

  const script = fileURLToPath(new URL("../../.github/ci/badges.mjs", import.meta.url))
  execFileSync(process.execPath, [script, unit, integration, dir])
  const svg = readFileSync(join(dir, "stats.svg"), "utf8")
  const cells = [...svg.matchAll(/<text[^>]*>([^<]*)<\/text>/g)].map(match => match[1])
  assert.deepEqual(cells, ["UNIT TESTS", "—", "INTEGRATION TESTS", "—", "CODE COVERAGE", "—", "NORDVPN FEATURES", "73%", "LANGUAGES", "50"])
  assert.match(svg, /width="70\.3" height="3"/)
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

test("the Marketplace preview reads the test count from a badge's message", () => {
  assert.equal(testCount("529 passing"), 529)
  assert.equal(testCount("3 of 118 failing"), 118)
  assert.equal(testCount("did not run"), null)
  assert.deepEqual([999, 1000, 1251, 1299, 12345].map(shortCount), [999, "1K+", "1K+", "1K+", "12K+"])
})
