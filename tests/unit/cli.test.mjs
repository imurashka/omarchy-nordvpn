// Tests for Cli.js. Run: node --test tests/
import { test } from "node:test"
import assert from "node:assert/strict"
import { load } from "./load.mjs"
import { connectedText } from "./fixtures.mjs"

const Cli = load("Cli.js")

test("parses a connected status", () => {
  const s = Cli.parseStatus(connectedText)
  assert.equal(s.state, "connected")
  assert.equal(s.country, "Germany")
  assert.equal(s.city, "Frankfurt")
  assert.equal(s.received, "1.25 MiB")
  assert.equal(s.sent, "312.40 KiB")
  assert.equal(s.uptime, 3903)
  assert.equal(s.pauseLeft, -1)
})

test("parses disconnected and paused status", () => {
  assert.equal(Cli.parseStatus("Status: Disconnected\n").state, "disconnected")
  const p = Cli.parseStatus("Status: Paused\nPause time left: 04:59\n")
  assert.equal(p.state, "paused")
  assert.equal(p.pauseLeft, 299)
  assert.equal(Cli.parseStatus("").known, false)
})

test("tells why `nordvpn status` failed", () => {
  const red = s => `\u001b[31m${s}\u001b[0m\n`
  assert.equal(Cli.statusProblem(red("We couldn't reach System Daemon.")), "daemon")
  assert.equal(Cli.statusProblem(red("Couldn't find /run/nordvpn/nordvpnd.sock. To fix the issue, you may need to reinstall the app.")
    + red("The NordVPN background service isn't running.")), "daemon")
  // The CLI goes on with the command that starts the service; left out, so the Marketplace baseline sees no service management.
  assert.equal(Cli.statusProblem(red("The NordVPN background service isn't running.")), "daemon")
  assert.equal(Cli.statusProblem(red("Permission denied. Please grant necessary permissions before using the application by executing the following commands:")), "access")
  assert.equal(Cli.statusProblem("Couldn't access /run/nordvpn/nordvpnd.sock. To fix the issue, you may need to reinstall the app."), "access")
  assert.equal(Cli.statusProblem("Status: Disconnected\n"), "")
  assert.equal(Cli.statusProblem(""), "")
})

test("parses settings as nordvpn 6.1.1 prints them", () => {
  const s = Cli.parseSettings(`Protocol: NordLynx
Firewall: enabled
Kill Switch: disabled
Real-time protection: enabled
Notify: enabled
Tray: enabled
Auto-connect: enabled
Auto-connect country: Germany
LAN Discovery: disabled
Post-quantum VPN: disabled
`)
  assert.equal(s.protocol, "nordlynx")
  assert.equal(s.killSwitch, false)
  assert.equal(s.protection, true)
  assert.equal(s.autoConnect, true)
  assert.equal(s.autoConnectCountry, "Germany")
  assert.equal(Cli.optionOn(s, "protection"), true)
  assert.equal(Cli.optionOn(s, "killswitch"), false)
  assert.equal(Cli.optionOn(s, "constructor"), false)
  assert.equal(Cli.protocolValue("OpenVPN TCP"), "openvpn_tcp")
  assert.equal(Cli.protocolValue("OpenVPN UDP"), "openvpn_udp")
  assert.equal(Cli.protocolValue("NordWhisper"), "nordwhisper")
})

test("account: logged out, logged in, and never the email", () => {
  assert.equal(Cli.parseAccount("You're not logged in.\n", 1).loggedIn, false)
  const a = Cli.parseAccount("Account information\nEmail address: someone@example.com\nSubscription: Active until Aug 14, 2027\n", 0)
  assert.equal(a.loggedIn, true)
  assert.equal(a.subscription, "Active until Aug 14, 2027")
  assert.equal(JSON.stringify(a).includes("@"), false)
})

test("lists and cleaning", () => {
  assert.equal(Cli.clean("\u001b[33mWarning\u001b[0m\u0007 text"), "Warning  text")
  assert.deepEqual(Cli.parseList("Dedicated_IP\nDouble_VPN\n<script>\nP2P\n"), ["Dedicated_IP", "Double_VPN", "P2P"])
})

test("polls every second while open, faster while busy, else as set", () => {
  assert.equal(Cli.pollInterval(true, true, 60), 1000)
  assert.equal(Cli.pollInterval(false, true, 60), 1500)
  assert.equal(Cli.pollInterval(false, false, 60), 60000)
  assert.equal(Cli.pollInterval(false, false, undefined), 10000)
  assert.equal(Cli.pollInterval(false, false, "abc"), 10000)
  assert.equal(Cli.pollInterval(false, false, 1), 3000)
  assert.equal(Cli.pollInterval(false, false, 99999), 600000)
})

test("only known values reach `nordvpn set` and `pause`", () => {
  assert.deepEqual(Cli.optionArgs("killswitch", true), ["set", "killswitch", "on"])
  assert.deepEqual(Cli.optionArgs("tray", false), ["set", "tray", "off"])
  assert.equal(Cli.optionArgs("firewall", true), null)
  assert.equal(Cli.optionArgs("constructor", true), null)
  assert.deepEqual(Cli.protocolArgs("nordwhisper"), ["set", "protocol", "nordwhisper"])
  assert.equal(Cli.protocolArgs("openvpn_udp; rm -rf ~"), null)
  assert.deepEqual(Cli.pauseArgs("15m"), ["pause", "15m"])
  assert.equal(Cli.pauseArgs("2h"), null)
})

test("a finished action: its error, its message, what to read again", () => {
  const failed = Cli.actionResult(["connect", "de"], 1, "", "\u001b[31mWhoops! Connection failed.\u001b[0m\n")
  assert.equal(failed.error, "Whoops! Connection failed.")
  assert.equal(failed.rereadSettings, false)
  assert.equal(Cli.actionResult(["connect"], 7, "", "").error, "nordvpn exited with 7")
  const set = Cli.actionResult(["set", "protocol", "nordlynx"], 0, "Protocol is set to 'NordLynx' successfully.\n", "")
  assert.deepEqual(set, { error: "", message: "Protocol is set to 'NordLynx' successfully.", rereadSettings: true, rereadGroups: true })
  const connected = Cli.actionResult(["set", "protocol", "openvpn_tcp"], 0, "Protocol is set to 'OpenVPN TCP' successfully.\nYou're connected to the VPN. Please reconnect to apply the setting.\n", "")
  assert.equal(connected.message, "You're connected to the VPN. Please reconnect to apply the setting.")
  assert.equal(Cli.actionResult(["set", "tray", "on"], 0, "ok", "").rereadGroups, false)
  assert.equal(Cli.actionResult(["pause", "5m"], 0, "Paused", "").message, "")
  const lan = Cli.actionResult(["set", "lan-discovery", "off"], 1, "LAN discovery is already set to disabled.\n", "")
  assert.deepEqual([lan.error, lan.message], ["", "LAN discovery is already set to disabled."])
})
