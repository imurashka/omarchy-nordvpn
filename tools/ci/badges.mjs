// Writes the README's badges as shields.io endpoint JSON files and the card
// of numbers (stats.svg, tools/ci/stats-card.mjs), from what the integration
// workflow (.github/workflows/integration.yml) saved:
//
//   node tools/ci/badges.mjs <unit TAP output> <run.sh output> <out dir>
//
// How each number is counted is in tests/README.md, "CI and the badges".
import { mkdirSync, readFileSync, writeFileSync } from "node:fs"
import { pathToFileURL } from "node:url"
import { statsCard } from "./stats-card.mjs"

const repoFile = name => readFileSync(new URL(`../../${name}`, import.meta.url), "utf8")
const color = share => share >= 0.95 ? "brightgreen" : share >= 0.9 ? "green" : share >= 0.75 ? "yellow" : "red"
// "75 passing" when all pass, "3 of 75 failing" otherwise.
const tests = (pass, all) => pass === all && all > 0 ? [`${all} passing`, "brightgreen"] : [`${all - pass} of ${all} failing`, "red"]

function writeBadges(unitFile, integrationFile, out) {
  const unit = readFileSync(unitFile, "utf8")
  const integration = readFileSync(integrationFile, "utf8")
  const badge = (name, label, message, c) => writeFileSync(`${out}/${name}.json`,
    JSON.stringify({ schemaVersion: 1, label, message, color: c }) + "\n")
  mkdirSync(out, { recursive: true })

  badge("version", "version", JSON.parse(repoFile("manifest.json")).version, "blue")

  const tap = name => {
    const match = unit.match(new RegExp(`^# ${name} (\\d+)$`, "m"))
    return match ? Number(match[1]) : null
  }
  const unitPass = tap("pass"), unitAll = tap("tests")
  badge("unit", "unit", ...tests(unitPass ?? 0, unitAll ?? 0))

  const counts = integration.match(/^passed (\d+), failed (\d+)/m)
  const [pass, fail] = counts ? [Number(counts[1]), Number(counts[2])] : [0, 1]
  badge("integration", "integration", ...(counts ? tests(pass, pass + fail) : ["did not run", "red"]))

  const coverage = unit.match(/^# all files\s*\|\s*(\d+(?:\.\d+)?)\s*\|/m)
  const lines = coverage ? Number(coverage[1]) : null
  const coverageText = `${Math.round(lines ?? 0)}%`
  badge("coverage", "coverage", coverageText, color((lines ?? 0) / 100))

  const { yes, partly, notYet } = nordvpnFeatures(repoFile("README.md"))
  const all = yes + partly + notYet
  const support = all ? (yes + partly / 2) / all : null

  const cells = [
    { label: "unit tests", value: unitAll ?? "—", ok: unitAll > 0 && unitPass === unitAll },
    { label: "integration tests", value: counts ? pass + fail : "—", ok: pass > 0 && fail === 0 },
    { label: "code coverage", value: lines === null ? "—" : coverageText, bar: lines === null ? undefined : lines / 100, ok: lines >= 90 },
    { label: "nordvpn features", value: support === null ? "—" : `${Math.round(support * 100)}%`, bar: support ?? undefined }
  ]
  if (all) console.log(`NordVPN features in the plugin: ${yes} yes, ${partly} partly, ${notYet} not yet`)
  writeFileSync(`${out}/stats.svg`, statsCard(cells))
}

// Count rows with a status mark in the feature tables, not the area overview.
export function nordvpnFeatures(readme) {
  const [, ...sections] = readme.split(/^##[ \t]+/m)
  const section = sections.find(s => /^NordVPN features[ \t]*(?:\r?\n|$)/.test(s))
  const counts = { yes: 0, partly: 0, notYet: 0 }
  if (!section) return counts

  let inFeatureTable = false
  for (const rawLine of section.split(/\r?\n/)) {
    const line = rawLine.trim()
    if (!line.startsWith("|")) {
      inFeatureTable = false
      continue
    }
    const [, name, status = ""] = line.split("|").map(cell => cell.trim())
    if (name === "Area" || (name === "Feature" && status === "Status")) {
      inFeatureTable = name === "Feature"
      continue
    }
    if (!inFeatureTable) continue
    if (status.startsWith("✅")) counts.yes++
    else if (status.startsWith("🟡")) counts.partly++
    else if (status.startsWith("⬜")) counts.notYet++
  }
  return counts
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  writeBadges(...process.argv.slice(2))
}
