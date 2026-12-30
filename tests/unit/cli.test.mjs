// Tests for Cli.js. Run: node --test tests/
import { test } from "node:test"
import assert from "node:assert/strict"
import { readFileSync } from "node:fs"
import { load } from "./load.mjs"
import { markup } from "./fixtures.mjs"
import { block, said } from "./page.mjs"

const Cli = load("Cli.js")

test("parses a connected status", () => {
  assert.deepEqual(Cli.parseStatus(block("`status`", 1)), {
    known: true, state: "connected", server: "Poland #277", host: "pl277.nordvpn.com", ip: "187.15.162.116",
    country: "Poland", city: "Warsaw", group: "", protocol: "nordlynx", postQuantum: false, ech: false, received: "15.61 MiB", sent: "16.41 MiB",
    uptime: 2697, pauseLeft: -1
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
  // Post-quantum encryption shows with every protocol, ECH with NordWhisper only.
  const tunnel = lines => { const s = Cli.parseStatus("Status: Connected\n" + lines); return [s.postQuantum, s.ech] }
  assert.deepEqual([tunnel("Post-quantum VPN: Enabled\n"), tunnel("Post-quantum VPN: Disabled\nECH: Enabled\n"), tunnel("")], [[true, false], [false, true], [false, false]])
  assert.equal(double.server, "United Kingdom - Netherlands #10")
})

test("the uptime: any units, the singular too", () => {
  assert.deepEqual(["1 week 2 days 5 seconds", "1 hour 5 minutes 3 seconds", ""].map(Cli.parseUptime), [777605, 3903, -1])
})

test("parses connecting, paused and disconnected status", () => {
  for (const [out, state, pauseLeft] of [
    ["Status: Connecting\n", "connecting", -1],
    [block("`status`"), "paused", 298],
    ["Status: Paused\nPause time left: 01:02:03\n", "paused", 3723],
    ["Status: Disconnected\n", "disconnected", -1]
  ]) {
    assert.deepEqual(Cli.parseStatus(out), {
      known: true, state, pauseLeft, uptime: -1, server: "", host: "", ip: "", country: "", city: "",
      group: "", protocol: "", postQuantum: false, ech: false, received: "", sent: ""
    })
  }
})

test("a word after Status: that is new here is unknown, never disconnected", () => {
  for (const word of ["Reconnecting", "Unknown", markup, ""]) {
    const status = Cli.parseStatus(`Status: ${word}\n`)
    assert.deepEqual([status.known, status.state], [false, "unknown"], word)
  }
})

test("tells why `nordvpn status` failed", () => {
  const red = s => `\u001b[31m${s}\u001b[0m\n`
  for (const [out, problem] of [
    // The client's word for any other failure, a frozen daemon first of all.
    ["We couldn't reach System Daemon.\n", ""],
    [said("Permission denied. Please grant necessary permissions before using the application by executing the following commands:") + "\n", "access"],
    [red("Couldn't find /run/nordvpn/nordvpnd.sock. To fix the issue, you may need to reinstall the app."), "daemon"],
    [red("The NordVPN background service isn't running."), "daemon"],
    ["Couldn't access /run/nordvpn/nordvpnd.sock. To fix the issue, you may need to reinstall the app.", "access"],
    ["You're not logged in.\n", ""],
    ["", ""]
  ]) {
    assert.equal(Cli.statusProblem(out), problem, out)
    assert.equal(Cli.parseStatus(out).known, false, out)
    assert.equal(Cli.parseStatus(out).state, "unknown", out)
  }
  assert.equal(Cli.statusProblem("Status: Disconnected\n"), "")
})

test("parses settings as nordvpn 6.2.1 prints them", () => {
  const s = Cli.parseSettings(block("`settings`"))
  assert.deepEqual(s, {
    known: true, protocol: "nordlynx", killSwitch: false, firewall: true, protection: false, autoConnect: false,
    lanDiscovery: false,
    postQuantum: true, notify: true, tray: true, analytics: false, consent: "undefined",
    firewallMark: "0xe1f1", routing: true, arpIgnore: true, ech: null, dns: [], allowedPorts: [], allowedSubnets: []
  })
  const other = Cli.parseSettings("Kill Switch: enabled\nReal-time protection: enabled\nNotify: disabled\nTray: disabled\nAuto-connect: enabled\nLAN Discovery: enabled\nPost-quantum VPN: disabled\n")
  assert.deepEqual([other.killSwitch, other.protection, other.notify, other.tray, other.autoConnect, other.lanDiscovery, other.postQuantum], [true, true, false, false, true, true, false])
  assert.equal(Cli.optionOn(s, "notify"), true)
  assert.equal(Cli.optionOn(s, "killswitch"), false)
  assert.equal(Cli.optionOn(s, "constructor"), false)
  assert.equal(Cli.protocolValue("OpenVPN (TCP)"), "openvpn_tcp")
  assert.equal(Cli.protocolValue("OpenVPN (UDP)"), "openvpn_udp")
  assert.equal(Cli.protocolValue("NordWhisper"), "nordwhisper")
  assert.equal(Cli.parseSettings("We couldn't reach System Daemon.\n").known, false)
})

test("settings: the network settings and the allowlist, changed", () => {
  const s = Cli.parseSettings(`Protocol: NordWhisper
Firewall: disabled
Firewall Mark: 0xab
Routing: disabled
DNS: 9.9.9.9, 1.1.1.1
ECH: enabled
ARP Ignore: disabled
Allowlisted ports:
             22 (UDP|TCP)
             80 (UDP)
    3000 - 3010 (UDP|TCP)
   40000 - 65535 (TCP)
Allowlisted subnets:
\t192.0.2.77/24
\t0.0.0.0/0
`)
  assert.deepEqual([s.firewall, s.firewallMark, s.routing, s.arpIgnore, s.ech, s.dns], [false, "0xab", false, false, true, ["9.9.9.9", "1.1.1.1"]])
  assert.deepEqual(s.allowedPorts, [
    { from: 22, to: 22, protocols: ["UDP", "TCP"] }, { from: 80, to: 80, protocols: ["UDP"] },
    { from: 3000, to: 3010, protocols: ["UDP", "TCP"] }, { from: 40000, to: 65535, protocols: ["TCP"] }
  ])
  assert.deepEqual(s.allowedSubnets, ["192.0.2.77/24", "0.0.0.0/0"])
  assert.equal(Cli.parseSettings("Protocol: NordWhisper\nECH: disabled\n").ech, false)
  // Nothing known says nothing: no warning about routing, nothing on the lists.
  const none = Cli.parseSettings("")
  assert.deepEqual([none.firewallMark, none.routing, none.arpIgnore, none.ech, none.dns, none.allowedPorts, none.allowedSubnets], ["", true, false, null, [], [], []])
  // A list longer than the other lines of `settings` is read to its end.
  const many = Array.from({ length: 400 }, (_, i) => `\t10.${i >> 8}.${i & 255}.0/24`)
  assert.equal(Cli.parseSettings(["Protocol: NordLynx", "Allowlisted subnets:", ...many].join("\n")).allowedSubnets.length, 400)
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

test("settings: what a switch deletes, DNS servers of the user's own and private subnets on the allowlist", () => {
  const settings = (...lines) => Cli.parseSettings(["Protocol: NordLynx", "Real-time protection: disabled", "LAN Discovery: disabled", ...lines, ""].join("\n"))
  const asks = s => [Cli.deletesOwn(s, "protection"), Cli.deletesOwn(s, "lan-discovery")]
  const ports = ["Allowlisted ports:", "          10 (UDP|TCP)", "  172 -   192 (TCP)"]
  assert.deepEqual(asks(settings("DNS: disabled", ...ports)), [false, false])
  assert.deepEqual(asks(settings("DNS: 1.1.1.1, 8.8.8.8")), [true, false])
  // The ranges of the daemon, with the addresses on both sides of each.
  const subnets = {
    "9.255.255.0/24": false, "10.0.0.0/8": true, "10.255.1.7/32": true, "11.0.0.0/8": false, "100.64.0.0/10": false,
    "172.15.0.0/16": false, "172.16.0.0/12": true, "172.31.255.0/24": true, "172.32.0.0/16": false,
    "192.167.0.0/16": false, "192.168.1.0/24": true, "192.169.0.0/16": false,
    "169.253.0.0/16": false, "169.254.0.0/16": true, "169.255.0.0/16": false, "0.0.0.0/0": false, "8.8.8.10/32": false
  }
  for (const [subnet, own] of Object.entries(subnets))
    assert.deepEqual(asks(settings("DNS: disabled", ...ports, "Allowlisted subnets:", "\t8.8.8.0/24", "\t" + subnet)), [false, own], subnet)
  // A switch that is on deletes nothing, and no other one ever does.
  const on = Cli.parseSettings("Protocol: NordLynx\nReal-time protection: enabled\nLAN Discovery: enabled\nDNS: 1.1.1.1\nAllowlisted subnets:\n\t10.0.0.0/8\n")
  assert.deepEqual(Object.keys(Cli.OPTIONS).filter(name => Cli.deletesOwn(on, name)), [])
  const both = settings("DNS: 1.1.1.1", "Allowlisted subnets:", "\t10.0.0.0/8")
  assert.deepEqual(Object.keys(Cli.OPTIONS).filter(name => Cli.deletesOwn(both, name)), ["lan-discovery", "protection"])
  assert.deepEqual(asks(Cli.parseSettings("")), [false, false])
})

test("account: the email, the subscription and the lines of the page Account details", () => {
  const details = { "account-created": "Apr 15, 2026", "dedicated-ip": "Inactive", "dedicated-server": "Inactive", mfa: "Turned on" }
  const page = block("`account`")
  const until = "Active until Aug 14, 2027"
  assert.deepEqual(Cli.parseAccount(page, 0), { loggedIn: true, email: "someone@example.com", subscription: until, details })
  assert.deepEqual(Cli.parseAccount(page.replace("Dedicated IP: Inactive", "Dedicated IP: " + until), 0).details, { ...details, "dedicated-ip": until })
})

test("account: signed out, unknown, and signed in without a subscription line", () => {
  const NO_DETAILS = { "account-created": "", "dedicated-ip": "", "dedicated-server": "", mfa: "" }
  assert.deepEqual(Cli.parseAccount("You're not logged in.\n", 1), { loggedIn: false, email: "", subscription: "", details: {} })
  assert.deepEqual(Cli.parseAccount("We couldn't reach System Daemon.\n", 1), { loggedIn: null, email: "", subscription: "", details: {} })
  assert.deepEqual(Cli.parseAccount("", 0), { loggedIn: null, email: "", subscription: "", details: {} })
  assert.deepEqual(Cli.parseAccount("Account information\nEmail address: someone@example.com\n", 0),
    { loggedIn: true, email: "someone@example.com", subscription: "", details: NO_DETAILS })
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

test("an error line loses its colors and is cut to 200 characters", () => {
  const line = Cli.firstLine("\u001b[31m" + "e".repeat(500) + "\u001b[0m\n")
  assert.equal(line, "e".repeat(200))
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

test("the bar's settings name the widget and the interval the panel polls at", () => {
  const m = JSON.parse(readFileSync(new URL("../../manifest.json", import.meta.url), "utf8"))
  assert.equal(m.barWidget.displayName, "NordVPN")
  const [s] = m.barWidget.schema
  assert.equal(s.key, "refreshIntervalSec")
  assert.equal(m.barWidget.defaults.refreshIntervalSec, s.defaultValue)
  // Closed and idle, the panel polls at the setting, clamped to the schema's bounds.
  assert.equal(Cli.pollInterval(false, false, undefined), s.defaultValue * 1000)
  assert.equal(Cli.pollInterval(false, false, s.min - 1), s.min * 1000)
  assert.equal(Cli.pollInterval(false, false, s.max + 1), s.max * 1000)
})

test("an account that fails is left alone for 10 s, from the fourth time in a row for a minute", () => {
  assert.deepEqual([1, 2, 3, 4, 50].map(Cli.accountWait), [10000, 10000, 10000, 60000, 60000])
})

test("a closed panel looks just before a pause ends, and then every 1.5 s", () => {
  assert.equal(Cli.pollInterval(false, false, 600, 300), 298000)
  assert.equal(Cli.pollInterval(false, false, 10, 300), 10000)
  assert.equal(Cli.pollInterval(false, false, 10, 12), 10000)
  assert.equal(Cli.pollInterval(false, false, 10, 11), 9000)
  assert.deepEqual([3, 2, 1, 0].map(left => Cli.pollInterval(false, false, 600, left)), [1500, 1500, 1500, 1500])
  assert.equal(Cli.pollInterval(false, false, 600, -1), 600000)
  assert.equal(Cli.pollInterval(true, false, 600, 2), 1000)
})

test("only known values reach `nordvpn set` and `pause`", () => {
  assert.deepEqual(Cli.optionArgs("killswitch", true), ["set", "killswitch", "on"])
  assert.deepEqual(Cli.optionArgs("tray", false), ["set", "tray", "off"])
  assert.deepEqual(Cli.optionArgs("analytics", true), ["set", "analytics", "on"])
  assert.deepEqual(Cli.optionArgs("analytics", false), ["set", "analytics", "off"])
  assert.deepEqual(Cli.optionArgs("arp-ignore", false), ["set", "arp-ignore", "off"])
  assert.equal(Cli.optionArgs("fwmark", true), null)
  assert.equal(Cli.optionArgs("constructor", true), null)
  assert.deepEqual(Cli.protocolArgs("nordwhisper"), ["set", "protocol", "nordwhisper"])
  assert.equal(Cli.protocolArgs("openvpn_udp; rm -rf ~"), null)
  assert.deepEqual(Cli.pauseArgs("15m"), ["pause", "15m"])
  assert.equal(Cli.pauseArgs("2h"), null)
})

test("a firewall mark: hex with 0x, as NordVPN prints it, or nothing", () => {
  for (const [typed, mark] of [["0x1234", "0x1234"], [" 0x00aB ", "0xab"], ["0xFFFFFFFF", "0xffffffff"], ["0x000000001", "0x1"],
    ["4660", ""], ["0X12", ""], ["0x", ""], ["0x0", ""], ["0x100000000", ""], ["0xzz", ""], ["0x12 34", ""], ["-0x1", ""], ["", ""]]) {
    assert.equal(Cli.firewallMark(typed), mark, typed)
    assert.deepEqual(Cli.firewallMarkArgs(typed), mark ? ["set", "fwmark", mark] : null, typed)
  }
})

test("a subnet of /8 or wider: the addresses it really covers", () => {
  for (const [subnet, range] of [["0.0.0.0/0", "0.0.0.0 - 255.255.255.255"], ["192.0.2.1/0", "0.0.0.0 - 255.255.255.255"], ["200.0.0.0/1", "128.0.0.0 - 255.255.255.255"],
    ["11.22.33.44/8", "11.0.0.0 - 11.255.255.255"], ["13.0.0.0/7", "12.0.0.0 - 13.255.255.255"], ["11.0.0.0/9", ""], ["192.0.2.0/24", ""], ["abc", ""]])
    assert.equal(Cli.largeRange(subnet), range, subnet)
})

test("a DNS server that NordVPN's firewall blocks: a private address, with the firewall on and port 53 not on the allowlist", () => {
  const settings = (firewall, ports) => Cli.parseSettings(`Firewall: ${firewall}\n${ports ? `Allowlisted ports:\n  ${ports}\n` : ""}`)
  for (const server of ["10.0.0.2", "172.16.0.1", "172.31.0.1", "192.168.1.1", "169.254.1.1"]) assert.equal(Cli.dnsBlocked(server, settings("enabled")), true, server)
  for (const server of ["1.1.1.1", "172.32.0.1", "100.64.0.1", "127.0.0.1"]) assert.equal(Cli.dnsBlocked(server, settings("enabled")), false, server)
  assert.equal(Cli.dnsBlocked("192.168.1.1", settings("disabled")), false, "firewall off")
  assert.equal(Cli.dnsBlocked("192.168.1.1", settings("enabled", "53 (UDP|TCP)")), false, "port 53")
  assert.equal(Cli.dnsBlocked("192.168.1.1", settings("enabled", "50 - 60 (UDP)")), false, "a range with port 53")
  assert.equal(Cli.dnsBlocked("192.168.1.1", settings("enabled", "54 (UDP|TCP)")), true, "another port")
})

test("a DNS server as NordVPN's app takes it: IPv4 only, spaces around it do not count, and not one of the list", () => {
  for (const good of ["1.1.1.1", " 9.9.9.9\n", "0.0.0.0", "255.255.255.255"]) assert.deepEqual({ ...Cli.newDnsServer(good, ["8.8.8.8"]) }, { value: good.trim() })
  for (const wrong of ["", "abc", "1.1.1", "1.1.1.1.", "01.1.1.1", "1.1.1.256", "1.1.1.1, 8.8.4.4", "2606:4700:4700::1111", "on", "--help"])
    assert.deepEqual({ ...Cli.newDnsServer(wrong, []) }, { error: "setting.dns-add.invalid" }, wrong)
  assert.deepEqual({ ...Cli.newDnsServer("8.8.8.8", ["8.8.8.8"]) }, { error: "setting.dns-add.duplicate" })
})

test("a change of the DNS servers sends the whole list, and nothing when there is nothing to do", () => {
  const args = (dns, change) => { const a = Cli.changeCommand({ dns, protection: false }, "dns", change).args; return a ? a.join(" ") : null }
  assert.equal(args([], { add: "1.1.1.1" }), "set dns 1.1.1.1")
  assert.equal(args(["9.9.9.9", "1.1.1.1"], { add: "8.8.8.8" }), "set dns 9.9.9.9 1.1.1.1 8.8.8.8")
  assert.equal(args(["9.9.9.9", "1.1.1.1"], { remove: "9.9.9.9" }), "set dns 1.1.1.1")
  assert.equal(args(["9.9.9.9", "9.9.9.9"], { remove: "9.9.9.9" }), "set dns off")
  assert.equal(args(["1.1.1.1", "1.1.1.1", "9.9.9.9"], { add: "8.8.8.8" }), "set dns 1.1.1.1 9.9.9.9 8.8.8.8")
  assert.equal(args(["9.9.9.9", "1.1.1.1"], { clear: true }), "set dns off")
  for (const [servers, change] of [[[], { clear: true }], [["1.1.1.1"], { remove: "9.9.9.9" }], [["1.1.1.1"], { add: "1.1.1.1" }], [["1.1.1.1"], { add: "off" }], [["1.1.1.1", "8.8.8.8", "9.9.9.9"], { add: "8.8.4.4" }]])
    assert.equal(args(servers, change), null)
})

test("a port or a range for the allowlist, as NordVPN's app takes it", () => {
  const list = Cli.parseSettings("Protocol: NordLynx\nAllowlisted ports:\n\t  53 (TCP)\n\t3000 - 3005 (UDP|TCP)\n\t3006 - 3010 (TCP)\n").allowedPorts
  const read = (text, protocols = "UDP|TCP") => { const r = Cli.newPorts(text, protocols, list); return r.value || r.error.replace("setting.allowlist", "") }
  const cases = { "80": "80/UDP|TCP", " 080 ": "80/UDP|TCP", "1-65535": "1-65535/UDP|TCP", "4000 - 4010": "4000-4010/UDP|TCP", "90-90": "90/UDP|TCP", "53": "53/UDP|TCP", "3001-3005": ".duplicate", "3000-3010": "3000-3010/UDP|TCP",
    "0": "-port.invalid", "65536": "-port.invalid", "-5": "-port.invalid", "5-": "-port.invalid", "1,2": "-port.invalid", "": "-port.invalid", "--help": "-port.invalid", "20-10": "-port.order" }
  for (const text in cases) assert.equal(read(text), cases[text], text)
  assert.deepEqual([read("3000-3010", "TCP"), read("53", "TCP"), read("53", "UDP")], [".duplicate", ".duplicate", "53/UDP"])
})

test("a subnet for the allowlist, and the subnets of the list that it would delete", () => {
  const list = ["192.0.2.77/24", "198.51.100.0/26", "198.51.100.128/26", "203.0.113.9/32"]
  const read = text => { const r = Cli.newSubnet(text, list); return r.value || r.error.replace("setting.allowlist", "") }
  for (const wrong of ["", "192.0.2.1", "192.0.2.0/33", "192.0.2.256/24", "192.0.02.0/24", "192.0.2.0/08", "2001:db8::/32", "192.0.2.0/24 x"]) assert.equal(read(wrong), "-subnet.invalid", wrong)
  for (const there of ["192.0.2.0/24", "192.0.2.128/25", "203.0.113.9/32"]) assert.equal(read(there), ".duplicate", there)
  assert.deepEqual([read(" 198.51.100.0/24 "), read("0.0.0.0/0")], ["198.51.100.0/24", "0.0.0.0/0"])
  const covered = value => Array.from(Cli.coveredSubnets(value, list))
  assert.deepEqual([covered("198.51.100.0/24"), covered("203.0.113.8/32"), covered("0.0.0.0/0")], [["198.51.100.0/26", "198.51.100.128/26"], [], list])
})

test("the command for a change of the allowlist, and none that would delete what the user was not told", () => {
  const settings = Cli.parseSettings("Protocol: NordLynx\nAllowlisted ports:\n\t53 (TCP)\n\t3000 - 3010 (UDP|TCP)\nAllowlisted subnets:\n\t192.0.2.0/26\n\t192.0.2.64/26\n")
  const args = change => { const a = Cli.changeCommand(settings, "allowlist", change).args; return a ? a.join(" ") : null }
  const port = (what, value) => args({ kind: "port", [what]: value })
  const subnet = (what, value, told) => args({ kind: "subnet", [what]: value, told })
  assert.equal(args({ clear: true }), "allowlist remove all")
  assert.equal(port("add", "80/UDP|TCP"), "allowlist add port 80")
  assert.equal(port("add", "53/UDP|TCP"), "allowlist add port 53 protocol UDP")
  assert.equal(port("add", "50-60/TCP"), "allowlist add ports 50 60 protocol TCP")
  assert.equal(port("add", "53/TCP"), null)
  assert.equal(port("remove", "3000-3010/UDP|TCP"), "allowlist remove ports 3000 3010")
  assert.equal(port("remove", "53/TCP"), "allowlist remove port 53 protocol TCP")
  // Gone already, or only in part: NordVPN says what it does with the rest.
  for (const gone of ["80/TCP", "53/UDP", "2990-2999/UDP|TCP"]) assert.equal(port("remove", gone), null, gone)
  assert.equal(port("remove", "3005-3020/TCP"), "allowlist remove ports 3005 3020 protocol TCP")
  assert.equal(port("add", "all"), null)
  assert.equal(subnet("add", "198.51.100.0/24"), "allowlist add subnet 198.51.100.0/24")
  assert.equal(subnet("add", "192.0.2.0/24"), null)
  assert.equal(subnet("add", "192.0.2.0/24", ["192.0.2.0/26"]), null)
  assert.equal(subnet("add", "192.0.2.0/24", ["192.0.2.0/26", "192.0.2.64/26"]), "allowlist add subnet 192.0.2.0/24")
  assert.equal(subnet("remove", "192.0.2.0/26"), "allowlist remove subnet 192.0.2.0/26")
  assert.equal(subnet("remove", "192.0.2.128/26"), null)
  assert.equal(subnet("remove", "--help"), null)
})

test("an allowlist change that ended: what failed, and the warning about a large subnet", () => {
  const result = (line, code, out) => { const r = Cli.actionResult(line.split(" "), code, out + "\n", ""); return [r.error, r.largeSubnet, r.rereadSettings] }
  assert.deepEqual(result("allowlist add subnet 11.0.0.0/8", 0, "Adding this subnet range may be unsafe. The subnet range you entered is too large.\nSubnet 11.0.0.0/8 has been successfully added to the allowlist."), ["", true, true])
  assert.deepEqual(result("allowlist remove port 53", 1, "Port 53 (UDP|TCP) is not on the allowlist."), ["Port 53 (UDP|TCP) is not on the allowlist.", false, true])
})

test("a network setting: refused because something uses it, and a mark that waits for a restart", () => {
  const result = (line, out) => { const r = Cli.actionResult(line.split(" "), 0, out + "\n", ""); return [r.error, r.changed, r.needsRestart] }
  assert.deepEqual(result("set firewall off", "Firewall is currently used by Kill Switch. Disable it first."), ["firewall.killSwitchOn", false, false])
  assert.deepEqual(result("set routing off", "Routing is currently used by Meshnet. Disable it first."), ["routing.meshnetOn", false, false])
  const restart = "Restart the daemon to apply this setting. For example, use the command `...` on systemd distributions.\n"
  assert.deepEqual(result("set fwmark 0x1234", restart + "Firewall Mark has been successfully set to '0x1234'."), ["", true, true])
  assert.deepEqual(result("set fwmark 0x1234", "Firewall Mark is already set to '0x1234'."), ["", false, false])
})

test("a finished action: its error, what to read again", () => {
  const failed = Cli.actionResult(["connect", "de"], 1, "The specified server does not exist.\n",
    "\n \n\u001b[31mThe specified server is not available at the moment or does not support your connection settings.\u001b[0m\nMore detail.\n")
  assert.deepEqual(failed, {
    error: "The specified server is not available at the moment or does not support your connection settings.",
    landed: false, changed: false, needsReconnect: false, needsRestart: false, largeSubnet: false, rereadSettings: false, rereadAccount: false, tokenStillValid: false
  })
  assert.equal(Cli.actionResult(["connect"], 7, "", "").error, "nordvpn exited with 7")
  const set = Cli.actionResult(["set", "protocol", "openvpn_udp"], 0, said("VPN Protocol has been successfully set to 'OpenVPN (UDP)'.") + "\n", "")
  assert.deepEqual(set, { error: "", landed: false, changed: true, needsReconnect: false, needsRestart: false, largeSubnet: false, rereadSettings: true, rereadAccount: false, tokenStillValid: false })
  const defaults = Cli.actionResult(["set", "defaults"], 0, "Settings were successfully restored to defaults.\n", "")
  assert.deepEqual(defaults, { error: "", landed: false, changed: true, needsReconnect: false, needsRestart: false, largeSubnet: false, rereadSettings: true, rereadAccount: false, tokenStillValid: false })
  const lan = Cli.actionResult(["set", "lan-discovery", "off"], 1, "LAN discovery is already set to disabled.\n", "")
  assert.deepEqual([lan.error, lan.changed], ["", false])
  // Refused, with exit code 0.
  const firewall = Cli.actionResult(["set", "killswitch", "on"], 0, "Firewall must be enabled to use 'Kill Switch'.\n", "")
  assert.deepEqual([firewall.error, firewall.rereadSettings], ["Firewall must be enabled to use 'Kill Switch'.", true])
})

test("action errors use the CLI's first line with a reason from stdout if stderr is empty; \"not logged in\" reads the account again", () => {
  for (const [args, error, rereadSettings, rereadAccount] of [
    [["connect"], "You're not logged in.", false, true],
    [["connect", "de"], "The specified server does not exist.", false, false],
    [["pause", "5m"], "You are not connected to the VPN.", false, false],
    [["set", "post-quantum", "on"], "Post-quantum encryption is not compatible with OpenVPN (TCP). Switch to NordLynx to use this encryption.", true, false]
  ]) {
    assert.deepEqual(Cli.actionResult(args, 1, error + "\n", "\n"),
      { error, landed: false, changed: false, needsReconnect: false, needsRestart: false, largeSubnet: false, rereadSettings, rereadAccount, tokenStillValid: false })
  }
})

test("a new protocol or post-quantum value: refused, changed, and whether the VPN needs a reconnect", () => {
  const reconnect = "\nYou're connected to the VPN. Please reconnect to apply the setting."
  const result = (line, code, out) => {
    const r = Cli.actionResult(line.split(" "), code, out + "\n", "")
    return [r.error, r.changed, r.needsReconnect]
  }
  for (const [value, name] of [["openvpn_udp", "OpenVPN (UDP)"], ["openvpn_tcp", "OpenVPN (TCP)"], ["nordwhisper", "NordWhisper"]]) {
    const refused = `This setting is not compatible with post-quantum encryption. To use ${name}, turn off post-quantum encryption first.`
    assert.deepEqual(result("set protocol " + value, 1, refused), ["protocol.postQuantumOn", false, false])
    assert.deepEqual(result("set protocol " + value, 0, `VPN Protocol has been successfully set to '${name}'.` + reconnect), ["", true, true])
    assert.deepEqual(result("set protocol " + value, 0, `VPN Protocol is already set to '${name}'.`), ["", false, false])
  }
  // Auto-connect refuses a protocol too, in NordVPN's own words.
  const autoConnect = "NordWhisper is not available with your current auto-connect settings. Set auto-connect to a different location or turn it off, then try again."
  assert.deepEqual(result("set protocol nordwhisper", 1, autoConnect), [autoConnect, false, false])
  assert.deepEqual(result("set post-quantum off", 0, "Post-quantum VPN has been successfully set to 'disabled'." + reconnect), ["", true, true])
  assert.deepEqual(result("set post-quantum off", 0, "Post-quantum VPN has been successfully set to 'disabled'."), ["", true, false])
  assert.deepEqual(result("set post-quantum on", 0, "Post-quantum VPN is already set to 'enabled'."), ["", false, false])
})

// The texts of docs/nordvpn-cli.md, and those of cli/messages.go in
// nordvpn-linux 6.2.1 that an account of another kind gets.
test("a failed connect: NordVPN's reason, not the line before it, and never a link", () => {
  const start = "Connecting to Poland #1281 (pl1281.nordvpn.com)\n"
  const pass = "https://my.nordaccount.com/plans/?nm=app&trusted_pass_token=0a1b2c&owner_id=nordvpn"
  for (const [out, error] of [
    [start + "We couldn't connect you to the VPN. Please check your internet connection and try again. If the issue persists, contact our customer support.",
      "We couldn't connect you to the VPN. Please check your internet connection and try again."],
    [start + "Too many connection attempts. Wait a while before trying again. Retrying now can make the waiting period longer. If the issue persists, check our help guide for other possible causes: https://support.nordvpn.com/hc/en-us/articles/47181405478417?nm=app&nc=ens_error-session_limit.",
      "Too many connection attempts. Wait a while before trying again. Retrying now can make the waiting period longer."],
    [start + "Error reading from server: EOF.", "Error reading from server: EOF."],
    ["Connecting to Poland\nCouldn't connect. Please try again.", "Couldn't connect. Please try again."],
    ["\u001b[32m" + start + "\u001b[0m\u001b[31mCouldn't connect. Please try again.\u001b[0m", "Couldn't connect. Please try again."],
    ["Connecting to NordVPN is already in progress.", "Connecting to NordVPN is already in progress."],
    [`You don’t have a dedicated IP subscription. To get a personal IP address, continue in the browser: \n${pass}.`,
      "You don’t have a dedicated IP subscription. To get a personal IP address, continue in the browser."],
    [`Get a server that's exclusively yours. Enjoy your own IP with resources and speed reserved entirely for you. Use it with port forwarding to host services and access devices remotely. To get a personal dedicated server, continue in the browser: ${pass}.`,
      "Get a server that's exclusively yours. To get a personal dedicated server, continue in the browser."],
    [`Setup your dedicated server. One last step - pick a server location.\n${pass}.`, "Setup your dedicated server. One last step - pick a server location."],
    [`Your account has expired. Renew your subscription now to continue enjoying the ultimate privacy and security with NordVPN. ${pass}.`,
      "Your account has expired. Renew your subscription now to continue enjoying the ultimate privacy and security with NordVPN."],
    [`${pass}\nCouldn't connect. Please try again.`, "Couldn't connect. Please try again."],
    ["x".repeat(190) + ` ${pass}`, "x".repeat(190)]
  ]) assert.equal(Cli.actionResult(["connect", "pl"], 1, out + "\n", "").error, error)
  // Nothing after the first line: the client was stopped from outside.
  for (const out of [start, pass]) assert.equal(Cli.actionResult(["connect", "pl"], 9, out, "").error, "nordvpn exited with 9")
  assert.equal(Cli.actionResult(["set", "autoconnect", "on", "Dedicated_IP"], 1, `Continue in the browser: ${pass}.\n`, "").error, "Continue in the browser.", "a setting too")
})

// The sentences the head shows (the test above), and cli/messages.go in
// nordvpn-linux 6.2.1 for a dedicated IP with no place picked.
test("an error that has a page of NordVPN's: a fixed address, never one that a command printed", () => {
  const pages = {
    "We couldn't connect you to the VPN. Please check your internet connection and try again.": "errorPage.support",
    "It's not you, it's us. We're having trouble reaching our servers.": "errorPage.support",
    "Too many connection attempts. Wait a while before trying again. Retrying now can make the waiting period longer.": "errorPage.guide",
    "Your account has expired. Renew your subscription now to continue enjoying the ultimate privacy and security with NordVPN.": "errorPage.renew",
    "You don’t have a dedicated IP subscription. To get a personal IP address, continue in the browser.": "errorPage.dedicatedIp",
    "Please select the preferred server location for your dedicated IP in Nord Account.": "errorPage.location",
    "This server isn't currently included in your dedicated IP subscription.": undefined,
    "The specified server does not exist.": undefined,
    "pause.failed": "errorPage.support",
    "protocol.postQuantumOn": undefined,
    "": undefined
  }
  assert.deepEqual(Object.keys(pages).map(error => Cli.errorPage(error)?.label), Object.values(pages))
  for (const { url } of Cli.ERROR_PAGES) {
    assert.match(url, /^https:\/\/(support\.nordvpn|my\.nordaccount)\.com\//)
    assert.doesNotMatch(url, /token|owner_id|utm_|%s/)
  }
})

test("NordVPN's firewall: off only when the client says so", () => {
  const firewall = (line) => Cli.parseSettings("Protocol: NordLynx\n" + line).firewall
  assert.deepEqual([firewall("Firewall: enabled\n"), firewall("Firewall: disabled\n"), firewall(""), Cli.parseSettings("").firewall], [true, false, true, true])
})

// The texts of `nordvpn logout` in docs/nordvpn-cli.md.
test("a finished logout: no error when signed out already, the account read again, the token note", () => {
  const result = (exitCode, out, err = "") => {
    const r = Cli.actionResult(["logout"], exitCode, out, err)
    return [r.error, r.rereadAccount, r.tokenStillValid]
  }
  assert.deepEqual(result(0, "You're logged out.\n"), ["", true, false], "after a browser sign-in")
  assert.deepEqual(result(0, `You are logged out. Your access token is still valid and can be used to log in again.
To revoke it: log in with the same token, then run \`nordvpn logout --revoke-token\`
Manage tokens: https://my.nordaccount.com/dashboard/nordvpn/access-tokens
`), ["", true, true], "after a token sign-in")
  assert.deepEqual(result(0, "\u001b[32mYou are logged out. Your access token is still valid and can be used to log in again.\u001b[0m\n"), ["", true, true], "coloured")
  assert.deepEqual(result(1, "You're not logged in.\n"), ["", true, false], "signed out already")
  assert.deepEqual(result(1, "", "You’re not logged in.\n"), ["", true, false], "signed out already, on stderr, the other apostrophe")
  assert.deepEqual(result(1, "Something went wrong.\n"), ["Something went wrong.", true, false], "failed")
  assert.deepEqual(result(1, "Your access token is still valid, but this failed.\n"), ["Your access token is still valid, but this failed.", true, false], "failed with the words")
  assert.deepEqual(result(9, ""), ["nordvpn exited with 9", true, false], "failed with no text")
  assert.equal(Cli.actionResult(["connect"], 1, "You're not logged in.\n", "").error, "You're not logged in.", "only a logout takes it as done")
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
  assert.deepEqual(Cli.parseAccount(`Account information\nEmail address: ${markup}\nSubscription: ${markup}\nDedicated IP: ${markup}\n`, 0),
    { loggedIn: true, email: markup, subscription: markup, details: { "account-created": "", "dedicated-ip": markup, "dedicated-server": "", mfa: "" } })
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
    "https://nordvpn.com/" + "a".repeat(1000),           // over 1000 characters
    "https://evil.example\\.nordvpn.com/x",             // a browser reads a backslash as a slash
  ]) assert.equal(Cli.loginUrl(`Continue in the browser: ${bad}`), "", bad)
  assert.equal(Cli.loginUrl(attempt), "", "no lead text")
  assert.equal(Cli.loginUrl(""), "")
})

test("asksConsent: the first line of NordVPN's consent question and its prompt, 6.2 and 6.1.1", () => {
  assert.equal(Cli.asksConsent("Before you log in, choose whether to help improve NordVPN."), true)
  assert.equal(Cli.asksConsent("Your choice: [y/n]Invalid response. Please answer with yes/no."), true)
  assert.equal(Cli.asksConsent("We value your privacy."), true)
  assert.equal(Cli.asksConsent("Do you allow us to collect and use limited app performance data? (y/n)Invalid response. Please answer with yes/no."), true)
  assert.equal(Cli.asksConsent(`Continue in the browser: ${attempt}`), false)
  assert.equal(Cli.asksConsent(""), false)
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

test("NordVPN's longest reason is read whole: a Restore that worked in part", () => {
  const part = "Some default settings could not be applied. The reset finished, but these settings may not be active: firewall, routing. Run 'nordvpn set defaults' again to retry. If the problem continues, contact support."
  assert.equal(Cli.actionResult(["set", "defaults"], 1, part + "\n", "").error, part)
})

test("no line of the client is long enough to stop the shell", () => {
  const began = Date.now()
  for (const line of ["x".repeat(200000), "a:".repeat(100000), " ".repeat(200000) + "x", "If the issue persists,".repeat(9000), "x://".repeat(50000), "Connecting to ".repeat(14000)]) {
    for (const args of [["connect", "de"], ["set", "notify", "on"], ["logout"]]) assert.ok(Cli.actionResult(args, 1, line, line).error.length <= 400)
    Cli.signinResult(1, line, false, token)
    Cli.parseStatus(line)
    Cli.parseSettings(line)
    Cli.parseAccount(line, 1)
    Cli.parseList(line)
    Cli.statusProblem(line)
  }
  assert.ok(Date.now() - began < 1000, "took " + (Date.now() - began) + " ms")
})

// An access token (the fake's default).
const token = "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855"

test("accessToken: letters and digits, without the spaces around them", () => {
  assert.deepEqual(Cli.accessToken(token), { token })
  assert.deepEqual(Cli.accessToken(` ${token}\n`), { token })
  assert.deepEqual(Cli.accessToken("A".repeat(32)), { token: "A".repeat(32) })
  assert.deepEqual(Cli.accessToken("a".repeat(256)), { token: "a".repeat(256) })
})

test("accessToken: anything else is none, a line break and a Ctrl key in it too", () => {
  for (const bad of [
    "", "   ", "hello world", "-x", "--token", "--callback=nordvpn://x?exchange_token=1",
    "a".repeat(31), "a".repeat(257), token.slice(0, 63) + "-", `${token} ${token}`, `${token}\u0000`, "é".repeat(64),
    `${token}\n${token}`, `${token}\u0003`, `\u0004${token}`,
    // A Continue link or the success page's address is not a token.
    "nordvpn://login?action=login&exchange_token=YWJjZGVmZ2hpams%2Bbg%3D%3D&status=done",
    "https://nordaccount.com/product/nordvpn/login/success?exchange_token=0a1b&return=1"
  ]) assert.deepEqual(Cli.accessToken(bad), { error: "signin.notSecret" }, JSON.stringify(bad))
  assert.deepEqual(Cli.accessToken(undefined), { error: "signin.notSecret" })
})

test("asksToken: the client waits at its hidden prompt, and at nothing else", () => {
  assert.equal(Cli.asksToken("Enter access token: "), true)
  // With colours, and with what is left of the client's spinner.
  assert.equal(Cli.asksToken("\r-\r  \r\u001b[32mEnter access token: \u001b[0m"), true)
  assert.equal(Cli.asksToken("NordVPN 9.9.9 is available.\r\nSee what's changed: https://github.com/NordSecurity/nordvpn-linux/releases\r\nEnter access token: "), true)
  for (const other of [
    "", "Enter access tok", "Enter access token", "Enter access token: \r\n", "Enter access token: \r\nWe couldn't log you in",
    "Your choice: [y/n]", "Enter access token: Your choice: [y/n]", "Password: ", "You're already logged in.\r\n"
  ]) assert.equal(Cli.asksToken(other), false, JSON.stringify(other))
})

test("loginStep: the token goes only to its prompt, once; the consent question and a flood stop the login", () => {
  const ask = "Enter access token: "
  const consent = "Before you log in, choose whether to help improve NordVPN.\r\n"
  assert.equal(Cli.loginStep("", true), "")
  assert.equal(Cli.loginStep(ask, true), "token")
  assert.equal(Cli.loginStep(ask, false), "", "it has the token, or there is none")
  assert.equal(Cli.loginStep(ask + "\r\n", true), "")
  assert.equal(Cli.loginStep(consent, true), "consent")
  assert.equal(Cli.loginStep(consent, false), "consent")
  assert.equal(Cli.loginStep(consent + "Your choice: [y/n]" + ask, true), "consent", "the question goes first")
  assert.equal(Cli.loginStep("x".repeat(20001), true), "flood")
  assert.equal(Cli.loginStep("x".repeat(20001) + ask, true), "flood")
})

test("signinResult: a pasted token signs in at rc 0; the client's refusals have the panel's words; the token never shows", () => {
  const welcome = "Welcome to NordVPN! You can now connect to the VPN by using 'nordvpn connect'.\n"
  assert.deepEqual(Cli.signinResult(0, welcome, false, token), { signedIn: true })
  // NordVPN's API failed with HTTP 500: only the prompt, and exit code 0.
  assert.deepEqual(Cli.signinResult(0, "Enter access token: \r\n", false, token), { error: "signin.timeout" })
  // Without a token, rc 0 needs the page to open.
  assert.deepEqual(Cli.signinResult(0, welcome, false, ""), { error: "Welcome to NordVPN! You can now connect to the VPN by using 'nordvpn connect'." })
  assert.deepEqual(Cli.signinResult(1, "You're already logged in.\n", false, token), { signedIn: true })
  assert.deepEqual(Cli.signinResult(15, "We value your privacy.\n", true, token), { consent: true })
  for (const refused of [
    "We couldn't log you in - the access token is not valid. Please check if you've entered the token correctly. If the issue persists, contact our customer support.",
    "Username or password is not correct. Please try again.",
    "We couldn’t log you in. Make sure your credentials are correct. If you have turned on MFA, log in using the 'nordvpn login' command."
  ]) assert.deepEqual(Cli.signinResult(1, refused + "\n", false, token), { error: "signin.badToken" }, refused)
  assert.deepEqual(Cli.signinResult(1, "You’re offline.\n", false, token), { error: "signin.offline" })
  assert.deepEqual(Cli.signinResult(1, "You\ufffd\ufffd\ufffdre offline.\r\n", false, token), { error: "signin.offline" })
  assert.deepEqual(Cli.signinResult(1, "Something went wrong.\n", false, token), { error: "Something went wrong." })
  assert.deepEqual(Cli.signinResult(1, `Bad value ${token}\n`, false, token), { error: "nordvpn exited with 1" })
  assert.deepEqual(Cli.signinResult(1, `${"Bad value ".repeat(18)}${token}\n`, false, token), { error: "nordvpn exited with 1" }, "not a part of it either, where the line is cut")
  // As a terminal gets it: the prompt is no error, and the lines end with \r\n.
  assert.deepEqual(Cli.signinResult(1, "Enter access token: \r\n\u001b[31mWe couldn't log you in - the access token is not valid. Please check it.\r\n\u001b[0m", false, token), { error: "signin.badToken" })
  assert.deepEqual(Cli.signinResult(1, "Enter access token: \r\n\u001b[31mSomething went wrong.\r\n\u001b[0m", false, token), { error: "Something went wrong." })
  assert.deepEqual(Cli.signinResult(1, "Enter access token: \r\n", false, token), { error: "nordvpn exited with 1" })
  const newer = "\u001b[33mNordVPN 9.9.9 is available.\nSee what's changed: https://github.com/NordSecurity/nordvpn-linux/releases\r\n\u001b[0m"
  assert.deepEqual(Cli.signinResult(1, newer + "Enter access token: \r\n\u001b[31mSomething went wrong.\r\n\u001b[0m", false, token), { error: "Something went wrong." })
  assert.deepEqual(Cli.signinResult(1, newer + "\u001b[31mSomething went wrong.\r\n\u001b[0m", false, token), { error: "Something went wrong." })
  assert.deepEqual(Cli.signinResult(0, "Enter access token: \r\n\u001b[32m" + welcome + "\u001b[0m", false, token), { signedIn: true })
  // A page printed for a pasted sign-in is never opened.
  assert.deepEqual(Cli.signinResult(1, `Continue in the browser: ${attempt}\n`, false, token), { error: `Continue in the browser: ${attempt}` })
})

test("a change of a list that cannot be made says so; one that is made already needs no word", () => {
  const settings = { dns: ["1.1.1.1"], protection: false, allowedSubnets: ["192.0.2.0/24"], allowedPorts: [{ from: 53, to: 53, protocols: ["UDP"] }] }
  const error = (list, change, now = settings) => Cli.changeCommand(now, list, change).error
  assert.equal(error("dns", { add: "9.9.9.9" }, null), "signin.timeout", "the settings were not read")
  assert.equal(error("dns", { add: "9.9.9.9" }, { ...settings, protection: true }), "list.changed", "Real-time protection went on")
  assert.equal(error("dns", { add: "9.9.9.9" }, { ...settings, dns: ["1.1.1.1", "8.8.8.8", "8.8.4.4"] }), "list.changed", "no room any more")
  assert.equal(error("allowlist", { kind: "subnet", add: "192.0.0.0/16" }), "list.changed", "it would delete a subnet that nobody named")
  for (const [list, change] of [["dns", { add: "1.1.1.1" }], ["dns", { remove: "9.9.9.9" }], ["allowlist", { kind: "subnet", add: "192.0.2.0/24" }], ["allowlist", { kind: "port", add: "53/UDP" }], ["allowlist", { kind: "port", remove: "22/TCP" }]])
    assert.equal(error(list, change), "", JSON.stringify(change))
})

test("NordVPN's question about a subnet that deletes others gets the yes of the panel, or a no", () => {
  const input = change => Cli.changeCommand({ allowedSubnets: ["192.0.2.0/25"], allowedPorts: [] }, "allowlist", change).input
  assert.equal(input({ kind: "subnet", add: "192.0.2.0/24", told: ["192.0.2.0/25"] }), "y\n")
  assert.equal(input({ kind: "subnet", add: "10.0.0.0/8" }), "n\n")
  for (const change of [{ kind: "subnet", remove: "192.0.2.0/25" }, { kind: "port", add: "22/TCP" }, { clear: true }]) assert.equal(input(change), "", JSON.stringify(change))
})
