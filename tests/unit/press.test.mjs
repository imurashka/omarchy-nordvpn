// Tests for Press.js. Run: node --test tests/
import { test } from "node:test"
import assert from "node:assert/strict"
import { load } from "./load.mjs"
import { connectedText, tr, vpn } from "./fixtures.mjs"

const Press = load("Press.js")
const Settings = load("Settings.js")
const Cli = load("Cli.js")

const off = "Status: Disconnected\n", paused = "Status: Paused\n", connecting = "Status: Connecting\n"
const GERMANY = { kind: "country", code: "DE", name: "Germany" }

// A Service whose `nordvpn settings` has these values, and what the panel knows.
function service(settings = {}, text = connectedText, props = {}) {
  return vpn(text, { servers: [], ...props, vpnSettings: { ...Cli.parseSettings("Protocol: NordLynx\nFirewall: enabled\n"), ech: false, autoConnect: true, ...settings } })
}
const ui = (props = {}) => ({ page: "", wanted: false, places: [], target: () => GERMANY, ...props })
const port = { from: 53, to: 53, protocols: ["UDP"] }

test("a press on each row: what it calls, opens or asks", () => {
  const press = (id, settings, page) => {
    const step = Press.setting(id, service(settings, off), ui({ page }), tr, "openvpn_tcp")
    return step && step.ask ? "asks " + step.ask.button : step
  }
  const at = {}
  for (const page of Object.keys(Settings.PAGES)) for (const id of Settings.rows(page)) at[id] = press(id, {}, page)
  const on = id => ({ call: ["setOption", id, true] })
  const open = id => ({ open: id }), url = page => ({ url: "https://my.nordaccount.com/" + page }), edit = id => ({ edit: id })
  assert.deepEqual(at, {
    killswitch: on("killswitch"), autoconnect: { call: ["setOption", "autoconnect", false] }, "autoconnect-place": open("autoconnect-place"),
    protocol: { call: ["setProtocol", "openvpn_tcp"] }, security: open("security"), protection: on("protection"), general: open("general"),
    account: "asks account.signOut", plan: url("billing/my-subscriptions/"), "account-details": open("account-details"),
    "post-quantum": on("post-quantum"), allowlist: open("allowlist"), dns: open("dns"), "lan-discovery": on("lan-discovery"),
    firewall: { call: ["setOption", "firewall", false] }, routing: { call: ["setOption", "routing", false] }, fwmark: edit("fwmark"), "arp-ignore": on("arp-ignore"), ech: on("ech"),
    "allowlist-use": { want: true }, "allowlist-port": edit("allowlist-port"), "allowlist-subnet": edit("allowlist-subnet"),
    "dns-use": { want: true }, "dns-add": edit("dns-add"),
    notify: on("notify"), tray: on("tray"), analytics: on("analytics"), defaults: "asks defaults.restore",
    "account-created": null, "dedicated-ip": null, "dedicated-server": null, mfa: null,
    terms: url("legal/terms-of-service/"), renewal: url("legal/terms-of-service/subscription/"), privacy: url("legal/privacy-policy/")
  })
  // On gives no place: the fastest server.
  assert.deepEqual(press("autoconnect", { autoConnect: false }), { call: ["setAutoConnect", { kind: "recommended" }] })
  assert.deepEqual(press("dns:1.1.1.1", { dns: ["1.1.1.1"] }), { call: ["changeList", "dns", { remove: "1.1.1.1" }] })
  assert.deepEqual(press("port:53/UDP", { allowedPorts: [port] }), { call: ["changeList", "allowlist", { kind: "port", remove: "53/UDP" }] })
  assert.deepEqual(press("subnet:192.0.2.0/24", { allowedSubnets: ["192.0.2.0/24"] }), { call: ["changeList", "allowlist", { kind: "subnet", remove: "192.0.2.0/24" }] })
})

test("a row that is off takes no press, but a field does: the next text can be typed while the last is saved", () => {
  const saving = service({ dns: ["1.1.1.1"] }, off, { saving: () => true })
  for (const page of Object.keys(Settings.PAGES)) for (const id of Settings.rows(page)) {
    const step = Press.setting(id, saving, ui({ page }), tr, "openvpn_tcp")
    if (Settings.kind(id) === "field") assert.deepEqual(step, { edit: id })
    else if (Settings.off(id, saving, ui({ page }))) assert.equal(step, null, id)
  }
})

