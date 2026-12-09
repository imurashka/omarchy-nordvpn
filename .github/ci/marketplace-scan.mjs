// The Marketplace's automated security baseline, run on a commit of this repo
// that is on GitHub, as the Marketplace runs it on a submission or an update.
// Fails unless the outcome is "passed".
//   node .github/ci/marketplace-scan.mjs <marketplace checkout> <commit sha>
import { readFileSync } from "node:fs"
import { join } from "node:path"
import { pathToFileURL } from "node:url"

const [marketplace, sha] = process.argv.slice(2)
if (!marketplace || !/^[0-9a-f]{40}$/.test(sha || "")) {
  console.error("usage: marketplace-scan.mjs <marketplace checkout> <40-character commit sha>")
  process.exit(2)
}
const manifest = JSON.parse(readFileSync(new URL("../../manifest.json", import.meta.url), "utf8"))
const { runSecurityBaseline } = await import(pathToFileURL(join(marketplace, "scripts/security-baseline.mjs")).href)
const result = await runSecurityBaseline("https://github.com/imurashka/omarchy-nordvpn", sha, {
  requiredPaths: Object.values(manifest.entryPoints),
})
console.log(JSON.stringify(result, null, 2))
if (result.outcome !== "passed") {
  console.error(`::error::Marketplace security baseline: ${result.outcome} at ${sha}`)
  process.exit(1)
}
