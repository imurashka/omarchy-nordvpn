// Compares the real NordVPN client of the day with what the panel expects:
// docs/nordvpn-cli.md, the one list of its texts, and the parser
// app/logic/Cli.js. .github/workflows/weekly.yml runs it, in a container set
// up by client-setup.sh:
//   podman run --rm --cap-add NET_ADMIN -v "$PWD:/repo:ro" -w /repo archlinux \
//     bash -c '.github/ci/client-setup.sh && node .github/ci/client-check.mjs'
// It needs root and starts the daemon itself, signed out: no Nord account. What
// only a signed-in client prints is looked for in the client's files. Every
// difference is printed with both sides, and one is enough to exit with 1.
import { spawn, spawnSync } from "node:child_process"
import { appendFileSync, existsSync, openSync, readFileSync, writeFileSync } from "node:fs"
import { load } from "../../tests/unit/load.mjs"
import { block, doc, networkCalls, networkValues, outputPattern, pattern, quoted, rows, said, section, table } from "../../tests/unit/page.mjs"

const Cli = load("Cli.js")
const Answer = load("Answer.js")
const PAGE = "docs/nordvpn-cli.md"
const API = "api.nordvpn.com"
const LOG = "/tmp/nordvpnd.log"
const FILES = ["/usr/bin/nordvpn", "/usr/bin/nordvpnd", "/usr/share/applications/nordvpn.desktop"]

if (existsSync("/run/nordvpn/nordvpnd.sock")) {
  console.error("A NordVPN daemon runs here already. Run this in a container of its own.")
  process.exit(2)
}

const sleep = ms => new Promise(resolve => setTimeout(resolve, ms))
const short = text => text.trimEnd().split("\n").slice(0, 20).join("\n").slice(0, 1500)

// --- what differs ------------------------------------------------------------

const problems = []
let compared = 0

// Of two outputs of several lines only the lines that differ are kept.
function compare(what, same, expected, found) {
  compared++
  if (same) return true
  const lines = [String(expected).trimEnd().split("\n"), String(found).trimEnd().split("\n")]
  const only = [lines[0].filter(l => !lines[1].includes(l)), lines[1].filter(l => !lines[0].includes(l))]
  const [left, right] = only[0].length && only[1].length ? only : lines
  problems.push({ what, expected: short(left.join("\n")), found: short(right.join("\n")), all: String(expected) })
  return false
}

// What the panel reads from the client's answer.
function reads(what, found, expected) {
  compare("The panel reads " + what, found === expected, JSON.stringify(expected), JSON.stringify(found))
}

// --- the client --------------------------------------------------------------

// Everything the client printed in this run.
let seen = ""

function nordvpn(args, options = {}) {
  const began = Date.now()
  const list = typeof args === "string" ? args.split(" ") : args
  const r = spawnSync("nordvpn", list, { input: "", encoding: "utf8", timeout: 60000, ...options })
  if (r.error && !r.stdout) throw r.error
  seen += r.stdout + "\n"
  const name = "`nordvpn " + list.join(" ") + "`"
  if (r.stderr) compare(name + ", stderr", false, "nothing", r.stderr)
  return { name, out: r.stdout, rc: r.status, ms: Date.now() - began }
}

// The panel's own login with a token (Cli.TOKEN_LOGIN), in the terminal that
// script(1) gives it, step by step as the panel does it. `asked`: the token
// went to the hidden prompt. It ends with the client, or after 40 s.
function tokenLogin(token) {
  return new Promise((resolve, reject) => {
    const [command, ...args] = Cli.TOKEN_LOGIN
    const child = spawn(command, args, { env: { ...process.env, ...Cli.LOGIN_ENV } })
    const limit = setTimeout(() => child.kill("SIGKILL"), 40000)
    let out = "", asked = false
    const read = data => {
      out += data
      const step = Cli.loginStep(out, !asked)
      if (step === "consent" || step === "flood") child.kill("SIGKILL")
      else if (step === "token") { asked = true; child.stdin.write(token + "\n") }
    }
    child.stdout.on("data", read)
    child.stderr.on("data", read)
    child.on("error", reject)
    child.on("close", rc => {
      clearTimeout(limit)
      seen += out.replaceAll("\r", "") + "\n"
      // As without a terminal: no colours, and the ends of its lines.
      resolve({ name: "`nordvpn login --token` in a terminal", out: Cli.stripAnsi(out).replaceAll("\r", ""), rc, asked })
    })
  })
}

