// The fake `nordvpn` (fake.mjs): the login with a token and with the browser, the logout
// and the consent question.
// Run: node --test tests/
import { test } from "node:test"
import assert from "node:assert/strict"
import { spawn } from "node:child_process"
import { mkdirSync, readdirSync, readFileSync, writeFileSync } from "node:fs"
import { join } from "node:path"
import { fake, TOKEN, fresh, sleep, until } from "./fake.mjs"
import { load } from "./load.mjs"
import { block, outputPattern, quoted, rows as pageRows, said, section } from "./page.mjs"

const Login = load("Login.js")
const CONSENT_TEXT = block("The consent question")
const PROMPT = quoted(/Then the prompt.*/.exec(section("The consent question"))[0])[0]
const INVALID = PROMPT + "Invalid response. Please answer with yes/no.\n"
const WELCOME = block("`login --token <token>`")
const TOKEN_LOGOUT = block("`logout`")
const answered = value => `Analytics has been successfully set to '${value}'.\n`

test("fake: a token sign-in, and the sign-out after it", t => {
  const f = fresh(t, "connected", "LOGIN=no", "VALID_TOKENS=aaa bbb")
  let r = f.run(["login", "--token", "  bbb "])
  assert.deepEqual([r.stdout, r.status], [WELCOME, 0])
  f.set("LOGOUT_FAIL=It failed.")
  r = f.run(["logout"])
  assert.deepEqual([r.stdout, r.status], ["It failed.\n", 1])
  assert.match(f.run(["account"]).stdout, /^Account information$/m, "still signed in")
  assert.equal(f.status(), "Disconnected", "the VPN is down already")
  f.set("LOGOUT_FAIL=")
  r = f.run(["logout"])
  assert.deepEqual([r.stdout, r.status, f.status(), f.setting("User Consent")], [TOKEN_LOGOUT, 0, "Disconnected", "disabled"])
  f.set("LOGIN_FAIL=You’re offline.")
  r = f.run(["login"])
  assert.deepEqual([r.stdout, r.status], ["You’re offline.\n", 1])
})

// The panel's login with a token (Login.TOKEN_COMMAND) with the fake as `nordvpn`:
// a terminal of its own, stdin and stdout pipes. `echo` is that of the terminal
// at the start.
function tokenLogin(f) {
  f.running = true
  mkdirSync(join(f.dir, "bin"), { recursive: true })
  writeFileSync(join(f.dir, "bin/nordvpn"), `#!/bin/bash\nexec bash '${fake}' "$@"\n`, { mode: 0o755 })
  return { command: [...Login.TOKEN_COMMAND], env: { ...f.env, ...Login.ENV, PATH: join(f.dir, "bin") + ":" + process.env.PATH } }
}
function inTerminal(f, echo = "never") {
  const { command: [program, ...args], env } = tokenLogin(f)
  args[args.indexOf("-E") + 1] = echo
  const child = spawn(program, args, { env })
  let out = ""
  child.stdout.on("data", d => { out += d })
  const ended = new Promise(resolve => child.on("close", status => resolve({ stdout: out.replaceAll("\r\n", "\n"), status })))
  return { child, ended, get out() { return out } }
}

test("fake: in a terminal `login --token` asks for the token and shows nothing of the answer", async t => {
  const ask = quoted(/With no token and stdin a terminal.*/.exec(section("`login --token <token>`"))[0])[0]
  const text = key => pageRows("`login --token <token>`").find(r => r.key === key).output
  for (const [typed, cell, rc] of [[TOKEN, "", 0], ["abc", text("wrong, revoked or too long"), 1], ["", text("only spaces"), 1]]) {
    const c = inTerminal(fresh(t, "signed-out"))
    await until(() => c.out === ask, "the prompt")
    await sleep(100)
    assert.equal(c.out, ask, "it did not wait")
    c.child.stdin.write(typed + "\n")
    const r = await c.ended
    assert.ok(typed === "" || !r.stdout.includes(typed), "the answer shows")
    if (cell) assert.match(r.stdout.slice(ask.length + 1), outputPattern(cell))
    else assert.equal(r.stdout, ask + "\n" + WELCOME)
    assert.equal(r.status, rc, typed)
  }
  // No prompt when there is nothing to ask.
  let c = inTerminal(fresh(t, "off"))
  assert.deepEqual(await c.ended, { stdout: "You're already logged in.\n", status: 1 })
  // A newer version is named first, only here.
  const f = fresh(t, "off", "LATEST=9.9.9")
  c = inTerminal(f)
  assert.equal((await c.ended).stdout, said("NordVPN <version> is available.").replace("<version>", "9.9.9") + "\n"
    + said("See what's changed: https://github.com/NordSecurity/nordvpn-linux/releases") + "\nYou're already logged in.\n")
  assert.equal(f.run(["login"]).stdout, "You're already logged in.\n")
  // The consent question comes before the prompt, and waits.
  c = inTerminal(fresh(t, "consent"))
  await until(() => c.out.endsWith(PROMPT), "the consent question")
  await sleep(100)
  assert.equal(c.out.includes(ask), false)
  c.child.kill("SIGKILL")
})

test("fake: a token that is sent before the prompt comes back in a terminal with its echo on", async t => {
  for (const [echo, shown] of [["always", true], ["never", false]]) {
    const c = inTerminal(fresh(t, "signed-out", `VALID_TOKENS=${TOKEN}`), echo)
    c.child.stdin.write(TOKEN + "\n")
    const r = await c.ended
    assert.deepEqual([r.stdout.includes(TOKEN), r.status], [shown, 0], echo)
  }
})

