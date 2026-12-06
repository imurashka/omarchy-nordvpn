// Tests for Labels.js. Run: node --test tests/
import { test } from "node:test"
import assert from "node:assert/strict"
import { load } from "./load.mjs"
import { connectedText, tr, vpn } from "./fixtures.mjs"

const Labels = load("Labels.js")
const Cli = load("Cli.js")

const last = { kind: "city", code: "DE", name: "Germany", city: "Berlin" }

test("fill: one pass, so a value holding %2 is not filled again", () => {
  assert.equal(Labels.fill("%1 via %2", ["50%2 off", "Paris"]), "50%2 off via Paris")
  assert.equal(Labels.fill("%1%", [24]), "24%")
  assert.equal(Labels.fill("%1 and %3", ["a"]), "a and %3")
})

test("clock: in the user's digits", () => {
  assert.equal(Labels.clock(245, tr), "4:05")
  assert.equal(Labels.clock(3723, tr), "1:02:03")
  const arabic = { ...tr, num: n => String(n).replace(/\d/g, d => "٠١٢٣٤٥٦٧٨٩"[d]) }
  assert.equal(Labels.clock(245, arabic), "٤:٠٥")
})

test("the state, in the order that matters", () => {
  assert.equal(Labels.stateText(vpn("", { installed: false }), tr), "state.notInstalled")
  assert.equal(Labels.stateText(vpn("", { problem: "daemon", loggedIn: false }), tr), "state.daemonDown")
  assert.equal(Labels.stateText(vpn("", { problem: "access", blocked: true }), tr), "state.noAccess")
  assert.equal(Labels.stateText(vpn("", { loggedIn: false }), tr), "state.signedOut")
  assert.equal(Labels.stateText(vpn("Status: Paused\nPause time left: 04:59\n"), tr), "state.pausedLeft|4:59")
  assert.equal(Labels.stateText(vpn("Status: Paused\n"), tr), "state.paused")
  assert.equal(Labels.stateText(vpn(connectedText), tr), "state.connected")
  assert.equal(Labels.stateText(vpn("", { blocked: true }), tr), "state.blocked")
  assert.equal(Labels.stateText(vpn(""), tr), "state.disconnected")
  const known = vpn(connectedText, { vpnSettings: Cli.parseSettings("Protocol: NordLynx\n") })
  assert.equal(Labels.heroMeta(known, true, tr), "state.connected · NordLynx")
  assert.equal(Labels.heroMeta(known, false, tr), "state.connected")
})

test("the place: the connection, the target on the way, or the next one", () => {
  const on = Labels.place(vpn(connectedText), null, last, tr)
  assert.deepEqual(on, { flag: "\u{1F1E9}\u{1F1EA}", title: "Frankfurt", caption: "Germany", detail: "#1234 · 185.130.184.20" })
  const going = Labels.place(vpn("", { connecting: true }), { kind: "country", code: "US", name: "United States" }, last, tr)
  assert.deepEqual([going.title, going.caption], ["United States", "place.connecting"])
  const next = Labels.place(vpn(""), null, last, tr)
  assert.deepEqual([next.flag, next.title, next.caption], ["\u{1F1E9}\u{1F1EA}", "cityInCountry|Berlin|Germany", "place.next"])
  assert.equal(Labels.place(vpn(""), null, { kind: "recommended" }, tr).title, "quick.title")
})

test("the numbers while connected, the switches while not", () => {
  const on = Labels.stats(vpn(connectedText, { serverLoad: 42 }), tr)
  assert.deepEqual(on.map(s => s.value), ["1:05:03", "1.25 MiB", "312.40 KiB", "stat.loadValue|42"])
  assert.equal(on[3].meter, 0.42)
  assert.equal(Labels.stats(vpn(connectedText), tr)[3].meter, -1)
  const off = Labels.stats(vpn("", { vpnSettings: Cli.parseSettings("Protocol: NordLynx\nKill Switch: enabled\n") }), tr)
  assert.deepEqual(off.map(s => s.hot), [true, false, false, false])
})

test("the bar icon and the tooltips", () => {
  assert.equal(Labels.barGlyph(vpn("", { blocked: true, connecting: true })), "\u{F0ECC}")
  assert.equal(Labels.barGlyph(vpn(connectedText)), "\u{F099D}")
  assert.equal(Labels.barGlyph(vpn("", { problem: "daemon", blocked: true })), "\u{F0ADD}")
  assert.equal(Labels.barGlyph(vpn("", { problem: "access" })), "\u{F0BC5}")
  assert.equal(Labels.tooltip(vpn(connectedText), "Frankfurt", tr), "tooltip.connected|Frankfurt")
  assert.equal(Labels.powerTooltip(vpn(""), last, tr), "power.on|cityInCountry|Berlin|Germany")
  assert.equal(Labels.tileTooltip({ type: "city", title: "Berlin", country: "Germany" }, false, tr), "tile.connect|cityInCountry|Berlin|Germany")
  assert.equal(Labels.tileTooltip(null, true, tr), "tile.disconnect")
})

test("auto-connect says where it goes", () => {
  const on = Cli.parseSettings("Protocol: NordLynx\nAuto-connect: enabled\nAuto-connect country: Germany\n")
  assert.equal(Labels.autoConnectText(on, last, tr), "setting.autoconnect.to|Germany")
  const fastest = Cli.parseSettings("Protocol: NordLynx\nAuto-connect: enabled\n")
  assert.equal(Labels.autoConnectText(fastest, last, tr), "setting.autoconnect.fastest")
  assert.equal(Labels.autoConnectText(Cli.parseSettings(""), last, tr), "setting.autoconnect.off|cityInCountry|Berlin|Germany")
})

test("option lists", () => {
  assert.deepEqual(Labels.pauseOptions(false, tr).map(o => o.value), ["5m", "15m", "30m", "1h"])
  assert.deepEqual(Labels.pauseOptions(true, tr).map(o => o.value), ["resume"])
  assert.equal(Labels.protocolName("openvpn_tcp"), "TCP")
  assert.equal(Labels.protocolIndex("nordwhisper"), 3)
  assert.equal(Labels.protocols(tr)[0].tooltip, "protocol.nordlynx")
})

test("the setup tile: what is wrong, or nothing", () => {
  assert.equal(Labels.setupHelp(vpn("", { installed: false }), tr), "setup.notInstalled")
  assert.equal(Labels.setupHelp(vpn("", { problem: "daemon" }), tr), "setup.daemonDown")
  assert.equal(Labels.setupHelp(vpn("", { problem: "access" }), tr), "setup.noAccess")
  assert.equal(Labels.setupHelp(vpn("", { loggedIn: false }), tr), "")
})

test("countries in the UI language where a string exists", () => {
  const ru = { ...tr, t: (key, ...args) => key === "country.DE" ? "Германия" : tr.t(key, ...args) }
  assert.equal(Labels.countryName("DE", "Germany", ru), "Германия")
  assert.equal(Labels.countryName("US", "United States", ru), "United States")
  assert.equal(Labels.countryName("", "Germany", ru), "Germany")
  assert.equal(Labels.targetLabel({ kind: "city", code: "DE", name: "Germany", city: "Berlin" }, ru), "cityInCountry|Berlin|Германия")
  assert.equal(Labels.place(vpn(connectedText), null, null, ru).caption, "Германия")
})
