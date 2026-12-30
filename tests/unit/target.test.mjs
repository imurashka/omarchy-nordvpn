// Tests for Target.js. Run: node --test tests/
import { test } from "node:test"
import assert from "node:assert/strict"
import { load } from "./load.mjs"
import { catalog, connectedText, markup, withCoords } from "./fixtures.mjs"

const Catalog = load("Catalog.js")
const Cli = load("Cli.js")
const Target = load("Target.js")

test("connect arguments", () => {
  assert.deepEqual(Target.connectArgs({ kind: "recommended" }), ["connect"])
  assert.deepEqual(Target.connectArgs({ kind: "country", code: "DE", name: "Germany" }), ["connect", "de"])
  assert.deepEqual(Target.connectArgs({ kind: "city", code: "LA", name: "Lao People's Democratic Republic", city: "Vientiane" }), ["connect", "Lao_Peoples_Democratic_Republic", "Vientiane"])
  assert.deepEqual(Target.connectArgs({ kind: "city", code: "US", name: "United States", city: "New York" }), ["connect", "United_States", "New_York"])
  assert.deepEqual(Target.connectArgs({ kind: "group", group: "Double_VPN" }), ["connect", "Double_VPN"])
})

test("auto-connect takes a place as connect does, and is turned on with it", () => {
  const args = t => Target.autoConnectArgs(t).join(" ")
  assert.equal(args({ kind: "recommended" }), "set autoconnect on")
  assert.equal(args({ kind: "country", code: "DE", name: "Germany" }), "set autoconnect on de")
  // The client drops an "off" or an "on" from a place; "no" is Norway to it.
  assert.equal(args({ kind: "country", code: "NO", name: "Norway" }), "set autoconnect on no")
  assert.equal(args({ kind: "city", code: "LA", name: "Lao People's Democratic Republic", city: "Vientiane" }), "set autoconnect on Lao_Peoples_Democratic_Republic Vientiane")
  assert.equal(args({ kind: "group", group: "Onion_Over_VPN" }), "set autoconnect on Onion_Over_VPN")
})

test("keys round-trip through targetFromKey", () => {
  for (const t of [{ kind: "recommended" }, { kind: "country", code: "DE", name: "Germany" }, { kind: "city", code: "DE", name: "Germany", city: "Berlin" }, { kind: "group", group: "Onion_Over_VPN" }, { kind: "group", group: "Double_VPN", code: "DE", name: "Germany" }, { kind: "group", group: "Double_VPN", code: "DE", name: "Germany", city: "Berlin" }]) {
    assert.deepEqual(Target.targetFromKey(Target.targetKey(t), catalog), t)
  }
  assert.equal(Target.targetFromKey("", catalog), null)
  assert.equal(Target.targetFromKey("t:DE:Atlantis", catalog), null)
  assert.equal(Target.targetFromKey("g:$(rm -rf)", catalog), null)
})

test("the way in uses the status group after a connect outside the panel", () => {
  const via = text => Target.viaTarget({ status: Cli.parseStatus(text) })
  const onion = connectedText.replace("Germany #1234", "Germany Onion #2")
  assert.deepEqual(via(onion + "Group: Onion Over VPN\n"), { kind: "group", group: "Onion_Over_VPN" })
  // A connect by the server's name leaves no Group line, a refused connect one of another group.
  assert.deepEqual(via(onion), { kind: "group", group: "Onion_Over_VPN" })
  assert.equal(via(connectedText + "Group: Onion Over VPN\n"), null)
  assert.deepEqual(via(connectedText + "Group: Obfuscated\n"), { kind: "group", group: "Obfuscated" })
  // The head names the place itself, so the way in has none.
  assert.deepEqual(Target.viaTarget({ wayInKey: "g:Obfuscated:DE:Berlin", catalog }), { kind: "group", group: "Obfuscated" })
})

test("reconnect: the last place while it is the connection, else what the status names", () => {
  const status = Cli.parseStatus(connectedText)
  const berlin = { kind: "city", code: "DE", name: "Germany", city: "Berlin" }
  const frankfurt = { kind: "city", code: "DE", name: "Germany", city: "Frankfurt" }
  assert.deepEqual(Target.reconnectTarget(frankfurt, status, catalog), frankfurt)
  // Connected from a terminal somewhere else: the status's city.
  assert.deepEqual(Target.reconnectTarget(berlin, status, catalog), frankfurt)
  assert.equal(Target.reconnectTarget(berlin, Cli.parseStatus(""), catalog), null)
  // A place in a group is one as well. The group alone is not: the VPN could leave the country.
  const double = Cli.parseStatus(connectedText.replace("Germany #1234", "France - Germany #7"))
  const inDouble = place => Target.inGroup("Double_VPN", place)
  const germany = { kind: "country", code: "DE", name: "Germany" }
  assert.deepEqual(Target.reconnectTarget(inDouble(germany), double, catalog), inDouble(germany))
  for (const last of [{ kind: "group", group: "Double_VPN" }, inDouble(berlin), germany])
    assert.deepEqual(Target.reconnectTarget(last, double, catalog), inDouble(frankfurt))
})

