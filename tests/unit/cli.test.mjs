// Tests for Cli.js. Run: node --test tests/
import { test } from "node:test"
import assert from "node:assert/strict"
import { load } from "./load.mjs"
import { connectedText, markup } from "./fixtures.mjs"

const Cli = load("Cli.js")

test("parses a connected status", () => {
  assert.deepEqual(Cli.parseStatus(connectedText), {
    known: true, state: "connected", server: "Germany #1234", ip: "185.130.184.20",
    country: "Germany", city: "Frankfurt", group: "", received: "1.25 MiB", sent: "312.40 KiB",
    uptime: 3903, pauseLeft: -1
  })
  const double = Cli.parseStatus(`Status: Connected
Server: United Kingdom - Netherlands #10
Hostname: uk-nl10.nordvpn.com
IP: 109.70.150.97
Country: Netherlands
City: Amsterdam
Group: Double VPN
Protocol: NordLynx
Post-quantum VPN: Disabled
Transfer: 1.81 GiB received, 3.26 GiB sent
Uptime: 12 minutes 3 seconds
`)
  assert.equal(double.group, "Double VPN")
  assert.equal(double.server, "United Kingdom - Netherlands #10")
})

test("parses connecting, paused and disconnected status", () => {
  for (const [out, state, pauseLeft] of [
    ["Status: Connecting\n", "connecting", -1],
    ["Status: Paused\nPause time left: 04:32\n", "paused", 272],
    ["Status: Paused\nPause time left: 01:02:03\n", "paused", 3723],
    ["Status: Disconnected\n", "disconnected", -1]
  ]) {
    assert.deepEqual(Cli.parseStatus(out), {
      known: true, state, pauseLeft, uptime: -1, server: "", ip: "", country: "", city: "",
      group: "", received: "", sent: ""
    })
  }
})

test("tells why `nordvpn status` failed", () => {
  const red = s => `\u001b[31m${s}\u001b[0m\n`
  for (const [out, problem] of [
    ["We couldn't reach System Daemon.\n", "daemon"],
    ["Permission denied. Please grant necessary permissions to access NordVPN.\n", "access"],
    [red("Couldn't find /run/nordvpn/nordvpnd.sock. To fix the issue, you may need to reinstall the app."), "daemon"],
    [red("The NordVPN background service isn't running."), "daemon"],
    ["Couldn't access /run/nordvpn/nordvpnd.sock. To fix the issue, you may need to reinstall the app.", "access"],
    ["You're not logged in.\n", ""],
    ["", ""]
  ]) {
    assert.equal(Cli.statusProblem(out), problem, out)
    assert.equal(Cli.parseStatus(out).known, false, out)
  }
  assert.equal(Cli.statusProblem("Status: Disconnected\n"), "")
})

test("parses settings as nordvpn 6.1.1 prints them", () => {
  const s = Cli.parseSettings(`Protocol: NordLynx
Firewall: enabled
Firewall Mark: 0xe1f1
Routing: enabled
User Consent: disabled
Kill Switch: disabled
Real-time protection: enabled
Notify: enabled
Tray: disabled
Auto-connect: enabled
Meshnet: disabled
DNS: disabled
LAN Discovery: disabled
Post-quantum VPN: enabled
ARP Ignore: enabled
`)
  assert.deepEqual(s, {
    known: true, protocol: "nordlynx", killSwitch: false, protection: true, autoConnect: true,
    autoConnectCountry: "", autoConnectCity: "", autoConnectGroup: "", lanDiscovery: false,
    postQuantum: true, notify: true, tray: false, analytics: false, consent: "disabled"
  })
  assert.equal(Cli.optionOn(s, "protection"), true)
  assert.equal(Cli.optionOn(s, "killswitch"), false)
  assert.equal(Cli.optionOn(s, "constructor"), false)
  assert.equal(Cli.protocolValue("OpenVPN TCP"), "openvpn_tcp")
  assert.equal(Cli.protocolValue("OpenVPN UDP"), "openvpn_udp")
  assert.equal(Cli.protocolValue("NordWhisper"), "nordwhisper")
  assert.equal(Cli.parseSettings("We couldn't reach System Daemon.\n").known, false)
})

test("settings: the consent line gives the Analytics switch and the raw consent", () => {
  for (const [line, analytics, consent] of [
    ["User Consent: enabled", true, "enabled"],
    ["User Consent: disabled", false, "disabled"],
    ["User Consent: undefined", false, "undefined"],
    ["", false, ""]
  ]) {
    const s = Cli.parseSettings(`Protocol: NordLynx\n${line}\n`)
    assert.deepEqual([s.analytics, s.consent, Cli.optionOn(s, "analytics")], [analytics, consent, analytics], line)
  }
})

test("settings keep older protection and auto-connect target lines", () => {
  const s = Cli.parseSettings(`Protocol: OpenVPN TCP
Threat Protection Lite: enabled
Auto-connect: enabled
Auto-connect country: United States
Auto-connect city: New York
Auto-connect group: Standard_VPN_Servers
`)
  assert.deepEqual([s.protocol, s.protection, s.autoConnectCountry, s.autoConnectCity, s.autoConnectGroup],
    ["openvpn_tcp", true, "United States", "New York", "Standard_VPN_Servers"])
})

