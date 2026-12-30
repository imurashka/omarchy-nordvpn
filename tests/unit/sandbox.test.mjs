// What the sandbox of the integration cases and of tools/look-panel.sh leaves
// on the computer.
// Run: node --test tests/
import { test } from "node:test"
import assert from "node:assert/strict"
import { execFileSync } from "node:child_process"
import { mkdirSync, mkdtempSync, rmSync, statSync, symlinkSync, writeFileSync } from "node:fs"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { fileURLToPath } from "node:url"

// What `sandbox` starts for a language, in the folder `top`, a line for each word.
function sandboxShell(top, language) {
  // The sandbox links every program of the PATH: only those that it uses.
  const bin = join(top, "bin")
  mkdirSync(bin)
  for (const name of ["basename", "cat", "chmod", "cp", "dirname", "jq", "ln", "mkdir", "mkfifo", "rm"]) {
    symlinkSync(execFileSync("bash", ["-c", `command -v ${name}`], { encoding: "utf8" }).trim(), join(bin, name))
  }
  const locales = join(top, "omarchy/default/i18n")
  mkdirSync(locales, { recursive: true })
  writeFileSync(join(locales, "locales.json"), '{ "en": { "locale": "en_US.UTF-8" }, "ar": { "locale": "ar_AE.UTF-8" } }')
  const script = 'source "$1/tools/sandbox/sandbox.sh"; sandbox "$2" "$3"; printf "%s\\n" "${sandbox_shell[@]}"'
  return execFileSync("/bin/bash", ["-c", script, "bash", fileURLToPath(new URL("../..", import.meta.url)), join(top, "work"), language],
    { encoding: "utf8", env: { PATH: bin, SANDBOX_SCALE: "1", XDG_RUNTIME_DIR: join(top, "real"), OMARCHY_PATH: join(top, "omarchy") } })
}

// quickshell keeps a log and a socket of every start in $XDG_RUNTIME_DIR and
// never deletes them. A few thousand starts filled the user's own folder, and
// then the real shell could not be restarted.
test("the sandbox has a runtime folder of its own, deleted with it", t => {
  const top = mkdtempSync(join(tmpdir(), "sandbox-test-"))
  t.after(() => rmSync(top, { recursive: true, force: true }))
  const dir = /^XDG_RUNTIME_DIR=(.*)$/m.exec(sandboxShell(top, "en"))?.[1]
  assert.ok(dir?.startsWith(join(top, "work/")), `XDG_RUNTIME_DIR is ${dir}`)
  // Qt takes only a folder that is the user's alone.
  assert.equal(statSync(dir).mode & 0o777, 0o700)
})

// fontconfig picks the font by the locale, so the Arabic panel is higher with it.
test("the sandbox runs in the locale of its language, whatever the machine's", t => {
  const top = mkdtempSync(join(tmpdir(), "sandbox-test-"))
  t.after(() => rmSync(top, { recursive: true, force: true }))
  assert.match(sandboxShell(top, "ar"), /^env\n-u\nLC_ALL\n-u\nLC_CTYPE\nLANG=ar_AE.UTF-8\n/)
})
