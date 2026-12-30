// Tests for Catalog.js. Run: node --test tests/
import { test } from "node:test"
import assert from "node:assert/strict"
import { load } from "./load.mjs"
import { catalog, connectedText, markup, withCoords } from "./fixtures.mjs"

const Catalog = load("Catalog.js")
const Cli = load("Cli.js")
const Labels = load("Labels.js")

test("drops malformed and markup-shaped catalog entries", () => {
  assert.deepEqual(catalog.map(c => c.code), ["AD", "DE", "LA", "US"])
  assert.deepEqual(catalog[0].cities.map(c => c.name), ["Andorra la Vella"])
  assert.deepEqual(catalog[1].cities.map(c => c.name), ["Berlin", "Frankfurt", "Hamburg"])
  // tagName() drops the apostrophes, and "--group" would be left.
  for (const name of ["-x", " -x", "'-x", "’--group", "' ’-x"]) assert.equal(Catalog.validName(name), false, name)
  assert.equal(Catalog.validName("A\u007fB"), false)
  assert.equal(Catalog.validName("A\u0001"), false)
  assert.deepEqual([80, 81].map(length => Catalog.validName("x".repeat(length))), [true, false])
  assert.equal(Catalog.validName("Bosnia-Herzegovina"), true)
  const cities = Catalog.parseCatalog(JSON.stringify([{ name: "Germany", code: "DE", cities: [{ name: "-rf" }, { name: "--help" }, { name: "Berlin" }] }]))[0].cities
  assert.deepEqual(cities.map(c => c.name), ["Berlin"])
  // Not JSON, or not a list.
  for (const text of ["<html>", '{"a":1}']) assert.deepEqual(Catalog.parseCatalog(text), [], text)
})

test("the catalog keeps the first country per code and rounds server counts down", () => {
  const places = Catalog.parseCatalog(JSON.stringify([
    { code: "DE", name: "Germany", serverCount: 20.8, cities: [{ name: "Berlin", serverCount: 3.9 }] },
    { code: "DE", name: "Other", serverCount: 99, cities: [] }
  ]))
  assert.deepEqual(places.map(c => [c.code, c.name, c.servers, c.cities.map(city => city.servers)]),
    [["DE", "Germany", 20, [3]]])
})

test("a city without two numbers in range has no place on the map", () => {
  const place = (latitude, longitude) => {
    const city = Catalog.parseCatalog(JSON.stringify([{ code: "DE", name: "Germany", cities: [{ name: "Berlin", latitude, longitude }] }]))[0].cities[0]
    return [city.lat, city.lon]
  }
  assert.deepEqual([place(52.5, 13.4), place(0, 0)], [[52.5, 13.4], [0, 0]])
  for (const [lat, lon] of [[null, 13.4], [52.5, null], ["", ""], [[], []], ["52.5", 13.4], [undefined, 13.4], [91, 0], [0, 181]]) assert.deepEqual(place(lat, lon), [null, null], JSON.stringify([lat, lon]))
})

test("a country without a translation keeps its English name, and sorts by it", () => {
  const ru = { t: key => ({ "country.DE": "Германия" })[key] ?? key }
  const places = Catalog.localize([{ name: "Germany", code: "DE" }, { name: "Atlantis", code: "XA" }], c => Labels.countryName(c.code, c.name, ru))
  assert.deepEqual(places.map(c => c.local), ["Atlantis", "Германия"])
})

test("connect arguments", () => {
  assert.deepEqual(Catalog.connectArgs({ kind: "recommended" }), ["connect"])
  assert.deepEqual(Catalog.connectArgs({ kind: "country", code: "DE", name: "Germany" }), ["connect", "de"])
  assert.deepEqual(Catalog.connectArgs({ kind: "city", code: "LA", name: "Lao People's Democratic Republic", city: "Vientiane" }), ["connect", "Lao_Peoples_Democratic_Republic", "Vientiane"])
  assert.deepEqual(Catalog.connectArgs({ kind: "city", code: "US", name: "United States", city: "New York" }), ["connect", "United_States", "New_York"])
  assert.deepEqual(Catalog.connectArgs({ kind: "group", group: "Double_VPN" }), ["connect", "Double_VPN"])
})

