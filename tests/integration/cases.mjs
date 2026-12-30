// The case files of this folder, read in node. They are QML JavaScript
// libraries: the `.pragma` and `.import` lines are dropped, and Qt stands in
// for the key codes.
//
//   node tests/integration/cases.mjs bar [ID or prefix-]...   the cases left for the real bar
//   node tests/integration/cases.mjs plan <language|all> 1/12 [ID or prefix-]...   the scripts of that
//     part, a line for each language: "en KEY-01 KEY-02"
//   node tests/integration/cases.mjs index   cases.js, with which shell.qml reads every case file
import { readdirSync, readFileSync } from "node:fs"

const dir = new URL(".", import.meta.url)
const files = readdirSync(dir).filter(f => f.endsWith(".js") && f !== "common.js").sort()

export function integrationCases(languages = []) {
  const Qt = new Proxy({}, { get: () => 0 })
  return files.flatMap(f => {
    const src = readFileSync(new URL(f, dir), "utf8").replace(/^\.(pragma|import).*$/gm, "")
    const readCases = new Function("Qt", "C", src + "\nreturn { cases, languageCases: typeof languageCases === 'function' ? languageCases : () => [] }")
    const { cases, languageCases } = readCases(Qt, {})
    return [...cases.filter(Boolean), ...languages.flatMap(l => languageCases(l))]
  })
}

// [language, ID, ID...] for each language with a script in the part "2/12":
// every 12th of the language's list.
export function plan(cases, part, languages) {
  const [index, count] = part.split("/").map(Number)
  const scripts = cases.filter(c => c.run)
  // shell.qml finds a case by its ID.
  const twice = scripts.find((c, i) => scripts.findIndex(other => other.id === c.id) !== i)
  if (twice) throw new Error(`two scripts have the ID ${twice.id}`)
  return languages
    .map(l => [l, ...scripts.filter(c => (c.language || "en") === l).filter((c, i) => i % count === index - 1).map(c => c.id)])
    .filter(line => line.length > 1)
}

const [mode, ...args] = process.argv.slice(2)
const only = args.slice(mode === "plan" ? 2 : 0).flatMap(arg => arg.split(/[ ,]+/)).filter(Boolean)
const matches = c => only.length === 0 || only.some(o => c.id === o || (o.endsWith("-") && c.id.startsWith(o)))

if (mode === "bar") {
  const picked = integrationCases().filter(c => c.bar && matches(c))
  for (const c of picked) console.log(`${c.id} (P${c.p}): ${c.bar}\n  expected: ${c.expected}\n  why not in CI: ${c.why}`)
  console.log(`${picked.length} cases in the real bar`)
}

if (mode === "plan") {
  const omarchy = process.env.OMARCHY_PATH || "/usr/share/omarchy"
  const all = Object.keys(JSON.parse(readFileSync(`${omarchy}/default/i18n/locales.json`, "utf8")))
  const languages = args[0] === "all" ? all : all.filter(l => l === args[0])
  for (const line of plan(integrationCases(languages).filter(matches), args[1], languages)) console.log(line.join(" "))
}

if (mode === "index") {
  console.log([
    ".pragma library",
    ...files.map((f, i) => `.import "${f}" as F${i}`),
    `var files = [${files.map((f, i) => `F${i}`)}]`,
    "function all(language) { return files.reduce(function(all, f) { return all.concat(f.cases, f.languageCases ? f.languageCases(language) : []) }, []).filter(Boolean) }"
  ].join("\n"))
}
