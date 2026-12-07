// Reads the entries of the case files in node. The case files are QML
// JavaScript libraries: the `.pragma` and `.import` lines are dropped, and
// Qt stands in for the key codes.
//
//   node tests/integration/cases.mjs bar [ID or prefix-]...   the cases left for the real bar
//   node tests/integration/cases.mjs languages [ID or prefix-]...   languages with a matching script
import { readdirSync, readFileSync } from "node:fs"

const dir = new URL(".", import.meta.url)

export function integrationCases(languages = []) {
  const Qt = new Proxy({}, { get: () => 0 })
  const all = []
  for (const f of readdirSync(dir).filter(f => f.endsWith(".js") && f !== "common.js").sort()) {
    const src = readFileSync(new URL(f, dir), "utf8").replace(/^\.(pragma|import).*$/gm, "")
    const readCases = new Function("Qt", "C", src + "\nreturn { cases, languageCases: typeof languageCases === 'function' ? languageCases : null }")
    const { cases, languageCases } = readCases(Qt, {})
    all.push(...cases.filter(Boolean))
    if (languageCases) all.push(...languages.flatMap(languageCases))
  }
  return all
}

const only = process.argv.slice(3).flatMap(arg => arg.split(/[ ,]+/)).filter(Boolean)
const matches = c => only.length === 0 || only.some(o => c.id === o || (o.endsWith("-") && c.id.startsWith(o)))

if (process.argv[2] === "bar") {
  const picked = integrationCases().filter(c => c.bar && matches(c))
  for (const c of picked) console.log(`${c.id} (P${c.p}): ${c.bar}\n  expected: ${c.expected}\n  why not in CI: ${c.why}`)
  console.log(`${picked.length} cases in the real bar`)
}

if (process.argv[2] === "languages") {
  const omarchy = process.env.OMARCHY_PATH || "/usr/share/omarchy"
  const languages = Object.keys(JSON.parse(readFileSync(`${omarchy}/default/i18n/locales.json`, "utf8")))
  console.log([...new Set(integrationCases(languages).filter(c => c.run && matches(c)).map(c => c.language || "en"))].sort().join("\n"))
}