test("the log out: the VPN disconnects only while connected, and Kill Switch leaves no internet", () => {
  const said = (settings, text) => Press.setting("account", service(settings, text), ui(), tr).ask
  assert.equal(said({}).text(), "account.signOutConfirm")
  assert.equal(said({ killSwitch: true }).text(), "account.signOutConfirmKillSwitch")
  assert.deepEqual([off, paused].map(text => said({}, text).text()), ["account.signOutConfirmOff", "account.signOutConfirmOff"])
  assert.equal(said({ killSwitch: true }, off).text(), "account.signOutConfirmOffKillSwitch")
  assert.deepEqual(said({}).yes(), { call: ["logout"] })
})

test("Restore: the VPN disconnects only while connected, and what goes of the user's own lists", () => {
  const said = (settings, text) => Press.setting("defaults", service(settings, text), ui({ page: "general" }), tr).ask
  assert.equal(said({}).text(), "defaults.confirm")
  assert.equal(said({ killSwitch: true }).text(), "defaults.confirmKillSwitch")
  assert.deepEqual([off, paused].map(text => said({ killSwitch: true }, text).text()), ["defaults.confirmOff", "defaults.confirmOff"])
  assert.equal(said({ dns: ["1.1.1.1"] }).text(), "defaults.confirm\n\ndefaults.dns")
  assert.equal(said({ allowedPorts: [port] }).text(), "defaults.confirm\n\ndefaults.allowlist")
  assert.equal(said({ dns: ["1.1.1.1"], allowedSubnets: ["192.0.2.0/24"] }).text(), "defaults.confirm\n\ndefaults.dns\n\ndefaults.allowlist")
  assert.deepEqual(said({}).yes(), { call: ["restoreDefaults"] })
})

test("a switch that deletes something of the user's asks, until it would delete nothing", () => {
  for (const [id, own, none] of [["protection", { dns: ["1.1.1.1"] }, { dns: [] }], ["lan-discovery", { allowedSubnets: ["10.0.0.0/8"] }, { allowedSubnets: ["192.0.2.0/24"] }]]) {
    const nord = service(own), ask = Press.setting(id, nord, ui(), tr).ask
    assert.deepEqual([ask.text(), ask.button, ask.stands()], [`setting.${id}.confirm`, `setting.${id}.confirmYes`, true])
    assert.deepEqual(ask.yes(), { call: ["setOption", id, true] })
    Object.assign(nord.vpnSettings, none)
    assert.equal(ask.stands(), false, id)
  }
})

test("custom DNS: off deletes the servers, on turns Real-time protection off, and both ask", () => {
  const press = (nord, wanted = false) => Press.setting("dns-use", nord, ui({ page: "dns", wanted }), tr)
  const filled = service({ dns: ["1.1.1.1"] }), clear = press(filled).ask
  assert.deepEqual([clear.text(), clear.stands(), clear.yes()], ["setting.dns-use.confirmOff", true, { want: false, call: ["changeList", "dns", { clear: true }] }])
  filled.vpnSettings.dns = []
  assert.equal(clear.stands(), false)
  // With no server the switch is the panel's alone.
  assert.deepEqual([press(service()), press(service(), true)], [{ want: true }, { want: false }])
  const guarded = service({ protection: true }), on = press(guarded).ask
  assert.deepEqual([on.text(), on.stands(), on.yes()], ["setting.dns-use.confirmOn", true, { want: true, call: ["setOption", "protection", false] }])
  guarded.vpnSettings.protection = false
  assert.equal(on.stands(), false)
})

test("the allowlist: off deletes everything on it and asks; empty, the switch is the panel's alone", () => {
  const press = (nord, wanted = false) => Press.setting("allowlist-use", nord, ui({ page: "allowlist", wanted }), tr)
  const nord = service({ allowedPorts: [port] }), ask = press(nord).ask
  assert.deepEqual([ask.text(), ask.stands(), ask.yes()], ["setting.allowlist-use.confirmOff", true, { want: false, call: ["changeList", "allowlist", { clear: true }] }])
  nord.vpnSettings.allowedPorts = []
  assert.equal(ask.stands(), false)
  assert.deepEqual([press(service()), press(service(), true)], [{ want: true }, { want: false }])
})