const readSettings = () => Cli.parseSettings(nordvpn("settings").out)

// The client printed `text` of the page: a RegExp, or a whole output.
function prints(r, text, rc, shown = text) {
  const same = text instanceof RegExp ? text.test(r.out) : r.out === text
  return compare(r.name, same && r.rc === rc, `${String(shown).trimEnd()}\n(exit ${rc})`, `${r.out.trimEnd()}\n(exit ${r.rc})`)
}
const printsCell = (r, cell, rc) => prints(r, outputPattern(cell), rc, quoted(cell).join("\n"))
const printsLine = (r, line, rc) => prints(r, line + "\n", rc)

async function startDaemon() {
  const log = openSync(LOG, "w")
  const daemon = spawn("nordvpnd", { stdio: ["ignore", log, log] })
  let gone = ""
  daemon.on("error", e => { gone = String(e) })
  for (let waited = 0; waited < 30000 && !gone; waited += 200) {
    await sleep(200)
    if (daemon.exitCode !== null) gone = "it ended with " + daemon.exitCode
    else if (spawnSync("nordvpn", ["status"]).status === 0) return daemon
  }
  console.error(`The daemon does not answer (${gone || "after 30 s"}). Its log:\n` + readFileSync(LOG, "utf8").split("\n").slice(-30).join("\n"))
  process.exit(1)
}

// --- the version ---------------------------------------------------------------

const written = /NordVPN CLI (\d+\.\d+\.\d+)/.exec(doc)[1]
const version = nordvpn("--version")
const installed = (/\d+\.\d+\.\d+/.exec(version.out) || [short(version.out)])[0]
console.log(`NordVPN ${installed}; ${PAGE} describes ${written}.`)
const sameVersion = compare("The version", installed === written, `${written}, the version ${PAGE} describes`,
  `${installed}. What changed: https://github.com/NordSecurity/nordvpn-linux/compare/${written}...${installed}`)

// --- the daemon stopped, a user without access, a fresh install ------------------

let r = nordvpn("status")
prints(r, block("Rules for every command", 0), 1)
reads("a stopped service", Cli.statusProblem(r.out), "daemon")

// In the US, Canada, Japan and Australia the daemon grants the analytics consent
// by itself, and GitHub's runners are there. It asks NordVPN's API where it is,
// so the API is out of reach until the question was asked: then it is asked.
const hosts = readFileSync("/etc/hosts", "utf8")
appendFileSync("/etc/hosts", `\n127.0.0.1 ${API}\n`)
const daemon = await startDaemon()

r = nordvpn("status", { uid: 65534, gid: 65534, env: { ...process.env, HOME: "/tmp" } })
prints(r, block("Rules for every command", 1), 1)
reads("a user without access", Cli.statusProblem(r.out), "access")

r = nordvpn("settings")
prints(r, block("`settings`"), 0)
const settings = Cli.parseSettings(r.out)
reads("the protocol of a fresh install", settings.protocol, "nordlynx")
reads("the consent of a fresh install", settings.consent, "undefined")

r = nordvpn("status")
printsLine(r, said("Status: Disconnected"), 0)
reads("the status", Cli.parseStatus(r.out).known && Cli.parseStatus(r.out).state, "disconnected")
r = nordvpn("account")
printsLine(r, said("You're not logged in."), 1)
reads("a client that is signed out", Cli.parseAccount(r.out, r.rc).loggedIn, false)

const question = block("The consent question")
const prompt = quoted(/Then the prompt.*/.exec(section("The consent question"))[0])[0]
r = await tokenLogin("y".repeat(64))
reads("the consent question before a pasted token", Cli.asksConsent(r.out), true)
reads("no prompt for the token there", r.asked, false)
await sleep(500)
reads("a client that ends with its terminal", spawnSync("pgrep", ["-r", "D,R,S", "-x", "nordvpn"], { encoding: "utf8" }).stdout, "")
reads("the consent after it", readSettings().consent, "undefined")
r = nordvpn("login", { input: "n\n" })
const asked = question + prompt + said("Analytics has been successfully set to 'disabled'.") + "\n"
compare(r.name + ", the consent not given yet", r.out.startsWith(asked), asked, r.out)
reads("the first line of the consent question", Cli.asksConsent(r.out.split("\n")[0]), true)
reads("the prompt of the consent question", Cli.asksConsent(r.out.split("\n").find(l => l.includes("Analytics has been")) || ""), true)
writeFileSync("/etc/hosts", hosts)

