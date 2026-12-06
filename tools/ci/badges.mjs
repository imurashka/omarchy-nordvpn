// Writes the README's badges as shields.io endpoint JSON files and the card
// of numbers (stats.svg, tools/ci/stats-card.mjs), from what the integration
// workflow (.github/workflows/integration.yml) saved:
//
//   node tools/ci/badges.mjs <unit TAP output> <run.sh output> <out dir>
//
// How each number is counted is in tests/README.md, "CI and the badges".
import { mkdirSync, readFileSync, writeFileSync } from "node:fs"
import { statsCard } from "./stats-card.mjs"

const [unitFile, integrationFile, out] = process.argv.slice(2)
const unit = readFileSync(unitFile, "utf8")
const integration = readFileSync(integrationFile, "utf8")
const repoFile = name => readFileSync(new URL(`../../${name}`, import.meta.url), "utf8")

const color = share => share >= 0.95 ? "brightgreen" : share >= 0.9 ? "green" : share >= 0.75 ? "yellow" : "red"
const badge = (name, label, message, c) => writeFileSync(`${out}/${name}.json`,
  JSON.stringify({ schemaVersion: 1, label, message, color: c }) + "\n")
mkdirSync(out, { recursive: true })

badge("version", "version", JSON.parse(repoFile("manifest.json")).version, "blue")

const tap = name => Number((unit.match(new RegExp(`^# ${name} (\\d+)$`, "m")) || [])[1] || 0)
const unitPass = tap("pass"), unitAll = tap("tests")
// "75 passing" when all pass, "3 of 75 failing" otherwise.
const tests = (pass, all) => pass === all && all > 0 ? [`${all} passing`, "brightgreen"] : [`${all - pass} of ${all} failing`, "red"]
badge("unit", "unit", ...tests(unitPass, unitAll))

const counts = integration.match(/^passed (\d+), failed (\d+)/m)
const [pass, fail] = counts ? [Number(counts[1]), Number(counts[2])] : [0, 1]
badge("integration", "integration", ...(counts ? tests(pass, pass + fail) : ["did not run", "red"]))

const lines = Number((unit.match(/^# all files\s*\|\s*([\d.]+)/m) || [])[1] || 0)
badge("coverage", "coverage", `${Math.round(lines)}%`, color(lines / 100))

const cells = [
  { label: "unit tests", value: unitAll },
  { label: "integration tests", value: counts ? pass + fail : "-" },
  { label: "code coverage", value: `${Math.round(lines)}%`, bar: lines / 100 }
]
const features = nordvpnFeatures(repoFile("README.md"))
if (features) {
  cells.push({ label: "nordvpn features", value: `${Math.round(100 * features.done / features.all)}%`, bar: features.done / features.all })
  console.log(`NordVPN features in the plugin: ${features.done}/${features.all}`)
}
writeFileSync(`${out}/stats.svg`, statsCard(cells))

// The rows of the table under "## NordVPN features" in the README, if it has
// one: a row counts 1 when its last cell is ✓, a half when it starts with "partial".
function nordvpnFeatures(readme) {
  const section = readme.split(/^## /m).find(s => s.startsWith("NordVPN features"))
  if (!section) return null
  const rows = section.split("\n").filter(l => l.startsWith("|") && !/^\|\s*(Feature|-)/.test(l))
  const last = l => l.split("|").slice(1, -1).map(c => c.trim()).at(-1)
  const score = l => last(l) === "✓" ? 1 : last(l).startsWith("partial") ? 0.5 : 0
  return rows.length ? { all: rows.length, done: rows.reduce((n, l) => n + score(l), 0) } : null
}