test("reconnect keeps the server group of a connection made outside the panel", () => {
  const back = (text, api) => Target.connectArgs(Target.reconnectTarget({ kind: "country", code: "DE", name: "Germany" }, Cli.parseStatus(text), catalog, api)).join(" ")
  const group = name => connectedText + "Group: " + name + "\n"
  const server = (name, host) => connectedText.replace("Germany #1234", name).replace("de1234", host)
  assert.equal(back(connectedText), "connect de")
  // Named by the server, whatever the Group line says.
  assert.equal(back(server("France - Germany #7", "fr-de7") + "Group: Double VPN\n"), "connect --group Double_VPN Germany Frankfurt")
  assert.equal(back(server("France - Germany #7", "fr-de7")), "connect --group Double_VPN Germany Frankfurt")
  assert.equal(back(server("Germany Onion #2", "de-onion2").replace("City: Frankfurt\n", "")), "connect --group Onion_Over_VPN de")
  assert.equal(back(server("France - Germany #7", "fr-de7").replace("Country: Germany", "Country: Nowhere")), "connect Double_VPN")
  assert.equal(back(group("Double VPN")), "connect de", "left by a refused connect")
  assert.equal(back(group("Obfuscated")), "connect --group Obfuscated Germany Frankfurt")
  assert.equal(back(connectedText.replace(/Hostname: .*\n/, "")), "connect Dedicated_Server")
  // A dedicated IP: the Group line, unless Nord's API knows better.
  const api = (dedicatedIp, name = "Germany #1234") => ({ name, dedicatedIp })
  assert.equal(back(group("Dedicated IP")), "connect Dedicated_IP")
  assert.equal(back(group("Dedicated IP"), api(null)), "connect Dedicated_IP")
  assert.equal(back(group("Dedicated IP"), api(false, "Poland #1")), "connect Dedicated_IP")
  assert.equal(back(group("Dedicated IP"), api(false)), "connect de")
  assert.equal(back(connectedText, api(true)), "connect Dedicated_IP")
  assert.equal(back(group("Obfuscated"), api(false)), "connect --group Obfuscated Germany Frankfurt")
  assert.equal(back(group(markup)), "connect Germany Frankfurt")
})

test("Hong Kong - Taiwan#3, the one name of NordVPN's with no space before the number, is Double VPN as any other", () => {
  const status = { server: "Hong Kong - Taiwan#3", host: "hk-tw3.nordvpn.com", country: "Taiwan", city: "Taipei", group: "", state: "connected" }
  assert.deepEqual([Target.connectionGroup(status, null), Target.entryOf(status)], ["Double_VPN", "Hong Kong"])
  assert.equal(Target.connectionGroup({ ...status, server: "Hong Kong Onion#3" }, null), "Onion_Over_VPN")
  assert.deepEqual([Target.connectionGroup({ ...status, server: "Taiwan#3" }, null), Target.entryOf({ server: "Taiwan#3" })], ["", ""])
})

test("a city is not the connection when it goes through a server group", () => {
  const frankfurt = { kind: "city", code: "DE", name: "Germany", city: "Frankfurt" }
  assert.equal(Target.targetMatchesStatus(frankfurt, Cli.parseStatus(connectedText)), true)
  const double = Cli.parseStatus(connectedText.replace("Germany #1234", "France - Germany #7"))
  assert.equal(Target.targetMatchesStatus(frankfurt, double), false)
  assert.equal(Target.targetMatchesStatus(Target.inGroup("Double_VPN", frankfurt), double), true)
  assert.equal(Target.targetMatchesStatus({ kind: "recommended" }, double), false)
})

test("the server groups a protocol does not have", () => {
  const lost = protocol => ["Double_VPN", "Onion_Over_VPN", "Dedicated_IP", "Obfuscated", "Dedicated_Server", "Standard_VPN_Servers"]
    .filter(group => Target.groupLostWith(protocol, { kind: "group", group }) !== "")
  assert.deepEqual(lost("nordlynx"), ["Obfuscated"])
  assert.deepEqual(lost("openvpn_udp"), ["Obfuscated", "Dedicated_Server"])
  assert.deepEqual(lost("nordwhisper"), ["Double_VPN", "Onion_Over_VPN", "Dedicated_IP", "Dedicated_Server"])
  assert.equal(Target.groupLostWith("nordwhisper", { kind: "recommended" }), "")
  assert.deepEqual(lost(""), [], "the settings are not read yet")
})

test("a key and its target, a server group in a place included", () => {
  for (const key of ["r", "c:DE", "t:DE:Berlin", "g:Double_VPN", "g:Double_VPN:DE", "g:Double_VPN:DE:Berlin"])
    assert.equal(Target.targetKey(Target.targetFromKey(key, catalog)), key)
  for (const key of ["", "c:ZZ", "g:Double_VPN:ZZ", "g:Double_VPN:DE:Atlantis", "g:Double_VPN:"]) assert.equal(Target.targetFromKey(key, catalog), null, key)
})

