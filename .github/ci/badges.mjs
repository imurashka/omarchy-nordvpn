// Writes the README's badges as shields.io endpoint JSON files, the card of
// numbers (stats.svg, .github/ci/stats-card.mjs), the two columns of the
// features picture (features-1.svg, features-2.svg, .github/ci/features-card.mjs)
// and the Marketplace image (preview.svg, .github/ci/preview-card.mjs), from
// docs/nordvpn-features.md and what the integration workflow
// (.github/workflows/integration.yml) saved:
//
//   node .github/ci/badges.mjs <unit TAP output> <run.sh output> <out dir>
//
// How each number is counted is in tests/README.md, "CI and the badges".
import { mkdirSync, readdirSync, readFileSync, writeFileSync } from "node:fs"
import { pathToFileURL } from "node:url"
import { featureColumns, featureCounts, featureShare, parseFeatures } from "./features-card.mjs"
import { previewCard, shortCount } from "./preview-card.mjs"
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
  // A run that stopped early counts only what ran, and then says how many there are.
  const early = integration.match(/^Only \d+ of (\d+) cases ran/m)
  const pass = counts ? Number(counts[1]) : 0
  const cases = counts ? Math.max(pass + Number(counts[2]), early ? Number(early[1]) : 0) : 0
  badge("integration", "integration", ...(counts ? tests(pass, cases) : ["did not run", "red"]))

  const coverage = unit.match(/^# all files\s*\|\s*(\d+(?:\.\d+)?)\s*\|/m)
  const lines = coverage ? Number(coverage[1]) : null
  // Down, so that 100% means every line.
  const coverageText = `${Math.floor(lines ?? 0)}%`
  badge("coverage", "coverage", coverageText, color((lines ?? 0) / 100))

  const areas = parseFeatures(repoFile("docs/nordvpn-features.md"))
  const features = featureCounts(areas)
  const { yes, partly, notYet } = features
  const all = yes + partly + notYet
  const support = featureShare(features)

  const covered = { value: lines === null ? "—" : coverageText, bar: lines === null ? undefined : lines / 100 }
  const supported = { value: support === null ? "—" : `${Math.round(support * 100)}%`, bar: support ?? undefined }
  const languages = readdirSync(new URL("../../texts/", import.meta.url)).filter(f => f.endsWith(".json")).length
  if (all) console.log(`NordVPN features in the plugin: ${yes} yes, ${partly} partly, ${notYet} not yet`)
  writeFileSync(`${out}/stats.svg`, statsCard([
    { label: "unit tests", value: unitAll ?? "—", ok: unitAll > 0 && unitPass === unitAll },
    { label: "integration tests", value: counts ? cases : "—", ok: pass > 0 && pass === cases },
    { label: "code coverage", ...covered },
    { label: "nordvpn features", ...supported },
    { label: "languages", value: languages, ok: true }
  ]))
  writeFileSync(`${out}/preview.svg`, previewCard([
    { label: "languages", value: languages },
    { label: "tests", value: unitAll === null || !counts ? "—" : shortCount(unitAll + cases) },
    { label: "features", ...supported },
    { label: "coverage", ...covered }
  ]))
  featureColumns(areas).forEach((svg, i) => writeFileSync(`${out}/features-${i + 1}.svg`, svg))
}


if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  writeBadges(...process.argv.slice(2))
}
