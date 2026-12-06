// Writes the README's badges as shields.io endpoint JSON files, from what
// the integration workflow (.github/workflows/integration.yml) saved:
//
//   node tools/ci/badges.mjs <unit TAP output> <run.sh output> <client log> <out dir>
//
// How each number is counted is in tests/README.md, "CI and the badges".
import { mkdirSync, readFileSync, writeFileSync } from "node:fs"
import { integrationCases, unitCaseIds } from "../../tests/integration/cases.mjs"

const [unitFile, integrationFile, clientFile, out] = process.argv.slice(2)
const unit = readFileSync(unitFile, "utf8")
const integration = readFileSync(integrationFile, "utf8")
const client = readFileSync(clientFile, "utf8").split("\n")

const color = share => share >= 1 ? "brightgreen" : share >= 0.9 ? "green" : share >= 0.75 ? "yellow" : "red"
const percent = share => `${Math.floor(share * 1000) / 10}%`
const badge = (name, label, message, c) => writeFileSync(`${out}/${name}.json`,
  JSON.stringify({ schemaVersion: 1, label, message, color: c }) + "\n")
mkdirSync(out, { recursive: true })

const tap = name => Number((unit.match(new RegExp(`^# ${name} (\\d+)$`, "m")) || [])[1] || 0)
const unitPass = tap("pass"), unitAll = tap("tests")
badge("unit", "unit tests", `${unitPass}/${unitAll} pass`, unitPass === unitAll && unitAll > 0 ? "brightgreen" : "red")

const counts = integration.match(/^passed (\d+), failed (\d+)/m)
const [pass, fail] = counts ? [Number(counts[1]), Number(counts[2])] : [0, 1]
badge("integration", "integration tests", counts ? `${pass}/${pass + fail} pass` : "did not run", fail === 0 ? "brightgreen" : "red")

const lines = Number((unit.match(/^# all files\s*\|\s*([\d.]+)/m) || [])[1] || 0)
badge("coverage", "JS coverage", `${lines}%`, color(lines / 100))

const commands = readFileSync(new URL("../../tests/integration/client.txt", import.meta.url), "utf8")
  .split("\n").filter(l => l && !l.startsWith("#")).map(l => l.split("\t"))
const used = commands.filter(([, re]) => client.some(line => new RegExp(re).test(line)))
badge("client", "client coverage", `${used.length}/${commands.length} commands`, color(used.length / commands.length))
for (const [name] of commands) if (!used.some(([n]) => n === name)) console.log(`client command never run: ${name}`)

// A case runs in the cloud when it is a script or a unit test; an ID with only a `bar` entry needs the machine.
const cloud = new Set(unitCaseIds()), all = new Set(cloud)
for (const c of integrationCases()) {
  all.add(c.id)
  if (c.run) cloud.add(c.id)
}
badge("cloud", "cases in CI", `${cloud.size}/${all.size} (${percent(cloud.size / all.size)})`, color(cloud.size / all.size))
console.log(`cases in CI ${cloud.size}/${all.size}; left for the machine: ${[...all].filter(id => !cloud.has(id)).join(" ")}`)