// Asked with a closed stdin, the question comes again and again; maxBuffer ends it.
r = nordvpn("set analytics", { maxBuffer: 20000 })
const loops = question.replace(/^Before you log in, choose/, "Choose") + (said("Your choice: [y/n]Invalid response. Please answer with yes/no.") + "\n").repeat(3)
compare(r.name + ", with a closed stdin", r.out.startsWith(loops), loops, r.out)

// --- the tables of the page ------------------------------------------------------

// The rows a client can print signed out: the calls that lead there from the
// default settings, the last one is compared. The texts of the other rows are
// looked for in the client's files, below.
const signedOut = {
  "`connect`": { "signed out": ["connect de"] },
  "`disconnect`": { "disconnected, signed out too": ["disconnect"] },
  "`pause`": { "disconnected, or paused already": ["pause 5m"], "no duration or another one": ["pause 10m"] },
  "The protocol and post-quantum encryption": {
    "post-quantum on: `set protocol openvpn_udp`": ["set protocol openvpn_udp"],
    "post-quantum on: `set protocol openvpn_tcp`": ["set protocol openvpn_tcp"],
    "post-quantum on: `set protocol nordwhisper`": ["set protocol nordwhisper"],
    "OpenVPN or NordWhisper: `set post-quantum on`": ["set post-quantum off", "set protocol openvpn_udp", "set post-quantum on"],
    "OpenVPN or NordWhisper: `set post-quantum off`": ["set post-quantum off", "set protocol nordwhisper", "set post-quantum off"]
  },
  "`set analytics on|off`": {
    "the other value": ["set analytics off", "set analytics TRUE"],
    "the same value": ["set analytics off", "set analytics 0"],
    "any, a value not in the lists": ["set analytics yes"],
    "any, two values": ["set analytics on off"]
  },
  "`login --callback <link>`": {
    "no argument": ["login --callback"],
    "a scheme other than `nordvpn`": ["login --callback https://nordaccount.com/?exchange_token=abc"],
    "a `nordvpn://` link without `exchange_token`": ["login --callback nordvpn://login?action=login&status=done"]
  },
  "`login --token <token>`": {
    "no argument or `\"\"`": ["login --token"],
    "only spaces": [["login", "--token", "   "]]
  },
  "`logout`": { "signed out": ["logout"] },
  ...networkCalls
}

function rowOf(title, key) {
  const row = rows(title).find(x => x.key === key)
  if (!row) throw new Error(`${PAGE}: the table ${title} has no row "${key}"`)
  return row
}

for (const [title, calls] of Object.entries(signedOut)) {
  for (const [key, list] of Object.entries(calls)) {
    const row = rowOf(title, key)
    nordvpn("set defaults")
    for (const call of list.slice(0, -1)) nordvpn(call)
    const r = nordvpn(list.at(-1))
    printsCell({ ...r, name: `${r.name} (${key})` }, row.output, row.rc)
  }
}