test("a country saved from the list of names is the same place in the full catalog, once", () => {
  const saved = ["n:Germany", "c:US", "c:DE", "n:Lao Peoples Democratic Republic", "s:de318", "n:Atlantis"]
  assert.deepEqual(Target.currentKeys(saved, catalog), ["c:DE", "c:US", "c:LA", "s:de318", "n:Atlantis"])
  assert.deepEqual(Target.currentKeys(saved, Catalog.catalogFromNames(["Germany"])), saved, "names only")
  assert.deepEqual(Target.currentKeys(saved, []), saved, "no catalog yet")
})

test("one server: its key, its command and what its name says", () => {
  const de318 = Target.targetFromKey("s:de318", catalog)
  assert.deepEqual(de318, { kind: "server", server: "de318", number: "318", code: "DE", name: "Germany", entryCode: "", entryName: "", group: "" })
  assert.deepEqual([Target.targetKey(de318), Target.connectArgs(de318)], ["s:de318", ["connect", "de318"]])
  const pair = Target.targetFromKey("s:us-de18", catalog)
  assert.deepEqual([pair.entryCode, pair.code, pair.group, Target.connectArgs(pair)], ["US", "DE", "Double_VPN", ["connect", "us-de18"]])
  assert.equal(Target.targetFromKey("s:de-onion2", catalog).group, "Onion_Over_VPN")
  assert.equal(Target.targetFromKey("s:uk7", Catalog.parseCatalog('[{"name":"United Kingdom","code":"GB","cities":[]}]')).code, "GB")
  for (const name of ["", "de", "318", "DE318", "de0318", "de1234567", "zz318", "zz-de1", "de-zz1", "de-tor1", "de318 us", "de318;id", "--de318", "de318\n", "socks-de1", "Germany #318"])
    assert.equal(Target.targetFromKey("s:" + name, catalog), null, name)
  assert.equal(Target.targetFromKey("s:de318", Catalog.catalogFromNames(["Germany"])), null, "names only")
})

test("a pair of Double VPN: its key, and no command without the name of one of its servers", () => {
  const pair = Target.targetFromKey("p:US:DE", catalog)
  assert.deepEqual(pair, { kind: "pair", code: "DE", name: "Germany", entryCode: "US", entryName: "United States", group: "Double_VPN" })
  assert.equal(Target.targetKey(pair), "p:US:DE")
  assert.equal(Target.connectArgs(pair), null)
  assert.deepEqual(Target.connectArgs({ ...pair, server: "us-de18" }), ["connect", "--group", "Double_VPN", "us-de18"])
  for (const key of ["p:US", "p:us:de", "p:US:XX", "p:XX:DE", "p:US:DE:Berlin"]) assert.equal(Target.targetFromKey(key, catalog), null, key)
})

test("a pair is the connection when the server's name has its entry and the status its exit; Reconnect goes to it then", () => {
  const on = (server, country = "Germany") => ({ state: "connected", server, host: "", country, city: "Frankfurt", group: "" })
  const pair = Target.targetFromKey("p:US:DE", catalog)
  const matches = status => Target.targetMatchesStatus(pair, status, null)
  assert.deepEqual([on("United States - Germany #10"), on("Netherlands - Germany #10"), on("Germany #10"), on("Germany - United States #10", "United States")].map(matches), [true, false, false, false])
  assert.equal(Target.reconnectTarget(pair, on("United States - Germany #10"), catalog, null), pair)
  assert.equal(Target.targetKey(Target.reconnectTarget(pair, on("Netherlands - Germany #10"), catalog, null)), "g:Double_VPN:DE:Frankfurt")
})

test("reconnect goes to the server that was asked for by its name, and only while it is the connection", () => {
  const back = (last, text) => Target.connectArgs(Target.reconnectTarget(Target.targetFromKey(last, catalog), Cli.parseStatus(text), catalog)).join(" ")
  const double = connectedText.replace("Germany #1234", "United States - Germany #18").replace("de1234", "us-de18")
  assert.equal(back("s:de1234", connectedText), "connect de1234")
  assert.equal(back("s:de123", connectedText), "connect Germany Frankfurt")
  assert.equal(back("s:us-de18", double), "connect us-de18")
  assert.equal(back("s:us-de19", double), "connect --group Double_VPN Germany Frankfurt")
  assert.equal(Target.viaTarget({ wayInKey: "s:de1234", catalog }), null)
  assert.deepEqual(Target.viaTarget({ wayInKey: "s:de-onion2", catalog }), { kind: "group", group: "Onion_Over_VPN" })
  assert.deepEqual(["s:us-de18", "s:de1234"].map(key => Target.groupLostWith("nordwhisper", Target.targetFromKey(key, catalog))), ["Double_VPN", ""])
})

test("reconnect uses the status country when the saved target is Fastest server", () => {
  const last = Target.targetFromKey("r", withCoords)
  const status = Cli.parseStatus("Status: Connected\nCountry: Poland\n")
  assert.deepEqual(Target.reconnectTarget(last, status, withCoords), { kind: "country", code: "PL", name: "Poland" })
})