test("auto-connect takes a place as connect does, and is turned on with it", () => {
  const args = t => Catalog.autoConnectArgs(t).join(" ")
  assert.equal(args({ kind: "recommended" }), "set autoconnect on")
  assert.equal(args({ kind: "country", code: "DE", name: "Germany" }), "set autoconnect on de")
  // The client drops an "off" or an "on" from a place; "no" is Norway to it.
  assert.equal(args({ kind: "country", code: "NO", name: "Norway" }), "set autoconnect on no")
  assert.equal(args({ kind: "city", code: "LA", name: "Lao People's Democratic Republic", city: "Vientiane" }), "set autoconnect on Lao_Peoples_Democratic_Republic Vientiane")
  assert.equal(args({ kind: "group", group: "Onion_Over_VPN" }), "set autoconnect on Onion_Over_VPN")
})

test("keys round-trip through targetFromKey", () => {
  for (const t of [{ kind: "recommended" }, { kind: "country", code: "DE", name: "Germany" }, { kind: "city", code: "DE", name: "Germany", city: "Berlin" }, { kind: "group", group: "Onion_Over_VPN" }, { kind: "group", group: "Double_VPN", code: "DE", name: "Germany" }, { kind: "group", group: "Double_VPN", code: "DE", name: "Germany", city: "Berlin" }]) {
    assert.deepEqual(Catalog.targetFromKey(Catalog.targetKey(t), catalog), t)
  }
  assert.equal(Catalog.targetFromKey("", catalog), null)
  assert.equal(Catalog.targetFromKey("t:DE:Atlantis", catalog), null)
  assert.equal(Catalog.targetFromKey("g:$(rm -rf)", catalog), null)
})

test("search ranks prefix matches first and finds cities and codes", () => {
  assert.equal(Catalog.search(catalog, "ger")[0].target.code, "DE")
  assert.equal(Catalog.search(catalog, "us")[0].target.code, "US")
  const berlin = Catalog.search(catalog, "berl")
  assert.equal(berlin.length, 1)
  assert.equal(berlin[0].target.city, "Berlin")
  assert.equal(Catalog.search(catalog, "vella")[0].target.city, "Andorra la Vella")
  assert.deepEqual(Catalog.search(catalog, "   "), [])
})

test("search: exact, then name starts, then word starts, then anywhere; at most 120", () => {
  const names = ["Anan", "An", "Bandar", "Big Anse", "Andorra"]
  const big = Catalog.parseCatalog(JSON.stringify(names.map((name, i) => ({ name, code: String.fromCharCode(65 + i) + "Z", cities: [] }))))
  assert.deepEqual(Catalog.search(big, "an").map(h => h.country.name), ["An", "Anan", "Andorra", "Big Anse", "Bandar"])
  const many = Catalog.parseCatalog(JSON.stringify([{ name: "Atlantis", code: "AT", cities: Array.from({ length: 200 }, (_, i) => ({ name: "Ancity " + i })) }]))
  assert.equal(Catalog.search(many, "an").length, 120)
})

test("server names and loads from the API", () => {
  assert.equal(Catalog.validServerName("Germany #1671"), true)
  assert.equal(Catalog.validServerName("pl282.nordvpn.com"), false)
  assert.equal(Catalog.validServerName("United States #9001"), true)
  assert.equal(Catalog.validServerName("Hong Kong - Taiwan#3"), true)
  assert.equal(Catalog.validServerName("Germany #1671&limit=999"), false)
  assert.equal(Catalog.parseServerLoad('[{"name":"Germany #1671","load":4}]', "Germany #1671"), 4)
  assert.equal(Catalog.parseServerLoad('[{"name":"Germany #1671","load":100}]', "Germany #1671"), 100)
  assert.equal(Catalog.parseServerLoad('[{"name":"Germany #1671","load":101}]', "Germany #1671"), -1)
  for (const load of ["null", '""', "[]", '"4"', "true"]) assert.equal(Catalog.parseServerLoad(`[{"name":"Germany #1671","load":${load}}]`, "Germany #1671"), -1, load)
  // What the API sends back for a filter it ignores: some other server.
  assert.equal(Catalog.parseServerLoad('[{"name":"United Kingdom #765","load":9}]', "Germany #1671"), -1)
})

test("the way in uses the status group after a connect outside the panel", () => {
  const via = text => Catalog.viaTarget({ status: Cli.parseStatus(text) })
  const onion = connectedText.replace("Germany #1234", "Germany Onion #2")
  assert.deepEqual(via(onion + "Group: Onion Over VPN\n"), { kind: "group", group: "Onion_Over_VPN" })
  // A connect by the server's name leaves no Group line, a refused connect one of another group.
  assert.deepEqual(via(onion), { kind: "group", group: "Onion_Over_VPN" })
  assert.equal(via(connectedText + "Group: Onion Over VPN\n"), null)
  assert.deepEqual(via(connectedText + "Group: Obfuscated\n"), { kind: "group", group: "Obfuscated" })
  // The head names the place itself, so the way in has none.
  assert.deepEqual(Catalog.viaTarget({ wayInKey: "g:Obfuscated:DE:Berlin", catalog }), { kind: "group", group: "Obfuscated" })
})

