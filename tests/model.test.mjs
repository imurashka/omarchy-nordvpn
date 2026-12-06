// Tests for Model.js. Run: node --test tests/
import { test } from "node:test"
import assert from "node:assert/strict"
import { readFileSync } from "node:fs"
// Loaded in this realm, not a vm context, so `instanceof Array` and deep
// equality see the same Array as the tests.
const source = readFileSync(new URL("../plugin/Model.js", import.meta.url), "utf8").replace(/^\.pragma library\s*$/m, "")
const names = [...source.matchAll(/^function (\w+)/gm)].map(m => m[1])
const M = new Function(source + "\nreturn { " + names.join(", ") + " }")()

// What `nordvpn status` prints while connected, in the format of
// cli/cli_status.go in nordvpn-linux 6.1.1.
const connected = `Status: Connected
Server: Germany #1234
Hostname: de1234.nordvpn.com
IP: 185.130.184.20
Country: Germany
City: Frankfurt
Protocol: NordLynx
Post-quantum VPN: Disabled
Transfer: 1.25 MiB received, 312.40 KiB sent
Uptime: 1 hour 5 minutes 3 seconds
`

const catalog = M.parseCatalog(JSON.stringify([
  { name: "Germany", code: "DE", serverCount: 600, cities: [
    { name: "Frankfurt", serverCount: 300 }, { name: "Berlin", serverCount: 200 }, { name: "Hamburg", serverCount: 100 }] },
  { name: "Lao People's Democratic Republic", code: "LA", serverCount: 2, cities: [{ name: "Vientiane", serverCount: 2 }] },
  { name: "United States", code: "US", serverCount: 2000, cities: [{ name: "New York", serverCount: 400 }, { name: "Seattle", serverCount: 90 }] },
  { name: "<img src=x>", code: "XX", serverCount: 1, cities: [] },
  { name: "Bad code", code: "zz", serverCount: 1, cities: [] },
  { name: "Andorra", code: "AD", serverCount: 2, cities: [{ name: "Andorra la Vella", serverCount: 2 }, { name: "<b>x</b>", serverCount: 1 }] }
]))

test("parses a connected status", () => {
  const s = M.parseStatus(connected)
  assert.equal(s.state, "connected")
  assert.equal(s.country, "Germany")
  assert.equal(s.city, "Frankfurt")
  assert.equal(s.hostname, "de1234.nordvpn.com")
  assert.equal(s.received, "1.25 MiB")
  assert.equal(s.sent, "312.40 KiB")
  assert.equal(s.uptime, 3903)
  assert.equal(s.pauseLeft, -1)
})

test("parses disconnected and paused status", () => {
  assert.equal(M.parseStatus("Status: Disconnected\n").state, "disconnected")
  const p = M.parseStatus("Status: Paused\nPause time left: 04:59\n")
  assert.equal(p.state, "paused")
  assert.equal(p.pauseLeft, 299)
  assert.equal(M.parseStatus("").known, false)
})

