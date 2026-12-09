// The fake `nordvpn` (tools/fake-nordvpn.sh) against the texts and exit codes
// of the real NordVPN CLI 6.1.1 that docs/nordvpn-cli.md records: sign-in,
// sign-out, account and the analytics consent. Run: node --test tests/
import { test } from "node:test"
import assert from "node:assert/strict"
import { spawn, spawnSync } from "node:child_process"
import { mkdtempSync, readFileSync, rmSync } from "node:fs"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { fileURLToPath } from "node:url"

const fake = fileURLToPath(new URL("../../tools/fake-nordvpn.sh", import.meta.url))
const TOKEN = "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855"

const CONSENT_TEXT = `We value your privacy.

That's why we want to be transparent about what data you agree to give us. We only collect the bare minimum of information required to offer a smooth and stable VPN experience.

By pressing "y" (yes), you allow us to collect and use limited app performance data. This helps us keep our features relevant to your needs and fix issues faster, as explained in our Privacy Policy.
https://my.nordaccount.com/legal/privacy-policy/?utm_medium=app&utm_source=nordvpn-linux-cli&utm_campaign=settings_account-privacy_policy&nm=app&ns=nordvpn-linux-cli&nc=settings-privacy_policy

Press "n" (no) to send only the essential data our app needs to work.

Your browsing activities remain private, regardless of your choice.

`
const PROMPT = "Do you allow us to collect and use limited app performance data? (y/n)"
const INVALID = PROMPT + "Invalid response. Please answer with yes/no.\n"
const WELCOME = `Welcome to NordVPN! You can now connect to the VPN by using 'nordvpn connect'.

NOTE: By default, all users who are members of the 'nordvpn' group have permission to control the NordVPN application.
To limit access exclusively to the root user, remove all users from the 'nordvpn' group.
`
const URL_LINE = /^Continue in the browser: https:\/\/api\.nordvpn\.com\/v1\/users\/oauth\/login-redirect\?attempt=[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[0-9a-f]{4}-[0-9a-f]{12}\n$/
const ALREADY = "You're already logged in.\n"
const BAD_EXCHANGE = "[Code 905159] Invalid exchange token: Bad Request.\n"
const BAD_TOKEN = "We couldn't log you in - the access token is not valid. Please check if you've entered the token correctly. If the issue persists, contact our customer support.\n"
const TOKEN_LOGOUT = `You are logged out. Your access token is still valid and can be used to log in again.
To revoke it: log in with the same token, then run \`nordvpn logout --revoke-token\`
Manage tokens: https://my.nordaccount.com/dashboard/nordvpn/access-tokens
`

// The question, the line of the answer, then what the command prints after it.
function afterAnswer(consent, then) {
  const head = (CONSENT_TEXT + PROMPT + `Analytics has been successfully set to '${consent}'.\n`).replace(/[.*+?^${}()|[\]\\/]/g, "\\$&")
  return new RegExp("^" + head + then.source.slice(1))
}

// A fake in its own folder, started with `init <preset> [vars]`. `run` gives
// stdin `input`, or closes it at once (EOF) when there is none.
function fresh(t, preset, vars = []) {
  const dir = mkdtempSync(join(tmpdir(), "fake-nordvpn-"))
  t.after(() => rmSync(dir, { recursive: true, force: true }))
  const env = { PATH: process.env.PATH, FAKE_NORDVPN_DIR: dir }
  const run = (args, input = "") => {
    const r = spawnSync("bash", [fake, ...args], { env, input, encoding: "utf8", timeout: 5000 })
    assert.ifError(r.error)
    return r
  }
  assert.equal(run(["init", preset, ...vars]).status, 0)
  return { dir, env, run }
}

function expect(r, stdout, rc, what) {
  if (stdout instanceof RegExp) assert.match(r.stdout, stdout, what)
  else assert.equal(r.stdout, stdout, what)
  assert.equal(r.status, rc, what + ": rc")
}

// [title, preset, vars, calls before, args, stdin, stdout, rc]
const rows = [
  ["set analytics off from undefined", "consent", [], [], ["set", "analytics", "off"], "", "Analytics has been successfully set to 'disabled'.\n", 0],
  ["set analytics on from undefined", "consent", [], [], ["set", "analytics", "on"], "", "Analytics has been successfully set to 'enabled'.\n", 0],
  ["set analytics OFF when off", "off", [], [], ["set", "analytics", "OFF"], "", "Analytics is already set to 'disabled'.\n", 0],
  ["set analytics 0 when off", "off", [], [], ["set", "analytics", "0"], "", "Analytics is already set to 'disabled'.\n", 0],
  ["set analytics disable when off", "off", [], [], ["set", "analytics", "disable"], "", "Analytics is already set to 'disabled'.\n", 0],
  ["set analytics on when off", "off", [], [], ["set", "analytics", "on"], "", "Analytics has been successfully set to 'enabled'.\n", 0],
  ["set analytics off when on", "off", ["CONSENT=enabled"], [], ["set", "analytics", "off"], "", "Analytics has been successfully set to 'disabled'.\n", 0],
  ["set analytics yes is no value", "off", [], [], ["set", "analytics", "yes"], "", "The command you entered is not valid. Run 'nordvpn set analytics --help' to view available options.\n", 1],
  ["set analytics with SET_FAIL", "consent", ["SET_FAIL=It failed."], [], ["set", "analytics", "on"], "", "It failed.\n", 1],

  ["login signed out: the browser URL", "signed-out", [], [], ["login"], "", URL_LINE, 0],
  ["login signed in", "off", [], [], ["login"], "", ALREADY, 1],
  ["login with LOGIN_FAIL", "signed-out", ["LOGIN_FAIL=You’re offline."], [], ["login"], "", "You’re offline.\n", 1],

  ["--callback with no link", "signed-out", [], [], ["login", "--callback"], "", "Expected a url.\n", 1],
  ["--callback with an https link", "signed-out", [], [], ["login", "--callback", "https://nordaccount.com/product/nordvpn/login/success?exchange_token=abc"], "", "Expected a url with nordvpn scheme.\n", 1],
  ["--callback with no exchange token", "signed-out", [], [], ["login", "--callback", "nordvpn://login?action=login&status=done"], "", "The exchange token is missing. Please try logging in again. If the issue persists, contact our customer support.\n", 1],
  ["--callback with an unknown exchange token", "signed-out", [], [["login"]], ["login", "--callback", "nordvpn://login?action=login&exchange_token=abc&status=done"], "", BAD_EXCHANGE, 1],
  ["--callback signed in", "off", [], [], ["login", "--callback", "nordvpn://login?action=login&exchange_token=abc&status=done"], "", ALREADY, 1],

  ["--token with no token", "signed-out", [], [], ["login", "--token"], "", "We couldn't prompt for a login token, because the command is not running in a terminal. For non-interactive mode, provide the token as an argument using the 'nordvpn login --token <TOKEN>' command.\n", 1],
  ["--token with an empty token", "signed-out", [], [], ["login", "--token", ""], "", "We couldn't prompt for a login token, because the command is not running in a terminal. For non-interactive mode, provide the token as an argument using the 'nordvpn login --token <TOKEN>' command.\n", 1],
  ["--token with only spaces", "signed-out", [], [], ["login", "--token", "   "], "", "Token parameter value is missing.\n", 1],
  ["--token with a wrong token", "signed-out", [], [], ["login", "--token", "abc"], "", BAD_TOKEN, 1],
  ["--token with two tokens in one argument", "signed-out", [], [], ["login", "--token", TOKEN + " " + TOKEN], "", BAD_TOKEN, 1],
  ["--token with the valid token, spaces around", "signed-out", [], [], ["login", "--token", `  ${TOKEN} `], "", WELCOME, 0],
  ["--token with a token of VALID_TOKENS", "signed-out", ["VALID_TOKENS=aaa bbb"], [], ["login", "--token", "bbb"], "", WELCOME, 0],
  ["--token signed in", "off", [], [], ["login", "--token", TOKEN], "", ALREADY, 1],

  ["logout after a browser sign-in", "connected", [], [], ["logout"], "", "You're logged out.\n", 0],
  ["logout after a token sign-in", "signed-out", [], [["login", "--token", TOKEN]], ["logout"], "", TOKEN_LOGOUT, 0],
  ["logout with LOGIN_BY=token", "off", ["LOGIN_BY=token"], [], ["logout"], "", TOKEN_LOGOUT, 0],
  ["logout signed out", "signed-out", [], [], ["logout"], "", "You're not logged in.\n", 1],
  ["logout disconnects", "connected", [], [["logout"]], ["status"], "", "Status: Disconnected\n", 0],
  ["logout keeps consent", "off", ["CONSENT=enabled"], [["logout"]], ["settings"], "", /^User Consent: enabled$/m, 0],
  ["logout with LOGOUT_FAIL", "connected", ["LOGOUT_FAIL=It failed."], [], ["logout"], "", "It failed.\n", 1],
  ["logout with LOGOUT_FAIL stays signed in", "connected", ["LOGOUT_FAIL=It failed."], [["logout"]], ["account"], "", /^Account information$/m, 0],
  ["set defaults", "connected", [], [], ["set", "defaults"], "", "Settings were successfully restored to defaults.\n", 0],
  ["set defaults disconnects", "connected", [], [["set", "defaults"]], ["status"], "", "Status: Disconnected\n", 0],
  ["set defaults keeps Kill Switch, consent and the sign-in", "off",
    ["KILLSWITCH=enabled", "CONSENT=enabled", "PROTOCOL=openvpn_tcp", "AUTOCONNECT=enabled", "LAN=enabled", "PROTECTION=enabled", "NOTIFY=disabled", "TRAY=disabled"],
    [["set", "defaults"]], ["settings"], "", `Protocol: NordLynx
Firewall: enabled
Firewall Mark: 0xe1f1
Routing: enabled
User Consent: enabled
Kill Switch: enabled
Real-time protection: disabled
Notify: enabled
Tray: enabled
Auto-connect: disabled
Meshnet: disabled
DNS: disabled
LAN Discovery: disabled
Post-quantum VPN: disabled
ARP Ignore: enabled
`, 0],
  ["set defaults keeps the sign-in", "off", [], [["set", "defaults"]], ["account"], "", /^Account information$/m, 0],
  ["set defaults --off-killswitch", "off", ["KILLSWITCH=enabled"], [["set", "defaults", "--off-killswitch"]], ["settings"], "", /^Kill Switch: disabled$/m, 0],
  ["set defaults --logout", "off", [], [["set", "defaults", "--logout"]], ["account"], "", "You're not logged in.\n", 1],
  ["set defaults with SET_FAIL", "off", ["SET_FAIL=It failed."], [], ["set", "defaults"], "", "It failed.\n", 1],
  ["logout with LOGOUT_FAIL signed out", "signed-out", ["LOGOUT_FAIL=It failed."], [], ["logout"], "", "You're not logged in.\n", 1],

  ["account signed out", "consent", [], [], ["account"], "", "You're not logged in.\n", 1],
  ["account signed in", "off", [], [], ["account"], "", `Account information
Email address: someone@example.com
Account created: Jan 3, 2020
Subscription: Active until Aug 14, 2027
Dedicated IP: Inactive
Dedicated Server: Inactive
Multi-factor authentication (MFA): Turned on

Terms of Service - https://my.nordaccount.com/legal/terms-of-service/?utm_medium=app&utm_source=nordvpn-linux-cli
Auto-renewal terms - https://my.nordaccount.com/legal/terms-of-service/subscription/?utm_medium=app&utm_source=nordvpn-linux-cli
Privacy Policy - https://my.nordaccount.com/legal/privacy-policy/?utm_medium=app&utm_source=nordvpn-linux-cli
`, 0],
  ["connect in the consent preset", "consent", [], [], ["connect"], "", "You're not logged in.\n", 1],

  ["the question, answered n: login goes on", "consent", [], [], ["login"], "n\n", afterAnswer("disabled", URL_LINE), 0],
  ["the question, answered Y: login goes on", "consent", [], [], ["login"], "Y", afterAnswer("enabled", URL_LINE), 0],
  ["the question, answered no: the first letter counts", "consent", [], [], ["login", "--token", TOKEN], "no\n", CONSENT_TEXT + PROMPT + "Analytics has been successfully set to 'disabled'.\n" + WELCOME, 0],
  ["the question, then a wrong token", "consent", [], [], ["login", "--token", "abc"], "n\n", CONSENT_TEXT + PROMPT + "Analytics has been successfully set to 'disabled'.\n" + BAD_TOKEN, 1],
  ["no question when consent is set", "off", ["LOGIN=no"], [], ["login"], "", URL_LINE, 0]
]

for (const [title, preset, vars, before, args, input, stdout, rc] of rows) {
  test(`fake: ${title}`, t => {
    const f = fresh(t, preset, vars)
    for (const call of before) f.run(call)
    expect(f.run(args, input), stdout, rc, args.join(" "))
  })
}

test("fake: consent stays set after a sign-in that failed", t => {
  const f = fresh(t, "consent")
  f.run(["login", "--token", "abc"], "n\n")
  assert.match(f.run(["settings"]).stdout, /^User Consent: disabled$/m)
})

test("fake: settings print the 6.1.1 lines, User Consent as line 5", t => {
  for (const consent of ["enabled", "disabled", "undefined"]) {
    const f = fresh(t, "off", [`CONSENT=${consent}`])
    expect(f.run(["settings"]), `Protocol: NordLynx
Firewall: enabled
Firewall Mark: 0xe1f1
Routing: enabled
User Consent: ${consent}
Kill Switch: disabled
Real-time protection: disabled
Notify: disabled
Tray: disabled
Auto-connect: disabled
Meshnet: disabled
DNS: disabled
LAN Discovery: enabled
Post-quantum VPN: disabled
ARP Ignore: enabled
`, 0, consent)
  }
  const f = fresh(t, "consent")
  assert.match(f.run(["settings"]).stdout, /^User Consent: undefined$/m, "the consent preset")
  f.run(["set", "analytics", "on"])
  assert.match(f.run(["settings"]).stdout, /^User Consent: enabled$/m, "after set analytics on")
})

test("fake: the question loops at EOF, capped at 2000 lines, exit 124, before any other check", t => {
  for (const args of [["login"], ["login", "--token"], ["login", "--token", TOKEN], ["login", "--callback", "x"]]) {
    const f = fresh(t, "consent")
    const start = Date.now()
    const r = f.run(args)
    assert.ok(Date.now() - start < 2000, "took " + (Date.now() - start) + " ms")
    expect(r, CONSENT_TEXT + INVALID.repeat(2000), 124, args.join(" "))
    assert.match(f.run(["settings"]).stdout, /^User Consent: undefined$/m)
  }
})

test("fake: the question waits on an open stdin, then takes the answer", async t => {
  const f = fresh(t, "consent")
  const child = spawn("bash", [fake, "login"], { env: f.env })
  let out = ""
  child.stdout.on("data", d => { out += d })
  const exited = new Promise(resolve => child.on("close", resolve))
  const sleep = ms => new Promise(resolve => setTimeout(resolve, ms))
  for (let waited = 0; !out.endsWith(PROMPT) && waited < 3000; waited += 50) await sleep(50)
  await sleep(300)
  assert.equal(child.exitCode, null, "it did not wait")
  assert.equal(out, CONSENT_TEXT + PROMPT, "printed more than the question")
  child.stdin.end("y")
  assert.equal(await exited, 0)
  assert.match(out, afterAnswer("enabled", URL_LINE))
})

test("fake: every login makes a new attempt", t => {
  const f = fresh(t, "signed-out")
  assert.notEqual(f.run(["login"]).stdout, f.run(["login"]).stdout)
})

test("fake: browser-continue gives a Continue link that signs in once", t => {
  const f = fresh(t, "signed-out")
  const none = f.run(["browser-continue"])
  assert.equal(none.status, 1)
  assert.equal(none.stdout, "")
  assert.match(none.stderr, /no login ran/)

  f.run(["login"])
  const link = f.run(["browser-continue"])
  expect(link, /^nordvpn:\/\/login\?action=login&exchange_token=[0-9a-f]{32}&status=done\n$/, 0, "link")
  const other = f.run(["browser-continue"]).stdout.trim()
  expect(f.run(["login", "--callback", link.stdout.trim()]), WELCOME, 0, "first use")
  expect(f.run(["account"]), /^Account information\n/, 0, "account")
  f.run(["logout"])
  expect(f.run(["login", "--callback", link.stdout.trim()]), BAD_EXCHANGE, 1, "second use")
  // No "latest attempt only" rule: an older token still works.
  expect(f.run(["login", "--callback", other]), WELCOME, 0, "the other token")
  expect(f.run(["logout"]), "You're logged out.\n", 0, "logout after the browser")

  const calls = readFileSync(join(f.dir, "calls"), "utf8")
  assert.doesNotMatch(calls, /browser-continue/)
})