test("flags", () => {
  assert.equal(Catalog.flag("DE"), "\u{1F1E9}\u{1F1EA}")
  assert.equal(Catalog.flag("de"), "")
})

test("search finds a country by its ISO code, the aliases UK, USA and UAE, and its local name", () => {
  const gb = Catalog.parseCatalog(JSON.stringify([
    { name: "United Kingdom", code: "GB", serverCount: 1, cities: [] },
    { name: "Ukraine", code: "UA", serverCount: 1, cities: [] }]))
  assert.equal(Catalog.search(gb, "gb")[0].target.code, "GB")
  assert.deepEqual(Catalog.search(gb, "UK").map(h => h.target.code), ["GB", "UA"])
  const alias = Catalog.parseCatalog(JSON.stringify([
    { name: "United Arab Emirates", code: "AE", serverCount: 1, cities: [] },
    { name: "United States", code: "US", serverCount: 1, cities: [] },
    { name: "Zambia", code: "ZM", serverCount: 1, cities: [{ name: "Lusaka", serverCount: 1 }] }]))
  assert.deepEqual(["usa", "UAE"].map(q => Catalog.search(alias, q)[0].target.code), ["US", "AE"])
  const local = Catalog.localize(catalog, c => ({ DE: "Германия", US: "США" })[c.code] || c.name)
  assert.equal(Catalog.search(local, "герм")[0].target.code, "DE")
  assert.equal(Catalog.search(local, "germ")[0].target.code, "DE")
  assert.equal(Catalog.search(local, "сш")[0].target.name, "United States")
  // Letters that have no accent to take away, an apostrophe of the keyboard, the
  // hamza, the Arabic letters of a Persian name, a final sigma, a Sinhala joiner.
  const named = names => Catalog.localize(catalog, c => names[c.code] || c.name)
  for (const [name, query] of [["Irak", "ırak"], ["Mısır", "misir"], ["Włochy", "wlochy"], ["Đức", "duc"], ["Østrig", "ostrig"], ["Færøerne", "faeroerne"],
    ["Großbritannien", "GROSSBRITANNIEN"], ["Þýskaland", "thyskaland"], ["Svíþjóð", "svithjod"], ["В’єтнам", "в'єтнам"], ["Oʻzbekiston", "o'zbekiston"], ["צ׳ילה", "צ'ילה"],
    ["ألمانيا", "المانيا"], ["المملكة المتحدة", "المملكه المتحده"], ["ترکیه", "تركيه"], ["Ισπανία", "ΙΣ"], ["බ්‍රසීලය", "බ්රසීලය"]])
    assert.equal(Catalog.search(named({ DE: name }), query)[0]?.target.code, "DE", query)
  assert.deepEqual(local.map(c => c.local), ["Andorra", "Lao People's Democratic Republic", "Германия", "США"])
  assert.equal(catalog[0].local, undefined)
})

test("search: the whole name of a country comes before another country's code", () => {
  const vi = Catalog.localize(Catalog.parseCatalog(JSON.stringify([
    { name: "Malaysia", code: "MY", serverCount: 1, cities: [] }, { name: "United States", code: "US", serverCount: 1, cities: [] }])), c => c.code === "US" ? "Mỹ" : c.name)
  for (const query of ["Mỹ", "my"]) assert.deepEqual(Catalog.search(vi, query).map(h => h.target.code), ["US", "MY"], query)
})

test("reconnect: the last place while it is the connection, else what the status names", () => {
  const status = Cli.parseStatus(connectedText)
  const berlin = { kind: "city", code: "DE", name: "Germany", city: "Berlin" }
  const frankfurt = { kind: "city", code: "DE", name: "Germany", city: "Frankfurt" }
  assert.deepEqual(Catalog.reconnectTarget(frankfurt, status, catalog), frankfurt)
  // Connected from a terminal somewhere else: the status's city.
  assert.deepEqual(Catalog.reconnectTarget(berlin, status, catalog), frankfurt)
  assert.equal(Catalog.reconnectTarget(berlin, Cli.parseStatus(""), catalog), null)
  // A place in a group is one as well. The group alone is not: the VPN could leave the country.
  const double = Cli.parseStatus(connectedText.replace("Germany #1234", "France - Germany #7"))
  const inDouble = place => Catalog.inGroup("Double_VPN", place)
  const germany = { kind: "country", code: "DE", name: "Germany" }
  assert.deepEqual(Catalog.reconnectTarget(inDouble(germany), double, catalog), inDouble(germany))
  for (const last of [{ kind: "group", group: "Double_VPN" }, inDouble(berlin), germany])
    assert.deepEqual(Catalog.reconnectTarget(last, double, catalog), inDouble(frankfurt))
})