test("the panel's token login ends with the shell that started it, also while the prompt waits", async t => {
  const f = fresh(t, "signed-out")
  const { command, env } = tokenLogin(f)
  // A shell that runs the login and is killed, as in a crash.
  const start = "const [c, ...a] = JSON.parse(process.argv[1]); require('child_process').spawn(c, a, { stdio: ['pipe', 'inherit', 'inherit'] }); setInterval(() => {}, 1000)"
  const shell = spawn(process.execPath, ["-e", start, JSON.stringify(command)], { env })
  let out = ""
  shell.stdout.on("data", d => { out += d })
  const running = () => readdirSync("/proc").filter(pid => /^\d+$/.test(pid) && Number(pid) !== shell.pid).filter(pid => {
    try {
      return readFileSync(`/proc/${pid}/environ`, "utf8").split("\0").includes("FAKE_NORDVPN_DIR=" + f.dir) && !/^State:\tZ/m.test(readFileSync(`/proc/${pid}/status`, "utf8"))
    } catch { return false }
  })
  await until(() => out === "Enter access token: ", "the prompt")
  assert.notDeepEqual(running(), [], "the login does not show")
  shell.kill("SIGKILL")
  await until(() => running().length === 0, "the end of the login")
})

test("fake: browser-continue gives a Continue link that signs in once", t => {
  const f = fresh(t, "signed-out")
  const none = f.run(["browser-continue"])
  assert.deepEqual([none.status, none.stdout], [1, ""])
  assert.match(none.stderr, /no login ran/)

  assert.notEqual(f.run(["login"]).stdout, f.run(["login"]).stdout, "every login makes a new attempt")
  const link = f.run(["browser-continue"]).stdout
  assert.match(link, /^nordvpn:\/\/login\?action=login&exchange_token=[0-9a-f]{32}&status=done\n$/)
  const other = f.run(["browser-continue"]).stdout.trim()
  assert.equal(f.run(["login", "--callback", link.trim()]).stdout, WELCOME, "first use")
  f.run(["logout"])
  assert.match(f.run(["login", "--callback", link.trim()]).stdout, /Invalid exchange token/, "second use")
  // No "latest attempt only" rule: an older token still works.
  assert.equal(f.run(["login", "--callback", other]).stdout, WELCOME, "the other token")
  assert.doesNotMatch(readFileSync(join(f.dir, "calls"), "utf8"), /browser-continue/)
})

test("fake: a slow login keeps what changed while NordVPN looked at the token", async t => {
  const f = fresh(t, "signed-out", "LOGIN_SECONDS=0.5")
  const login = f.start("login", "--token", TOKEN)
  await sleep(100)
  f.run(["set", "tray", "on"])
  assert.equal((await login.ended).stdout, WELCOME)
  assert.equal(f.setting("Tray"), "enabled")
})

// --- the consent question ------------------------------------------------------

test("fake: the consent question, answered, and then the login goes on", t => {
  for (const [input, value, args] of [["n\n", "disabled", []], ["Y", "enabled", []], ["no\n", "disabled", ["--token", TOKEN]], ["n\n", "disabled", ["--token", "abc"]]]) {
    const f = fresh(t, "consent")
    const r = f.run(["login", ...args], input)
    const head = CONSENT_TEXT + PROMPT + answered(value)
    assert.equal(r.stdout.slice(0, head.length), head, input)
    assert.match(r.stdout.slice(head.length), args[1] === TOKEN ? /^Welcome to NordVPN!/ : args[1] ? /^We couldn't log you in/ : /^Continue in the browser: /)
    // It stays set, also after a sign-in that failed.
    assert.equal(f.setting("User Consent"), value)
  }
  assert.match(fresh(t, "signed-out").run(["login"]).stdout, /^Continue in the browser: /, "no question when it is set")
  assert.equal(fresh(t, "consent").setting("User Consent"), "undefined")
})

test("fake: the question loops at EOF, capped at 2000 lines, exit 124, before any other check", t => {
  said(INVALID.trimEnd())
  for (const args of [["login"], ["login", "--token"], ["login", "--token", TOKEN], ["login", "--callback", "x"]]) {
    const f = fresh(t, "consent")
    const began = Date.now()
    const r = f.run(args)
    assert.ok(Date.now() - began < 2000, "took " + (Date.now() - began) + " ms")
    assert.deepEqual([r.stdout === CONSENT_TEXT + INVALID.repeat(2000), r.status], [true, 124], args.join(" "))
    assert.equal(f.setting("User Consent"), "undefined")
  }
})

test("fake: the question waits on an open stdin, then takes the answer", async t => {
  const f = fresh(t, "consent")
  const child = spawn("bash", [fake, "login"], { env: f.env })
  let out = ""
  child.stdout.on("data", d => { out += d })
  const exited = new Promise(resolve => child.on("close", resolve))
  await until(() => out.endsWith(PROMPT), "the prompt")
  await sleep(200)
  assert.equal(child.exitCode, null, "it did not wait")
  assert.equal(out, CONSENT_TEXT + PROMPT, "printed more than the question")
  child.stdin.end("y")
  assert.equal(await exited, 0)
  assert.equal(out.indexOf(CONSENT_TEXT + PROMPT + answered("enabled") + "Continue in the browser: "), 0)
})