test("a new subnet: a private one asks for LAN discovery, one over others names them, a very large one says what it opens", () => {
  const add = (value, told) => ({ call: ["changeList", "allowlist", { kind: "subnet", add: value, ...(told ? { told } : {}) }] })
  assert.deepEqual(Press.subnet("192.0.2.0/24", service(), tr), add("192.0.2.0/24"))
  assert.deepEqual(Press.subnet("192.168.1.0/24", service(), tr), add("192.168.1.0/24"))
  const lan = service({ lanDiscovery: true }), home = Press.subnet("192.168.1.0/24", lan, tr).ask
  assert.deepEqual([home.text(), home.field, home.stands(), home.yes()], ["setting.allowlist-subnet.confirmPrivate", "allowlist-subnet", true, { call: ["setOption", "lan-discovery", false] }])
  lan.vpnSettings.lanDiscovery = false
  assert.equal(home.stands(), false)

  const nord = service({ allowedSubnets: ["192.0.2.0/26"] }), over = Press.subnet("192.0.2.0/24", nord, tr).ask
  assert.deepEqual([over.text(), over.button], ["setting.allowlist-subnet.confirmOverlap\n\n192.0.2.0/26", "setting.allowlist-subnet.confirmYes"])
  // The yes is only for the subnets that the question named.
  nord.vpnSettings.allowedSubnets = ["192.0.2.0/26", "192.0.2.128/26"]
  assert.deepEqual(over.yes(), add("192.0.2.0/24", ["192.0.2.0/26"]))
  assert.equal(over.text(), "setting.allowlist-subnet.confirmOverlap\n\n192.0.2.0/26, 192.0.2.128/26")
  assert.deepEqual(over.yes(), add("192.0.2.0/24", ["192.0.2.0/26", "192.0.2.128/26"]))
  nord.vpnSettings.allowedSubnets = []
  assert.equal(over.stands(), false)

  const large = Press.subnet("11.0.0.0/8", service(), tr).ask
  assert.deepEqual([large.text(), large.button, large.stands()], ["\u206611.0.0.0 - 11.255.255.255\u2069\n\nsetting.allowlist-subnet.confirmLarge", "setting.dns-add.add", true])
  const many = Array.from({ length: 8 }, (_, n) => `11.0.${n}.0/24`)
  assert.match(Press.subnet("11.0.0.0/8", service({ allowedSubnets: many }), tr).ask.text(), /confirmLarge\n\nsetting\.allowlist-subnet\.confirmOverlap\n\n11\.0\.0\.0\/24, .*11\.0\.5\.0\/24 …\u00a0\(8\)$/)
})

test("a protocol: only the VPN that is up or paused asks, and not when NordVPN will refuse it", () => {
  const pick = (value, ...nord) => Press.pickProtocol(value, service(...nord), ui(), tr)
  const set = { call: ["setProtocol", "openvpn_tcp"] }
  assert.deepEqual(pick("openvpn_tcp", {}, off), set)
  assert.equal(pick("nordlynx", {}), null, "the one that is set")
  assert.equal(pick("openvpn_tcp", {}, connecting), null, "while it connects")
  for (const text of [connectedText, paused]) assert.equal(pick("openvpn_tcp", {}, text).ask.button, "protocol.reconnect")
  // Post-quantum encryption refuses every other one, unless it is being turned off.
  assert.deepEqual(pick("openvpn_tcp", { postQuantum: true }), set)
  assert.equal(pick("openvpn_tcp", { postQuantum: true }, connectedText, { saving: name => name === "post-quantum" }).ask.button, "protocol.reconnect")
})

test("the question before a protocol: it waits while something connects, and ends with the VPN or with another protocol", () => {
  const nord = service(), ask = Press.pickProtocol("openvpn_tcp", nord, ui(), tr).ask
  assert.deepEqual([ask.text(), ask.waits(), ask.stands(), ask.yes()], ["protocol.confirm", false, true, { call: ["setProtocol", "openvpn_tcp", GERMANY] }])
  Object.assign(nord, { connected: false, connecting: true })
  assert.deepEqual([ask.text(), ask.waits(), ask.stands()], ["state.connecting", true, true])
  Object.assign(nord, { connecting: false })
  assert.equal(ask.stands(), false, "disconnected")
  Object.assign(nord, { connected: true })
  nord.vpnSettings.protocol = "nordwhisper"
  assert.equal(ask.stands(), false, "another protocol")
})

test("Reconnect asks first when the protocol does not have the server group or the server, and goes on without it", () => {
  const press = (target, ...nord) => Press.reconnect(service(...nord), ui({ target: () => target }), tr)
  assert.deepEqual(press(GERMANY), { call: ["connectTo", GERMANY] })
  assert.equal(press(GERMANY, {}, connecting), null)
  const double = { ...GERMANY, kind: "group", group: "Double_VPN" }
  assert.deepEqual(press(double), { call: ["connectTo", double] })
  const group = press(double, { protocol: "nordwhisper" }).ask
  assert.deepEqual([group.text(), group.stands(), group.yes()], ["protocol.confirmWithout|Double VPN|NordWhisper", true, { call: ["connectTo", GERMANY] }])
  // Where the last connection was, when it is known.
  const last = { country: "Germany", city: "Berlin" }
  assert.deepEqual(press(double, { protocol: "nordwhisper" }, paused, { lastConnected: last }).ask.yes(), { call: ["connectTo", { ...GERMANY, kind: "city", city: "Berlin" }] })
})
