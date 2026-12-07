import assert from "node:assert/strict"
import { execFileSync } from "node:child_process"
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { test } from "node:test"
import { fileURLToPath } from "node:url"
import { nordvpnFeatures } from "../../tools/ci/badges.mjs"

test("NordVPN features count status across tables up to the next section", () => {
  const readme = `# NordVPN

## NordVPN features

### Connection

| Feature | Status | Details |
|---|---|---|
| Connect | ✅ Supported | Any country |
| Pause | 🟡 Partial | Up to one hour |
| Missing status | See the issue | ✅ in the details |

| Area | Yes | Partly | Not yet |
|---|---:|---:|---:|
| Connection | ✅ 1 | 1 | 0 |
| Total | 2 | 1 | 1 |

### Settings

| Feature | Status | Details |
| --- | --- | --- |
| Feature controls | ✅ | In Settings |
| Custom DNS | ⬜ Not yet | See the issue |

## Keys

| Feature | Status | Details |
|---|---|---|
| Shortcuts | ✅ | Key map |
`
  assert.deepEqual(nordvpnFeatures(readme), { yes: 2, partly: 1, notYet: 1 })
  assert.deepEqual(nordvpnFeatures("# NordVPN"), { yes: 0, partly: 0, notYet: 0 })
})

test("the README feature tables count 20 yes, 3 partly, and 20 not yet", () => {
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
  assert.deepEqual(cells, ["UNIT TESTS", "—", "INTEGRATION TESTS", "—", "CODE COVERAGE", "—", "NORDVPN FEATURES", "50%"])
  assert.match(svg, /width="48\.0" height="3"/)
})