test("reconnect keeps the server group of a connection made outside the panel", () => {
  const back = (text, api) => Catalog.connectArgs(Catalog.reconnectTarget({ kind: "country", code: "DE", name: "Germany" }, Cli.parseStatus(text), catalog, api)).join(" ")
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
  assert.deepEqual([Catalog.connectionGroup(status, null), Catalog.entryOf(status)], ["Double_VPN", "Hong Kong"])
  assert.equal(Catalog.connectionGroup({ ...status, server: "Hong Kong Onion#3" }, null), "Onion_Over_VPN")
  assert.deepEqual([Catalog.connectionGroup({ ...status, server: "Taiwan#3" }, null), Catalog.entryOf({ server: "Taiwan#3" })], ["", ""])
})

test("a city is not the connection when it goes through a server group", () => {
  const frankfurt = { kind: "city", code: "DE", name: "Germany", city: "Frankfurt" }
  assert.equal(Catalog.targetMatchesStatus(frankfurt, Cli.parseStatus(connectedText)), true)
  const double = Cli.parseStatus(connectedText.replace("Germany #1234", "France - Germany #7"))
  assert.equal(Catalog.targetMatchesStatus(frankfurt, double), false)
  assert.equal(Catalog.targetMatchesStatus(Catalog.inGroup("Double_VPN", frankfurt), double), true)
  assert.equal(Catalog.targetMatchesStatus({ kind: "recommended" }, double), false)
})

test("the server groups a protocol does not have", () => {
  const lost = protocol => ["Double_VPN", "Onion_Over_VPN", "Dedicated_IP", "Obfuscated", "Dedicated_Server", "Standard_VPN_Servers"]
    .filter(group => Catalog.groupLostWith(protocol, { kind: "group", group }) !== "")
  assert.deepEqual(lost("nordlynx"), ["Obfuscated"])
  assert.deepEqual(lost("openvpn_udp"), ["Obfuscated", "Dedicated_Server"])
  assert.deepEqual(lost("nordwhisper"), ["Double_VPN", "Onion_Over_VPN", "Dedicated_IP", "Dedicated_Server"])
  assert.equal(Catalog.groupLostWith("nordwhisper", { kind: "recommended" }), "")
  assert.deepEqual(lost(""), [], "the settings are not read yet")
})

test("a key and its target, a server group in a place included", () => {
  for (const key of ["r", "c:DE", "t:DE:Berlin", "g:Double_VPN", "g:Double_VPN:DE", "g:Double_VPN:DE:Berlin"])
    assert.equal(Catalog.targetKey(Catalog.targetFromKey(key, catalog)), key)
  for (const key of ["", "c:ZZ", "g:Double_VPN:ZZ", "g:Double_VPN:DE:Atlantis", "g:Double_VPN:"]) assert.equal(Catalog.targetFromKey(key, catalog), null, key)
})

test("a country saved from the list of names is the same place in the full catalog, once", () => {
  const saved = ["n:Germany", "c:US", "c:DE", "n:Lao Peoples Democratic Republic", "s:de318", "n:Atlantis"]
  assert.deepEqual(Catalog.currentKeys(saved, catalog), ["c:DE", "c:US", "c:LA", "s:de318", "n:Atlantis"])
  // The same list, not a copy, when there is nothing to change.
  assert.equal(Catalog.currentKeys(saved, Catalog.catalogFromNames(["Germany"])), saved, "names only")
  assert.equal(Catalog.currentKeys(saved, []), saved, "no catalog yet")
})