test("parses settings as nordvpn 6.1.1 prints them", () => {
  const s = M.parseSettings(`Protocol: NordLynx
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
  assert.equal(M.protocolValue("OpenVPN TCP"), "openvpn_tcp")
  assert.equal(M.protocolValue("OpenVPN UDP"), "openvpn_udp")
  assert.equal(M.protocolValue("NordWhisper"), "nordwhisper")
})

test("account: logged out, logged in, and never the email", () => {
  assert.equal(M.parseAccount("You're not logged in.\n", 1).loggedIn, false)
  const a = M.parseAccount("Account information\nEmail address: someone@example.com\nSubscription: Active until Aug 14, 2027\n", 0)
  assert.equal(a.loggedIn, true)
  assert.equal(a.subscription, "Active until Aug 14, 2027")
  assert.equal(JSON.stringify(a).includes("@"), false)
})

test("drops malformed and markup-shaped catalog entries", () => {
  assert.deepEqual(catalog.map(c => c.code), ["AD", "DE", "LA", "US"])
  assert.deepEqual(catalog[0].cities.map(c => c.name), ["Andorra la Vella"])
  assert.deepEqual(catalog[1].cities.map(c => c.name), ["Berlin", "Frankfurt", "Hamburg"])
  assert.deepEqual(M.parseCatalog("not json"), [])
  assert.deepEqual(M.parseCatalog("{}"), [])
})

test("connect arguments", () => {
  assert.deepEqual(M.connectArgs({ kind: "recommended" }), ["connect"])
  assert.deepEqual(M.connectArgs({ kind: "country", code: "DE", name: "Germany" }), ["connect", "de"])
  assert.deepEqual(M.connectArgs({ kind: "city", code: "US", name: "United States", city: "New York" }), ["connect", "United_States", "New_York"])
  assert.deepEqual(M.connectArgs({ kind: "city", code: "LA", name: "Lao People's Democratic Republic", city: "Vientiane" }), ["connect", "Lao_Peoples_Democratic_Republic", "Vientiane"])
  assert.deepEqual(M.connectArgs({ kind: "group", group: "Double_VPN" }), ["connect", "Double_VPN"])
})

test("keys round-trip through targetFromKey", () => {
  for (const t of [{ kind: "recommended" }, { kind: "country", code: "DE", name: "Germany" }, { kind: "city", code: "DE", name: "Germany", city: "Berlin" }, { kind: "group", group: "Onion_Over_VPN" }]) {
    assert.deepEqual(M.targetFromKey(M.targetKey(t), catalog), t)
  }
  assert.equal(M.targetFromKey("t:DE:Atlantis", catalog), null)
  assert.equal(M.targetFromKey("g:$(rm -rf)", catalog), null)
})

test("search ranks prefix matches first and finds cities and codes", () => {
  assert.equal(M.search(catalog, "ger")[0].target.code, "DE")
  assert.equal(M.search(catalog, "us")[0].target.code, "US")
  const berlin = M.search(catalog, "berl")
  assert.equal(berlin.length, 1)
  assert.equal(berlin[0].target.city, "Berlin")
  assert.equal(M.search(catalog, "vella")[0].target.city, "Andorra la Vella")
  assert.deepEqual(M.search(catalog, "   "), [])
})

test("location rows: quick, recents that aren't favorites, countries, expansion", () => {
  const rows = M.locationRows(catalog, "", ["t:DE:Berlin", "c:US"], ["c:LA", "c:US", "r"], "DE")
  const types = rows.map(r => r.type + (r.label ? ":" + r.label : ""))
  assert.deepEqual(types.slice(0, 4), ["quick", "header:recent", "country", "header:countries"])
  assert.equal(rows[2].target.code, "LA")
  assert.equal(rows[2].recent, true)
  const de = rows.findIndex(r => r.type === "country" && r.target.code === "DE")
  assert.equal(rows[de].expanded, true)
  assert.deepEqual(rows.slice(de + 1, de + 4).map(r => r.title), ["Berlin", "Frankfurt", "Hamburg"])
  assert.equal(rows[de + 1].nested, true)
  const us = rows.find(r => r.type === "country" && r.target.code === "US")
  assert.equal(us.favorite, true)
  // Only the Recent section's rows can be removed from it.
  const la = rows.find((r, i) => i > 3 && r.type === "country" && r.target.code === "LA")
  assert.equal(la.recent, undefined)
})

test("favorite tiles keep their order and skip what left the catalog", () => {
  const tiles = M.favoriteRows(catalog, ["t:DE:Berlin", "c:ZZ", "g:Double_VPN", "c:US"])
  assert.deepEqual(tiles.map(t => t.title), ["Berlin", "Double VPN", "United States"])
})

test("map: places, home from the time zone, server load", () => {
  const withCoords = M.parseCatalog(JSON.stringify([
    { name: "Poland", code: "PL", serverCount: 100, cities: [{ name: "Warsaw", serverCount: 100, latitude: 52.25, longitude: 21 }] },
    { name: "Germany", code: "DE", serverCount: 600, cities: [
      { name: "Berlin", serverCount: 200, latitude: 52.5, longitude: 13.4 },
      { name: "Frankfurt", serverCount: 300, latitude: 50.1, longitude: 8.7 },
      { name: "Nowhere", serverCount: 999, latitude: "x", longitude: 1 }] }
  ]))
  assert.equal(M.placeOf(withCoords, "Germany", "").city, "Frankfurt")
  assert.equal(M.placeOf(withCoords, "Germany", "Berlin").lat, 52.5)
  assert.equal(M.homeFromZone("/usr/share/zoneinfo/Europe/Warsaw", withCoords).code, "PL")
  assert.equal(M.homeFromZone("../usr/share/zoneinfo/Poland", withCoords).city, "Warsaw")
  assert.equal(M.homeFromZone("/usr/share/zoneinfo/Etc/UTC", withCoords), null)
  assert.equal(M.validServerName("Germany #1671"), true)
  assert.equal(M.validServerName("United States #9001"), true)
  assert.equal(M.validServerName("Germany #1671&limit=999"), false)
  assert.equal(M.parseServerLoad('[{"name":"Germany #1671","load":4}]', "Germany #1671"), 4)
  // What the API sends back for a filter it ignores: some other server.
  assert.equal(M.parseServerLoad('[{"name":"United Kingdom #765","load":9}]', "Germany #1671"), -1)
  const p = M.project(0, 0, 360, 100, 80, -20)
  assert.deepEqual(p, { x: 180, y: 80 })
})

test("cursor steps over headers", () => {
  const rows = M.locationRows(catalog, "", [], ["c:US"], "")
  assert.equal(M.firstSelectable(rows), 0)
  assert.equal(rows[M.stepIndex(rows, 0, 1)].type, "country")
  assert.equal(M.stepIndex(rows, 0, -1), 0)
})

test("favorites toggle and recents stay short", () => {
  assert.deepEqual(M.toggleKey(["c:DE"], "c:US"), ["c:DE", "c:US"])
  assert.deepEqual(M.toggleKey(["c:DE", "c:US"], "c:DE"), ["c:US"])
  assert.deepEqual(M.pushRecent(["a", "b", "c"], "b", 3), ["b", "a", "c"])
})

test("flags and cleaning", () => {
  assert.equal(M.flag("DE"), "\u{1F1E9}\u{1F1EA}")
  assert.equal(M.flag("de"), "")
  assert.equal(M.clean("\u001b[33mWarning\u001b[0m\u0007 text"), "Warning  text")
  assert.deepEqual(M.parseList("Dedicated_IP\nDouble_VPN\n<script>\nP2P\n"), ["Dedicated_IP", "Double_VPN", "P2P"])
})
