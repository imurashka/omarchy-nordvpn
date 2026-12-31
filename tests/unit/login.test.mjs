// Tests for Login.js. Run: node --test tests/
import { test } from "node:test"
import assert from "node:assert/strict"
import { load } from "./load.mjs"

const Login = load("Login.js")

const attempt = "https://api.nordvpn.com/v1/users/oauth/login-redirect?attempt=8c1d3a2e-5b7f-4f0e-9a51-2d6c4b7e9f10"
// An access token (the fake's default).
const token = "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855"
const ASK = "Enter access token: "
// The first line of NordVPN's consent question and its prompt, in the words of 6.2 and of 6.1.1.
const CONSENT = [
  "Before you log in, choose whether to help improve NordVPN.\r\n",
  "Your choice: [y/n]Invalid response. Please answer with yes/no.",
  "We value your privacy.\n",
  "Do you allow us to collect and use limited app performance data? (y/n)Invalid response. Please answer with yes/no."
]

test("a pasted token: letters and digits, without the spaces around them", () => {
  assert.deepEqual(Login.accessToken(token), { token })
  assert.deepEqual(Login.accessToken(` ${token}\n`), { token })
  assert.deepEqual(Login.accessToken("A".repeat(32)), { token: "A".repeat(32) })
  assert.deepEqual(Login.accessToken("a".repeat(256)), { token: "a".repeat(256) })
})

test("anything else is no token, a line break and a Ctrl key in it too", () => {
  for (const bad of [
    "", "   ", "hello world", "-x", "--token", "--callback=nordvpn://x?exchange_token=1",
    "a".repeat(31), "a".repeat(257), token.slice(0, 63) + "-", `${token} ${token}`, `${token}\u0000`, "é".repeat(64),
    `${token}\n${token}`, `${token}\u0003`, `\u0004${token}`,
    // A Continue link or the success page's address is not a token.
    "nordvpn://login?action=login&exchange_token=YWJjZGVmZ2hpams%2Bbg%3D%3D&status=done",
    "https://nordaccount.com/product/nordvpn/login/success?exchange_token=0a1b&return=1"
  ]) assert.deepEqual(Login.accessToken(bad), { error: "signin.notSecret" }, JSON.stringify(bad))
  assert.deepEqual(Login.accessToken(undefined), { error: "signin.notSecret" })
})

test("the command of a token login has no place for a token", () => {
  assert.equal(Login.TOKEN_COMMAND.filter(arg => /login/.test(arg)).join(), "nordvpn login --token")
  assert.deepEqual(Object.keys(Login.ENV), ["SHELL", "DISABLE_TUI_LOADER"])
})

test("the token goes only to the client's hidden prompt, once", () => {
  for (const asks of [
    ASK,
    // With colours, and with what is left of the client's spinner.
    "\r-\r  \r\u001b[32mEnter access token: \u001b[0m",
    "NordVPN 9.9.9 is available.\r\nSee what's changed: https://github.com/NordSecurity/nordvpn-linux/releases\r\n" + ASK
  ]) {
    assert.equal(Login.step(asks, true), "token", JSON.stringify(asks))
    assert.equal(Login.step(asks, false), "", "it has the token, or there is none")
  }
  for (const other of [
    "", "Enter access tok", "Enter access token", ASK + "\r\n", ASK + "\r\nWe couldn't log you in", "Password: ", "You're already logged in.\r\n"
  ]) assert.equal(Login.step(other, true), "", JSON.stringify(other))
})

test("the consent question and a flood stop a login, before the token too; the question is no error", () => {
  for (const question of CONSENT) {
    for (const waiting of [true, false]) assert.equal(Login.step(question, waiting), "stop", question)
    assert.equal(Login.step(question + "Your choice: [y/n]" + ASK, true), "stop", "the question goes first")
    assert.deepEqual(Login.result(137, question, ""), { consent: true })
    assert.deepEqual(Login.result(137, question, token), { consent: true })
  }
  assert.equal(Login.step(`Continue in the browser: ${attempt}`, false), "")
  assert.equal(Login.step("x".repeat(20000), true), "")
  assert.equal(Login.step("x".repeat(20001) + ASK, true), "stop")
})

test("a login in the browser: the page after 'Continue in the browser:', https on Nord's two hosts only", () => {
  const url = page => Login.result(0, `Continue in the browser: ${page}\n`, "").url
  for (const ok of [attempt, "https://nordvpn.com/login", "https://nordaccount.com", "https://my.nordaccount.com/x?y=1#z", "https://NordVPN.com/"]) assert.equal(url(ok), ok)
  assert.deepEqual(Login.result(0, `\u001b[32mContinue in the browser: ${attempt}\u001b[0m`, ""), { url: attempt })
  for (const bad of [
    "http://api.nordvpn.com/v1/x",                      // not https
    "https://nordvpn.com.example.com/x",                // another host
    "https://examplenordvpn.com/x",
    "https://evil.com@nordvpn.com/x",                    // user info
    "https://nordvpn.com:8443/x",                        // a port
    "https://nordvpn.evil/x",
    "javascript:alert(1)",
    "https://nordvpn.com/\u0001x",                       // a control character
    "https://nordvpn.com/é",                             // not ASCII
    "https://nordvpn.com/" + "a".repeat(1000),           // over 1000 characters
    "https://evil.example\\.nordvpn.com/x",             // a browser reads a backslash as a slash
  ]) assert.equal(url(bad), undefined, bad)
  assert.equal(Login.result(0, attempt, "").url, undefined, "no lead text")
  // It is not opened then: the client's line is the error, without the link. Nor after an exit code, or for a pasted token.
  for (const [code, page, pasted] of [[0, "https://example.com/x", ""], [1, attempt, ""], [1, attempt, token]])
    assert.deepEqual(Login.result(code, `Continue in the browser: ${page}\n`, pasted), { error: "Continue in the browser." })
})

