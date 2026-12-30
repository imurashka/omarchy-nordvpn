// The fake `nordvpn` (tools/fake-nordvpn.sh) for the tests fake-*.test.mjs, which hold it
// to docs/nordvpn-cli.md. The texts and exit codes are read from the tables and code
// blocks of the page, so a change there fails until the fake follows.
import assert from "node:assert/strict"
import { spawn, spawnSync } from "node:child_process"
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { fileURLToPath } from "node:url"
import { outputPattern } from "./page.mjs"

export const fake = fileURLToPath(new URL("../../tools/fake-nordvpn.sh", import.meta.url))
// The words of a command line; a list is given as it is.
export const words = call => typeof call === "string" ? call.split(" ") : call
export const TOKEN = "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855"

// The run printed the texts of `cell`, a cell of the page, and exited with `rc`.
export function prints(r, cell, rc, what) {
  assert.match(r.stdout, outputPattern(cell), what)
  assert.equal(r.status, rc, what + ": rc")
}

// A fake in its own folder, started with `init <preset> [vars]`. `run` gives
// stdin `input`, or closes it at once (EOF) when there is none; `start` lets it
// run beside others and resolves `ended` with what it printed. `clock` stops the
// fake's clock at a second: it takes the seconds from `date`. A connect takes no
// time unless `vars` say so.
export function fresh(t, preset, ...vars) {
  const dir = mkdtempSync(join(tmpdir(), "fake-nordvpn-"))
  const env = { PATH: process.env.PATH, FAKE_NORDVPN_DIR: dir }
  const run = (args, input = "") => {
    const r = spawnSync("bash", [fake, ...args], { env, input, encoding: "utf8", timeout: 5000 })
    assert.ifError(r.error)
    return r
  }
  const f = { dir, env, run, running: false }
  t.after(() => { if (f.running) run(["init", "off"]); rmSync(dir, { recursive: true, force: true }) })
  assert.equal(run(["init", preset, "CONNECT_SECONDS=0", ...vars]).status, 0)
  const start = (...args) => {
    f.running = true
    const child = spawn("bash", [fake, ...args], { env, stdio: ["ignore", "pipe", "inherit"] })
    const began = Date.now()
    let stdout = ""
    child.stdout.on("data", d => { stdout += d })
    const ended = new Promise(resolve => child.on("close", (status, signal) => resolve({ stdout, status, signal, ms: Date.now() - began })))
    return { child, ended, get stdout() { return stdout } }
  }
  const set = (...vars) => assert.equal(run(["put", ...vars]).stderr, "")
  const clock = seconds => {
    mkdirSync(join(dir, "bin"), { recursive: true })
    writeFileSync(join(dir, "bin/date"), `#!/bin/bash\necho ${seconds}\n`, { mode: 0o755 })
    env.PATH = join(dir, "bin") + ":" + process.env.PATH
  }
  const value = (command, key) => (new RegExp(`^${key}: (.*)$`, "m").exec(run([command]).stdout) || [])[1]
  return Object.assign(f, { start, set, clock, status: () => value("status", "Status"), setting: key => value("settings", key) })
}

export const sleep = ms => new Promise(resolve => setTimeout(resolve, ms))
export async function until(fn, what) {
  for (let waited = 0; waited < 3000; waited += 10) { if (fn()) return; await sleep(10) }
  assert.fail("never: " + what)
}
// A connect that has printed its first line and runs on.
export async function connecting(f, ...args) {
  const c = f.start("connect", ...args)
  await until(() => c.stdout.startsWith("Connecting to "), "Connecting to")
  return c
}
