import assert from "node:assert/strict"
import { execFileSync } from "node:child_process"
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { test } from "node:test"
import { fileURLToPath } from "node:url"
import { nordvpnFeatures } from "../../tools/ci/badges.mjs"

test("NordVPN features count the status cell of each row up to the next section", () => {
  const readme = `# NordVPN

## NordVPN features

Legend: ✅ yes · 🟡 partly · ⬜ not yet

<table>
<tr><th>Feature</th><th>Status</th><th>Notes</th></tr>
<tr><td colspan="3"><b>✅ Connection</b></td></tr>
<tr><td>Connect</td><td align="center">✅</td><td></td></tr>
<tr><td>Pause</td><td align="center">🟡</td><td>Up to one hour</td></tr>
<tr><td>Missing status</td><td>See the issue</td><td>✅ in the notes</td></tr>
<tr>
  <td>Feature controls</td>
  <td align="center">✅</td>
  <td></td>
</tr>
<tr><td>Custom DNS</td><td align="center">⬜</td><td><a href="#">#19</a></td></tr>
</table>

## Keys

<table>
<tr><td>Shortcuts</td><td>✅</td><td>Key map</td></tr>
</table>
`
  assert.deepEqual(nordvpnFeatures(readme), { yes: 2, partly: 1, notYet: 1 })
  assert.deepEqual(nordvpnFeatures("# NordVPN"), { yes: 0, partly: 0, notYet: 0 })
})

test("the README feature table counts 20 yes, 3 partly, and 20 not yet", () => {
  const readme = readFileSync(new URL("../../README.md", import.meta.url), "utf8")
  assert.deepEqual(nordvpnFeatures(readme), { yes: 20, partly: 3, notYet: 20 })
})

test("the stats card shows feature support even when the test reports are empty", t => {
  const dir = mkdtempSync(join(tmpdir(), "nordvpn-badges-"))
  t.after(() => rmSync(dir, { recursive: true, force: true }))
  const unit = join(dir, "unit.tap")
  const integration = join(dir, "integration.txt")
  writeFileSync(unit, "")
  writeFileSync(integration, "")

  const script = fileURLToPath(new URL("../../tools/ci/badges.mjs", import.meta.url))
  execFileSync(process.execPath, [script, unit, integration, dir])
  const svg = readFileSync(join(dir, "stats.svg"), "utf8")
  const cells = [...svg.matchAll(/<text[^>]*>([^<]*)<\/text>/g)].map(match => match[1])
  assert.deepEqual(cells, ["UNIT TESTS", "—", "INTEGRATION TESTS", "—", "CODE COVERAGE", "—", "NORDVPN FEATURES", "50%", "LANGUAGES", "50"])
  assert.match(svg, /width="48\.0" height="3"/)
})