test("a login that did not work, in the browser", () => {
  const markup = "<b>x</b><img src=x>"
  assert.deepEqual(Login.result(1, "You're already logged in.\n", ""), { signedIn: true })
  assert.deepEqual(Login.result(1, "You’re offline.\nWe can’t run this action without an internet connection. Please check it and try again.\n", ""), { error: "signin.offline" })
  assert.deepEqual(Login.result(1, "You're offline.\n", ""), { error: "signin.offline" })
  assert.deepEqual(Login.result(1, "\nSomething went wrong.\n", ""), { error: "Something went wrong." })
  assert.deepEqual(Login.result(1, `${markup}\n`, ""), { error: markup })
  assert.deepEqual(Login.result(143, "", ""), { error: "nordvpn exited with 143" })
  // The login has no link to the Support Center, so NordVPN's sentence about it stays.
  const noServers = "It's not you, it's us. We're having trouble reaching our servers. If the issue persists, please contact our customer support."
  assert.deepEqual(Login.result(1, noServers + "\n", ""), { error: noServers })
  assert.deepEqual(Login.result(1, `${attempt}\nRenew now: https://my.nordaccount.com/plans/?trusted_pass_token=0a1b2c.\n`, ""), { error: "Renew now." }, "no link shows")
})

test("a pasted token logs in at exit code 0; the client's refusals have the panel's words; the token never shows", () => {
  const welcome = "Welcome to NordVPN! You can now connect to the VPN by using 'nordvpn connect'.\n"
  const result = (code, out) => Login.result(code, out, token)
  assert.deepEqual(result(0, welcome), { signedIn: true })
  // NordVPN's API failed with HTTP 500: only the prompt, and exit code 0.
  assert.deepEqual(result(0, "Enter access token: \r\n"), { error: "signin.timeout" })
  // Without a token, exit code 0 needs the page to open.
  assert.deepEqual(Login.result(0, welcome, ""), { error: "Welcome to NordVPN! You can now connect to the VPN by using 'nordvpn connect'." })
  assert.deepEqual(result(1, "You're already logged in.\n"), { signedIn: true })
  for (const refused of [
    "We couldn't log you in - the access token is not valid. Please check if you've entered the token correctly. If the issue persists, contact our customer support.",
    "Username or password is not correct. Please try again.",
    "We couldn’t log you in. Make sure your credentials are correct. If you have turned on MFA, log in using the 'nordvpn login' command."
  ]) assert.deepEqual(result(1, refused + "\n"), { error: "signin.badToken" }, refused)
  assert.deepEqual(result(1, "You’re offline.\n"), { error: "signin.offline" })
  assert.deepEqual(result(1, "You\ufffd\ufffd\ufffdre offline.\r\n"), { error: "signin.offline" })
  assert.deepEqual(result(1, "Something went wrong.\n"), { error: "Something went wrong." })
  assert.deepEqual(result(1, `Bad value ${token}\n`), { error: "nordvpn exited with 1" })
  assert.deepEqual(result(1, `${"Bad value ".repeat(18)}${token}\n`), { error: "nordvpn exited with 1" }, "not a part of it either, where the line is cut")
  // As a terminal gets it: the prompt is no error, and the lines end with \r\n.
  assert.deepEqual(result(1, "Enter access token: \r\n\u001b[31mWe couldn't log you in - the access token is not valid. Please check it.\r\n\u001b[0m"), { error: "signin.badToken" })
  assert.deepEqual(result(1, "Enter access token: \r\n\u001b[31mSomething went wrong.\r\n\u001b[0m"), { error: "Something went wrong." })
  assert.deepEqual(result(1, "Enter access token: \r\n"), { error: "nordvpn exited with 1" })
  const newer = "\u001b[33mNordVPN 9.9.9 is available.\nSee what's changed: https://github.com/NordSecurity/nordvpn-linux/releases\r\n\u001b[0m"
  assert.deepEqual(result(1, newer + "Enter access token: \r\n\u001b[31mSomething went wrong.\r\n\u001b[0m"), { error: "Something went wrong." })
  assert.deepEqual(result(1, newer + "\u001b[31mSomething went wrong.\r\n\u001b[0m"), { error: "Something went wrong." })
  assert.deepEqual(result(0, "Enter access token: \r\n\u001b[32m" + welcome + "\u001b[0m"), { signedIn: true })
})

test("no line of a login is long enough to stop the shell", () => {
  const began = Date.now()
  for (const line of ["x".repeat(200000), "a:".repeat(100000), " ".repeat(200000) + "x", "If the issue persists,".repeat(9000), "x://".repeat(50000)]) {
    Login.step(line, true)
    Login.result(1, line, token)
    Login.result(0, "Continue in the browser: " + line, "")
  }
  assert.ok(Date.now() - began < 1000, "took " + (Date.now() - began) + " ms")
})