// Each `set`: the row's value is new, then it is there already.
for (const [cell, fresh, again] of table("`set`")) {
  const name = /`([\w-]+)/.exec(cell)[1]
  // Auto-connect is refused, below; analytics has a table of its own.
  if (name === "autoconnect" || name === "analytics") continue
  const rc = Number(/rc (\d)/.exec(again)[1])
  nordvpn("set defaults")
  if (name === "protocol") {
    nordvpn("set post-quantum off")
    printsCell(nordvpn("set protocol openvpn_udp"), fresh, 0)
    nordvpn("set protocol nordlynx")
    printsCell(nordvpn("set protocol nordlynx"), again, rc)
  } else {
    const [value, other] = /enabled/.test(fresh) ? ["on", "off"] : ["off", "on"]
    nordvpn(`set ${name} ${other}`)
    printsCell(nordvpn(`set ${name} ${value}`), fresh, 0)
    printsCell(nordvpn(`set ${name} ${value}`), again, rc)
    if (name === "killswitch") nordvpn("set killswitch off")
  }
}

nordvpn("set defaults")
nordvpn("set firewall off")
reads("the settings with the firewall off", readSettings().known, true)
printsLine(nordvpn("set killswitch on"), said("Firewall must be enabled to use 'Kill Switch'."), 0)
nordvpn("set firewall on")
nordvpn("set killswitch on")
printsLine(nordvpn("set firewall off"), said("Firewall is currently used by Kill Switch. Disable it first."), 0)
nordvpn("set killswitch off")
for (const value of ["on", "off"]) printsLine(nordvpn("set autoconnect " + value), "You're not logged in.", 1)
printsLine(nordvpn("set tray maybe"), said("The command you entered is not valid. Run 'nordvpn set <name> --help' to view available options.").replace("<name>", "tray"), 1)

// --- what the panel asks for, and what it reads then -------------------------------

for (const [name, field] of Object.entries(Cli.OPTIONS)) {
  if (name === "autoconnect") continue
  // `settings` prints it with NordWhisper only, which post-quantum refuses.
  if (name === "ech") for (const args of ["set post-quantum off", "set protocol nordwhisper"]) nordvpn(args)
  for (const on of [true, false]) {
    nordvpn(Cli.optionArgs(name, on))
    reads(`\`${name}\` after a \`set\``, readSettings()[field], on)
  }
}
const groups = quoted(/`groups` follows the protocol.*/.exec(doc)[0]).filter(t => t.includes("Standard_VPN_Servers"))
for (const protocol of Cli.PROTOCOLS) {
  nordvpn(Cli.protocolArgs(protocol))
  reads("the protocol after a `set`", readSettings().protocol, protocol)
  reads("the server groups with " + protocol, Cli.parseList(nordvpn("groups").out).sort().join(" "), groups[protocol === "nordwhisper" ? 1 : 0].split(" ").sort().join(" "))
}
for (const duration of Cli.PAUSES) printsLine(nordvpn(Cli.pauseArgs(duration)), said("You are not connected to the VPN."), 1)
reads("the countries", Cli.parseList(nordvpn("countries").out).includes("Poland"), true)

// The network settings and the allowlist.
for (const [calls, values] of networkValues) {
  nordvpn("set defaults")
  for (const call of calls) nordvpn(call)
  const read = readSettings()
  for (const [field, value] of Object.entries(values)) reads(`\`${field}\` after \`${calls.join("`, `")}\``, JSON.stringify(read[field]), JSON.stringify(value))
}
nordvpn("set defaults")
for (const args of ["port 22", "port 80 protocol UDP", "ports 3000 3010", "ports 3011 3020 protocol TCP"]) nordvpn("allowlist add " + args)
r = nordvpn("settings")
const ports = block("`settings`", 2)
compare(r.name + ", ports", r.out.endsWith(ports), ports, r.out)
// The question about the subnets a range covers: with a closed stdin it is a yes.
const overlap = block("`allowlist`").trimEnd()
const wide = ["allowlist", "add", "subnet", "192.0.0.0/16"]
nordvpn("allowlist add subnet 192.0.2.0/24")
prints(nordvpn(wide, { input: "n\n" }), overlap, 0)
reads("the subnets after a no", readSettings().allowedSubnets.join(" "), "192.0.2.0/24")
prints(nordvpn(wide), overlap + "Subnet 192.0.0.0/16 has been successfully added to the allowlist.\n", 0)
reads("the subnets after no answer", readSettings().allowedSubnets.join(" "), "192.0.0.0/16")