test("account: signed out, unknown, and signed in without a subscription line", () => {
  assert.deepEqual(Cli.parseAccount("You're not logged in.\n", 1), { loggedIn: false, subscription: "" })
  assert.deepEqual(Cli.parseAccount("We couldn't reach System Daemon.\n", 1), { loggedIn: null, subscription: "" })
  assert.deepEqual(Cli.parseAccount("", 0), { loggedIn: null, subscription: "" })
  assert.deepEqual(Cli.parseAccount("Account information\nEmail address: someone@example.com\n", 0),
    { loggedIn: true, subscription: "" })
  assert.deepEqual(Cli.parseAccount("Account information\nVPN Service: Active\n", 0),
    { loggedIn: true, subscription: "Active" })
})

test("parses lists of countries, cities and groups", () => {
  assert.deepEqual(Cli.parseList("Germany\nLao_Peoples_Democratic_Republic\nNetherlands\nPoland\nSweden\nUnited_Kingdom\nUnited_States\n"),
    ["Germany", "Lao_Peoples_Democratic_Republic", "Netherlands", "Poland", "Sweden", "United_Kingdom", "United_States"])
  assert.deepEqual(Cli.parseList("Chicago\nNew_York\nSeattle\n"), ["Chicago", "New_York", "Seattle"])
  assert.deepEqual(Cli.parseList("Dedicated_IP\nDouble_VPN\nOnion_Over_VPN\nStandard_VPN_Servers\nDedicated_Server\n"),
    ["Dedicated_IP", "Double_VPN", "Onion_Over_VPN", "Standard_VPN_Servers", "Dedicated_Server"])
  assert.deepEqual(Cli.parseList("Obfuscated\nStandard_VPN_Servers\nDedicated_Server\n"),
    ["Obfuscated", "Standard_VPN_Servers", "Dedicated_Server"])
  assert.deepEqual(Cli.parseList("Something went wrong.\n"), [])
  assert.deepEqual(Cli.parseList("Double_VPN,\tDouble_VPN\r\n" + markup), ["Double_VPN"])
})

test("clean removes terminal codes and control characters", () => {
  assert.equal(Cli.clean("\u001b[33mWarning\u001b[0m\u0007 text"), "Warning  text")
})

test("polls every second while open, faster while busy, else as set", () => {
  assert.equal(Cli.pollInterval(true, true, 60), 1000)
  assert.equal(Cli.pollInterval(true, false, 60), 1000)
  assert.equal(Cli.pollInterval(false, true, 60), 1500)
  assert.equal(Cli.pollInterval(false, false, 60), 60000)
  assert.equal(Cli.pollInterval(false, false, "30"), 30000)
  assert.equal(Cli.pollInterval(false, false, undefined), 10000)
  assert.equal(Cli.pollInterval(false, false, null), 10000)
  assert.equal(Cli.pollInterval(false, false, "abc"), 10000)
  assert.equal(Cli.pollInterval(false, false, 1), 3000)
  assert.equal(Cli.pollInterval(false, false, 99999), 600000)
})

test("only known values reach `nordvpn set` and `pause`", () => {
  assert.deepEqual(Cli.optionArgs("killswitch", true), ["set", "killswitch", "on"])
  assert.deepEqual(Cli.optionArgs("tray", false), ["set", "tray", "off"])
  assert.deepEqual(Cli.optionArgs("analytics", true), ["set", "analytics", "on"])
  assert.deepEqual(Cli.optionArgs("analytics", false), ["set", "analytics", "off"])
  assert.equal(Cli.optionArgs("firewall", true), null)
  assert.equal(Cli.optionArgs("constructor", true), null)
  assert.deepEqual(Cli.protocolArgs("nordwhisper"), ["set", "protocol", "nordwhisper"])
  assert.equal(Cli.protocolArgs("openvpn_udp; rm -rf ~"), null)
  assert.deepEqual(Cli.pauseArgs("15m"), ["pause", "15m"])
  assert.equal(Cli.pauseArgs("2h"), null)
})

test("a finished action: its error, what to read again", () => {
  const failed = Cli.actionResult(["connect", "de"], 1, "The specified server does not exist.\n",
    "\n \n\u001b[31mThe specified server is not available at the moment or does not support your connection settings.\u001b[0m\nMore detail.\n")
  assert.deepEqual(failed, {
    error: "The specified server is not available at the moment or does not support your connection settings.",
    rereadSettings: false, rereadGroups: false
  })
  assert.equal(Cli.actionResult(["connect"], 7, "", "").error, "nordvpn exited with 7")
  const set = Cli.actionResult(["set", "protocol", "nordlynx"], 0, "Protocol is set to 'NordLynx' successfully.\n", "")
  assert.deepEqual(set, { error: "", rereadSettings: true, rereadGroups: true })
  assert.equal(Cli.actionResult(["set", "tray", "on"], 0, "ok", "").rereadGroups, false)
  const lan = Cli.actionResult(["set", "lan-discovery", "off"], 1, "LAN discovery is already set to disabled.\n", "")
  assert.equal(lan.error, "")
})

