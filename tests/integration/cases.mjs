// Reads the entries of the case files in node. The case files are QML
// JavaScript libraries: the `.pragma` and `.import` lines are dropped, and
// Qt stands in for the key codes.
//
//   node tests/integration/cases.mjs bar [ID or prefix-]...   the cases left for the real bar
import { readdirSync, readFileSync } from "node:fs"

const dir = new URL(".", import.meta.url)

export function integrationCases() {
  const Qt = new Proxy({}, { get: () => 0 })
  const all = []
  for (const f of readdirSync(dir).filter(f => f.endsWith(".js") && f !== "common.js").sort()) {
    const src = readFileSync(new URL(f, dir), "utf8").replace(/^\.(pragma|import).*$/gm, "")
    all.push(...new Function("Qt", "C", src + "\nreturn cases")(Qt, {}).filter(Boolean))
  }
  return all
}

// The IDs of the cases in tests/unit/cases.test.mjs.
export function unitCaseIds() {
  const src = readFileSync(new URL("../unit/cases.test.mjs", dir), "utf8")
  return [...src.matchAll(/^test\("([A-Z0-9]+-\d+):/gm)].map(m => m[1])
}

if (process.argv[2] === "bar") {
  const only = process.argv.slice(3)
  const picked = integrationCases().filter(c => c.bar && (only.length === 0 || only.some(o => c.id === o || (o.endsWith("-") && c.id.startsWith(o)))))
  for (const c of picked) console.log(`${c.id} (P${c.p}): ${c.bar}\n  expected: ${c.expected}\n  why not in CI: ${c.why}`)
  console.log(`${picked.length} cases in the real bar`)
}