// What a switch deletes. The panel must know it from `settings` before the press:
// it asks about the subnets the daemon removes, and about no other.
const listed = () => (nordvpn("settings").out.match(/^\t.+$/gm) || []).map(l => l.trim())
const lost = (key, call) => {
  const row = rowOf("What a switch deletes", key)
  printsCell(nordvpn(call), row.output, row.rc)
}
nordvpn("set defaults")
nordvpn("set dns 1.1.1.1 8.8.8.8")
for (const subnet of ["8.8.8.0/24", "192.168.1.0/24"]) nordvpn("allowlist add subnet " + subnet)
r = nordvpn("settings")
const own = block("`settings`", 1)
compare(r.name + ", DNS servers and subnets", own.trimEnd().split("\n").every(l => r.out.split("\n").includes(l)), own, r.out)
reads("DNS servers of the user's own", Cli.deletesOwn(readSettings(), "protection"), true)
reads("private subnets", Cli.deletesOwn(readSettings(), "lan-discovery"), true)
lost("DNS servers of the user's own: `set protection on`", "set protection on")
reads("DNS servers that are gone", readSettings().dns.length, 0)
nordvpn("set protection off")
reads("DNS servers after the switch is off again", readSettings().dns.length, 0)
lost("private subnets on the allowlist: `set lan-discovery on`", "set lan-discovery on")
reads("the subnets that stay", listed().join(" "), "8.8.8.0/24")
reads("the subnets that stay, by the parser", readSettings().allowedSubnets.join(" "), "8.8.8.0/24")
for (const subnet of ["9.255.255.0/24", "10.0.0.0/24", "10.255.255.0/24", "11.0.0.0/24", "100.64.0.0/24", "172.15.255.0/24", "172.16.0.0/24",
  "172.31.255.0/24", "172.32.0.0/24", "192.167.255.0/24", "192.168.0.0/24", "192.169.0.0/24", "169.253.255.0/24", "169.254.1.0/24", "169.255.0.0/24"]) {
  nordvpn("set defaults")
  nordvpn("allowlist add subnet " + subnet)
  reads("the subnet " + subnet, listed().join(" "), subnet)
  const asks = Cli.deletesOwn(readSettings(), "lan-discovery")
  nordvpn("set lan-discovery on")
  reads(`\`${subnet}\`: whether LAN discovery deletes it`, asks, listed().length === 0)
}
nordvpn("set defaults")
nordvpn("set dns 1.1.1.1")
nordvpn("allowlist add subnet 8.8.8.0/24")

printsLine(nordvpn("set defaults"), said("Settings were successfully restored to defaults."), 0)
prints(nordvpn("settings"), block("`settings`").replace("User Consent: undefined", "User Consent: disabled"), 0)

// --- a sign-in that fails ------------------------------------------------------------

// These ask NordVPN's API, in this order: the second needs the first. An API
// that does not answer, or not so many times (HTTP 429), says nothing about the
// client, so it is a warning.
nordvpn("set analytics off")
const WRONG = "0".repeat(64)
for (const [title, key, call, read] of [
  ["`login` (browser) and `register`", "signed out, Kill Switch on or off", "login",
    r => reads("the page to sign in on", Cli.signinResult(r.rc, r.out, false, "").url?.startsWith(`https://${API}/`), true)],
  ["`login --callback <link>`", "an unknown or used exchange token", "login --callback nordvpn://login?action=login&exchange_token=abc&status=done"],
  ["`login --token <token>`", "wrong, revoked or too long", "login --token abc",
    r => reads("a wrong token", Cli.signinResult(r.rc, r.out, false, "abc").error, "signin.badToken")],
  ["`login --token <token>`", "wrong, revoked or too long", () => tokenLogin(WRONG), r => {
    reads("the hidden prompt", r.asked, true)
    reads("a wrong token at the hidden prompt", Cli.signinResult(r.rc, r.out, false, WRONG).error, "signin.badToken")
    reads("no token in what the client prints", r.out.includes(WRONG), false)
  }]
]) {
  const row = rowOf(title, key)
  let r, refused
  for (let tries = 0; tries < 3; tries++) {
    if (tries > 0) await sleep(10000)
    const from = readFileSync(LOG).length
    r = typeof call === "function" ? await call() : nordvpn(call)
    refused = outputPattern(row.output).test(r.out) ? null
      : /Response: HTTP\/[\d.]+ (?:429|5\d\d)|dial tcp.*|no such host|i\/o timeout/.exec(readFileSync(LOG).subarray(from).toString())
    if (!refused) break
  }
  if (refused) {
    console.log(`${process.env.GITHUB_ACTIONS ? "::warning title=The sign-in was not compared::" : ""}NordVPN's API did not answer ${r.name}: ${refused[0]}`)
    break
  }
  printsCell({ ...r, name: `${r.name} (${key})` }, row.output, row.rc)
  read?.(r)
}

// --- a daemon that hangs, and one that is killed ----------------------------------------

const hangs = table("When the daemon does not answer").find(row => row[0] === "frozen (SIGSTOP)")
const seconds = Number(/([\d.]+) s/.exec(hangs[2])[1])
daemon.kill("SIGSTOP")
r = nordvpn("status")
printsCell(r, hangs[1], 1)
reads("a daemon that hangs", Answer.next(Answer.none(), { code: r.rc, out: r.out }, 0).problem, "silent")
compare(r.name + ", a daemon that hangs: the wait", Math.abs(r.ms / 1000 - seconds) < 5, seconds + " s", r.ms / 1000 + " s")
daemon.kill("SIGKILL")