test("action errors use the CLI's first nonempty line from stdout if stderr is empty", () => {
  for (const [args, error, rereadSettings] of [
    [["connect"], "You're not logged in.", false],
    [["connect", "de"], "The specified server does not exist.", false],
    [["pause", "5m"], "You are not connected to the VPN.", false],
    [["set", "post-quantum", "on"], "Post-quantum encryption is not compatible with OpenVPN TCP. Switch to NordLynx to use this encryption.", true]
  ]) {
    assert.deepEqual(Cli.actionResult(args, 1, error + "\n", "\n"),
      { error, rereadSettings, rereadGroups: false })
  }
})

test("status, settings, subscription and error text keep markup as plain strings", () => {
  const status = Cli.parseStatus(`Status: Connected
Server: ${markup}
IP: ${markup}
Country: ${markup}
City: ${markup}
Group: ${markup}
Transfer: <b>x</b> received, <img src=x> sent
`)
  assert.deepEqual([status.server, status.ip, status.country, status.city, status.group],
    [markup, markup, markup, markup, markup])
  assert.deepEqual([status.received, status.sent], ["<b>x</b>", "<img src=x>"])
  const settings = Cli.parseSettings(`Protocol: NordLynx
Auto-connect country: ${markup}
Auto-connect city: ${markup}
Auto-connect group: ${markup}
`)
  assert.deepEqual([settings.autoConnectCountry, settings.autoConnectCity, settings.autoConnectGroup],
    [markup, markup, markup])
  assert.deepEqual(Cli.parseAccount(`Account information\nSubscription: ${markup}\n`, 0),
    { loggedIn: true, subscription: markup })
  assert.equal(Cli.firstLine(`\n\u001b[31m${markup}\u001b[0m\n`), markup)
  assert.equal(Cli.actionResult(["connect"], 1, `${markup}\n`, "").error, markup)
})

const attempt = "https://api.nordvpn.com/v1/users/oauth/login-redirect?attempt=8c1d3a2e-5b7f-4f0e-9a51-2d6c4b7e9f10"

test("loginUrl: the page after 'Continue in the browser:', https on Nord's two hosts only", () => {
  assert.equal(Cli.loginUrl(`Continue in the browser: ${attempt}\n`), attempt)
  assert.equal(Cli.loginUrl(`\u001b[32mContinue in the browser: ${attempt}\u001b[0m`), attempt)
  for (const ok of ["https://nordvpn.com/login", "https://nordaccount.com", "https://my.nordaccount.com/x?y=1#z", "https://NordVPN.com/"])
    assert.equal(Cli.loginUrl(`Continue in the browser: ${ok}`), ok, ok)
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
    "https://nordvpn.com/" + "a".repeat(1000)            // over 1000 characters
  ]) assert.equal(Cli.loginUrl(`Continue in the browser: ${bad}`), "", bad)
  assert.equal(Cli.loginUrl(attempt), "", "no lead text")
  assert.equal(Cli.loginUrl(""), "")
})

test("isConsentLine: the first lines of NordVPN's consent question", () => {
  assert.equal(Cli.isConsentLine("We value your privacy."), true)
  assert.equal(Cli.isConsentLine("Do you allow us to collect and use limited app performance data? (y/n)Invalid response. Please answer with yes/no."), true)
  assert.equal(Cli.isConsentLine(`Continue in the browser: ${attempt}`), false)
  assert.equal(Cli.isConsentLine(""), false)
})

test("signinResult: consent asked, already signed in, a page to open, or an error", () => {
  assert.deepEqual(Cli.signinResult(0, `Continue in the browser: ${attempt}\n`, false), { url: attempt })
  // The consent flag wins over everything the process printed before it stopped.
  assert.deepEqual(Cli.signinResult(15, "We value your privacy.\n", true), { consent: true })
  assert.deepEqual(Cli.signinResult(1, "You're already logged in.\n", false), { signedIn: true })
  assert.deepEqual(Cli.signinResult(1, "You’re offline.\nWe can’t run this action without an internet connection. Please check it and try again.\n", false), { error: "signin.offline" })
  assert.deepEqual(Cli.signinResult(1, "You're offline.\n", false), { error: "signin.offline" })
  // A page on another host is not opened: the client's line is the error.
  assert.deepEqual(Cli.signinResult(0, "Continue in the browser: https://example.com/x\n", false), { error: "Continue in the browser: https://example.com/x" })
  assert.deepEqual(Cli.signinResult(1, "\nSomething went wrong.\n", false), { error: "Something went wrong." })
  assert.deepEqual(Cli.signinResult(1, `${markup}\n`, false), { error: markup })
  assert.deepEqual(Cli.signinResult(143, "", false), { error: "nordvpn exited with 143" })
})