test("one server: its key, its command and what its name says", () => {
  const de318 = Catalog.targetFromKey("s:de318", catalog)
  assert.deepEqual(de318, { kind: "server", server: "de318", number: "318", code: "DE", name: "Germany", entryCode: "", entryName: "", group: "" })
  assert.deepEqual([Catalog.targetKey(de318), Catalog.connectArgs(de318)], ["s:de318", ["connect", "de318"]])
  const pair = Catalog.targetFromKey("s:us-de18", catalog)
  assert.deepEqual([pair.entryCode, pair.code, pair.group, Catalog.connectArgs(pair)], ["US", "DE", "Double_VPN", ["connect", "us-de18"]])
  assert.equal(Catalog.targetFromKey("s:de-onion2", catalog).group, "Onion_Over_VPN")
  assert.equal(Catalog.targetFromKey("s:uk7", Catalog.parseCatalog('[{"name":"United Kingdom","code":"GB","cities":[]}]')).code, "GB")
  for (const name of ["", "de", "318", "DE318", "de0318", "de1234567", "zz318", "zz-de1", "de-zz1", "de-tor1", "de318 us", "de318;id", "--de318", "de318\n", "socks-de1", "Germany #318"])
    assert.equal(Catalog.targetFromKey("s:" + name, catalog), null, name)
  assert.equal(Catalog.targetFromKey("s:de318", Catalog.catalogFromNames(["Germany"])), null, "names only")
})

test("a pair of Double VPN: its key, and no command without the name of one of its servers", () => {
  const pair = Catalog.targetFromKey("p:US:DE", catalog)
  assert.deepEqual(pair, { kind: "pair", code: "DE", name: "Germany", entryCode: "US", entryName: "United States", group: "Double_VPN" })
  assert.equal(Catalog.targetKey(pair), "p:US:DE")
  assert.equal(Catalog.connectArgs(pair), null)
  assert.deepEqual(Catalog.connectArgs({ ...pair, server: "us-de18" }), ["connect", "--group", "Double_VPN", "us-de18"])
  for (const key of ["p:US", "p:us:de", "p:US:XX", "p:XX:DE", "p:US:DE:Berlin"]) assert.equal(Catalog.targetFromKey(key, catalog), null, key)
})

test("a pair is the connection when the server's name has its entry and the status its exit; Reconnect goes to it then", () => {
  const on = (server, country = "Germany") => ({ state: "connected", server, host: "", country, city: "Frankfurt", group: "" })
  const pair = Catalog.targetFromKey("p:US:DE", catalog)
  const matches = status => Catalog.targetMatchesStatus(pair, status, null)
  assert.deepEqual([on("United States - Germany #10"), on("Netherlands - Germany #10"), on("Germany #10"), on("Germany - United States #10", "United States")].map(matches), [true, false, false, false])
  assert.equal(Catalog.reconnectTarget(pair, on("United States - Germany #10"), catalog, null), pair)
  assert.equal(Catalog.targetKey(Catalog.reconnectTarget(pair, on("Netherlands - Germany #10"), catalog, null)), "g:Double_VPN:DE:Frankfurt")
})

test("reconnect goes to the server that was asked for by its name, and only while it is the connection", () => {
  const back = (last, text) => Catalog.connectArgs(Catalog.reconnectTarget(Catalog.targetFromKey(last, catalog), Cli.parseStatus(text), catalog)).join(" ")
  const double = connectedText.replace("Germany #1234", "United States - Germany #18").replace("de1234", "us-de18")
  assert.equal(back("s:de1234", connectedText), "connect de1234")
  assert.equal(back("s:de123", connectedText), "connect Germany Frankfurt")
  assert.equal(back("s:us-de18", double), "connect us-de18")
  assert.equal(back("s:us-de19", double), "connect --group Double_VPN Germany Frankfurt")
  assert.equal(Catalog.viaTarget({ wayInKey: "s:de1234", catalog }), null)
  assert.deepEqual(Catalog.viaTarget({ wayInKey: "s:de-onion2", catalog }), { kind: "group", group: "Onion_Over_VPN" })
  assert.deepEqual(["s:us-de18", "s:de1234"].map(key => Catalog.groupLostWith("nordwhisper", Catalog.targetFromKey(key, catalog))), ["Double_VPN", ""])
})

test("whether a server is a dedicated IP, from the API", () => {
  const answer = groups => JSON.stringify([{ name: "Germany #1671", load: 4, groups }])
  const read = text => Catalog.parseDedicatedIp(text, "Germany #1671")
  assert.deepEqual([read(answer([{ id: 9 }, { id: 19 }])), read(answer([{ id: 11 }])), read(answer([])), read(answer("x")), read("no")], [true, false, null, null, null])
  assert.equal(Catalog.parseDedicatedIp(answer([{ id: 9 }]), "Germany #1"), null)
})

test("reconnect uses the status country when the saved target is Fastest server", () => {
  const last = Catalog.targetFromKey("r", withCoords)
  const status = Cli.parseStatus("Status: Connected\nCountry: Poland\n")
  assert.deepEqual(Catalog.reconnectTarget(last, status, withCoords), { kind: "country", code: "PL", name: "Poland" })
})