// --- the texts of a client that is signed in ---------------------------------------------

// Every text of the page was printed above, or a file of the client holds it. A
// text the client puts together is there in pieces, so it is cut where its
// values are, and what is not there whole is looked for sentence by sentence.
const files = FILES.map(f => readFileSync(f))
// The client writes the errors of its libraries with a capital letter.
const held = text => [text, text[0].toLowerCase() + text.slice(1)].some(t => files.some(f => f.includes(t)))
const VALUES = /^[A-Z][\w -]+(?= (?:(?:has been successfully|is already) set to|is currently used by))|(?<=is currently used by )[\w ]+|'[^']*'|`[^`]*`|\b\d+m\b|\b[A-Z][a-z]+ #\d+ \([a-z0-9.]+\)|OpenVPN \((?:UDP|TCP)\)|NordWhisper|NordLynx|<[^>]+>|\[\.\.\.\]|\.\.\.!?$|https?:\S+/
const words = text => text.trim().length >= 5

function missing(text) {
  if (new RegExp("^" + pattern(text), "m").test(seen)) return []
  // `Key: value`, a line of `status` or `account`: a format of its own, a name
  // of several words, or a name put into the format of the value.
  const [, key, value] = /^([A-Z][^:.]*):(?: (\S+).*(?<!\.)$|$)/.exec(text) || []
  if (key) {
    const own = [": %s\n", ": %s "].some(format => held(key + format)) || key.includes(" ") && held(key + ":")
    return own || value && held(key) && held("%s: " + value) ? [] : [key + ":"]
  }
  return text.split(VALUES).filter(words).flatMap(piece => held(piece.trim()) ? []
    : piece.split(/(?<=[.:])\s+/).map(s => s.replace(/[.:]$/, "").trim()).filter(words).filter(s => !held(s)))
}

// The page up to the fake, without the texts of an older client and those a
// difference above names already. A quoted text is the client's when it starts
// with a capital letter and has a space, or is the name of a line (`Group:`).
let title = ""
const looked = new Set(groups)
const lines = doc.split("\n## The fake's deviations\n")[0].split("\n")
let inBlock = false
for (const line of lines) {
  if (/^ *```$/.test(line)) { inBlock = !inBlock; continue }
  if (/^#+ /.test(line)) title = line.replace(/^#+ /, "")
  if (/^6\.1\.1 /.test(line)) continue
  for (const text of inBlock ? [line.trim()] : quoted(line).map(t => t.trim())) {
    if (!/^[A-Z].*( |:$)/.test(text) || /[{}|]/.test(text) || looked.has(text)) continue
    looked.add(text)
    if (problems.some(p => p.all.includes(text))) continue
    const gone = missing(text)
    compare(`A text under "${title}"`, gone.length === 0, text, "no file of the client holds: " + gone.join(" / "))
  }
}

// --- the answer ------------------------------------------------------------------------------

if (problems.length === 0) {
  console.log(`It does what the page says and what the panel expects: ${compared} things compared.`)
  process.exit(0)
}
const others = problems.length - (sameVersion ? 0 : 1)
const verdict = others > 0 ? `NordVPN ${installed} differs from what the panel expects in ${problems.length} of ${compared} things.`
  : `NordVPN ${installed} is new, and the other ${compared - 1} things compared are as ${PAGE} says. Try it signed in, then raise the version there.`
const indent = text => text.split("\n").map(l => "    " + l).join("\n")
const report = problems.map(p => `${p.what}\n  expected:\n${indent(p.expected)}\n  the client:\n${indent(p.found)}`)
console.log("\n" + report.join("\n\n") + "\n\n" + verdict)
if (process.env.GITHUB_ACTIONS) {
  const escape = s => s.replaceAll("%", "%25").replaceAll("\r", "%0D").replaceAll("\n", "%0A")
  console.log("::error title=The NordVPN client changed::" + escape([verdict, ...report].join("\n\n")))
  appendFileSync(process.env.GITHUB_STEP_SUMMARY, `## ${verdict}\n\n` + report.map(t => "```\n" + t + "\n```").join("\n") + "\n")
}
process.exit(1)
