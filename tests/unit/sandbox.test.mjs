// What the sandbox of the integration cases and of tools/look-panel.sh leaves
// on the computer.
// Run: node --test tests/
import { test } from "node:test"
import assert from "node:assert/strict"
import { execFileSync } from "node:child_process"
import { mkdirSync, mkdtempSync, rmSync, statSync, symlinkSync } from "node:fs"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { fileURLToPath } from "node:url"

// quickshell keeps a log and a socket of every start in $XDG_RUNTIME_DIR and
// never deletes them. A few thousand starts filled the user's own folder, and
// then the real shell could not be restarted.
test("the sandbox has a runtime folder of its own, deleted with it", t => {
  const top = mkdtempSync(join(tmpdir(), "sandbox-test-"))
  t.after(() => rmSync(top, { recursive: true, force: true }))
  // The sandbox links every program of the PATH: only those that it uses.
  const bin = join(top, "bin")
  mkdirSync(bin)
  for (const name of ["basename", "cat", "chmod", "cp", "dirname", "jq", "ln", "mkdir", "rm"]) {
    symlinkSync(execFileSync("bash", ["-c", `command -v ${name}`], { encoding: "utf8" }).trim(), join(bin, name))
  }
  const work = join(top, "work")
  const script = 'source "$1/tools/look-panel/sandbox.sh"; sandbox "$2" "$1/tests/integration/shell.qml"; printf "%s\\n" "${sandbox_env[@]}"'
  const env = execFileSync("/bin/bash", ["-c", script, "bash", fileURLToPath(new URL("../..", import.meta.url)), work],
    { encoding: "utf8", env: { PATH: bin, SANDBOX_SCALE: "1", XDG_RUNTIME_DIR: join(top, "real") } })
  const dir = /^XDG_RUNTIME_DIR=(.*)$/m.exec(env)?.[1]
  assert.ok(dir?.startsWith(work + "/"), `XDG_RUNTIME_DIR is ${dir}`)
  // Qt takes only a folder that is the user's alone.
  assert.equal(statSync(dir).mode & 0o777, 0o700)
})
