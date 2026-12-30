// Tests for Servers.js, and for servers.jq, which makes the list it reads.
// Run: node --test tests/
import { test } from "node:test"
import assert from "node:assert/strict"
import { spawnSync } from "node:child_process"
import { readFileSync } from "node:fs"
import { fileURLToPath } from "node:url"
import { load } from "./load.mjs"

const Catalog = load("Catalog.js")
const Rows = load("Rows.js")
const Servers = load("Servers.js")

const ALL = [3, 5, 35, 51]
const NO_WHISPER = [3, 5, 35]

// A server as the API gives it.
function raw(host, code, city, { groups = [11], technologies = ALL, entry, ...more } = {}) {
  return {
    hostname: host + ".nordvpn.com", status: "online", locations: [{ country: { code, city: { name: city } } }],
    specifications: [{ identifier: "version", values: [{ value: "2.1.0" }] }].concat(entry ? [{ identifier: "entry_location_country_code", values: [{ value: entry }] }] : []),
    groups: groups.concat(19).map(id => ({ id })), technologies: technologies.map(id => ({ id, pivot: { status: "online" } })), ...more
  }
}
const double = { groups: [1], technologies: NO_WHISPER }
const answer = [
  raw("pl318", "PL", "Warsaw"), raw("pl31", "PL", "Warsaw"), raw("pl3180", "PL", "Warsaw"),
  raw("uk318", "GB", "London"), raw("se18", "SE", "Stockholm"),
  raw("nl900", "NL", "Amsterdam"), raw("nl901", "NL", "Amsterdam", { technologies: NO_WHISPER }),
  raw("us5000", "US", "New York"), raw("us6000", "US", "Ashburn"),
  raw("se-nl18", "NL", "Amsterdam", { ...double, entry: "SE" }), raw("se-nl19", "NL", "Amsterdam", { ...double, entry: "SE" }),
  raw("uk-nl10", "NL", "Amsterdam", { ...double, entry: "GB" }),
  raw("ca-us70", "US", "New York", { ...double, entry: "CA" }), raw("ca-us64", "US", "Ashburn", { ...double, entry: "CA" }),
  raw("ch-onion2", "CH", "Zurich", { groups: [3], technologies: NO_WHISPER }),
  raw("de678", "DE", "Frankfurt", { groups: [9], technologies: NO_WHISPER }),
  raw("socks-nl1", "NL", "Amsterdam", { groups: [], technologies: [7] })
]

const catalog = Catalog.localize(Catalog.parseCatalog(JSON.stringify([
  ["Canada", "CA", ["Toronto"]], ["Germany", "DE", ["Berlin", "Frankfurt"]], ["Netherlands", "NL", ["Amsterdam"]], ["Poland", "PL", ["Warsaw"]],
  ["Sweden", "SE", ["Stockholm"]], ["Switzerland", "CH", ["Zurich"]], ["United Kingdom", "GB", ["London"]], ["United States", "US", ["Ashburn", "New York", "Seattle"]]
].map(([name, code, cities]) => ({ name, code, serverCount: 999, cities: cities.map(city => ({ name: city, serverCount: 99, latitude: 1, longitude: 2 })) })))),
c => ({ PL: "Польша", NL: "Нидерланды", SE: "Швеция" })[c.code] || c.name)

const filter = fileURLToPath(new URL("../../app/logic/servers.jq", import.meta.url))
function small(input) {
  return spawnSync("jq", ["-ce", "-f", filter], { input: typeof input === "string" ? input : JSON.stringify(input), encoding: "utf8" })
}

const servers = Servers.parse(small(answer).stdout)
const shape = list => list.map(c => `${c.code} ${c.servers}: ${c.cities.map(city => `${city.name} ${city.servers}`).join(", ")}`)
const found = (query, protocol = "nordlynx") => Servers.find(servers, catalog, query, protocol).map(s => s.name + (s.meant ? "!" : ""))

// --- the list ----------------------------------------------------------------

test("servers.jq: servers that differ only in their number are one entry", () => {
  assert.deepEqual(JSON.parse(small([answer[0], answer[1], answer[9], answer[0]]).stdout), [
    { tag: "se-nl", code: "NL", city: "Amsterdam", entry: "SE", groups: [1, 19], technologies: NO_WHISPER, numbers: [18] },
    { tag: "pl", code: "PL", city: "Warsaw", entry: "", groups: [11, 19], technologies: ALL, numbers: [31, 318] }
  ])
})

test("servers.jq: a server that is off or not as expected is left out, and so is what it cannot do now", () => {
  const off = raw("pl7", "PL", "Warsaw")
  off.technologies[2].pivot.status = "offline"
  const list = JSON.parse(small([
    raw("pl1", "PL", "Warsaw", { status: "maintenance" }), raw("pl2", "PL", "Warsaw", { hostname: "pl2.example.com" }), raw("pl3", "PL", "Warsaw", { hostname: null }),
    raw("pl3;id", "PL", "Warsaw"), raw("--help4", "PL", "Warsaw"), raw("pl05", "PL", "Warsaw"), raw("pl1234567", "PL", "Warsaw"), raw("pl6\n", "PL", "Warsaw"),
    { ...raw("pl8", "PL", "Warsaw"), groups: null }, { ...raw("pl9", "PL", "Warsaw"), locations: "x" }, { ...raw("pl10", "PL", "Warsaw"), technologies: undefined },
    null, 5, "pl11", [], {}, off
  ]).stdout)
  assert.deepEqual(list.map(e => [e.tag, e.numbers, e.technologies]), [["pl", [7], [3, 5, 51]]])
})

test("servers.jq: no list, a part of one or one with no server is an error, so the cache stays", () => {
  const placeless = ["code", "city"].map(field => JSON.stringify(answer.map(s => ({ ...s, locations: [{ country: { ...s.locations[0].country, [field]: null } }] }))))
  for (const input of ["", "[]", "{}", "null", "<html>Moved</html>", '{"errors":{"code":1}}', JSON.stringify(answer).slice(0, 900), "[null,1]", ...placeless]) {
    const r = small(input)
    assert.notEqual(r.status, 0, input.slice(0, 40))
    assert.equal(r.stdout, "", input.slice(0, 40))
  }
})

test("a list in the cache is checked field by field", () => {
  const good = { tag: "pl", code: "PL", city: "Warsaw", entry: "", groups: [11], technologies: [35], numbers: [318] }
  const numbers = list => Servers.parse(JSON.stringify(list)).map(e => e.numbers)
  assert.deepEqual(Servers.parse(JSON.stringify([good])), [good])
  for (const bad of [
    { tag: "PL" }, { tag: "--group" }, { tag: "pl;id" }, { tag: ["pl"] }, { tag: null }, { tag: "pl-" }, { code: "pl" }, { code: "XXX" }, { code: ["PL"] }, { code: 1 },
    { city: "<b>x</b>" }, { city: "" }, { city: "-x" }, { city: "a\u0000b" }, { city: "x".repeat(81) }, { city: null }, { numbers: [] }, { numbers: "318" }, { numbers: null }
  ]) assert.deepEqual(numbers([{ ...good, ...bad }]), [], JSON.stringify(bad))
  assert.deepEqual(numbers([{ ...good, numbers: [318, "319", 0, -1, 1.5, 1000000, null, [320]] }, null, 5, "x", []]), [[318]])
  assert.deepEqual(Servers.parse(JSON.stringify([{ ...good, entry: "<b>", groups: ["11", 11, null], technologies: { 0: 35 } }])), [{ ...good, technologies: [] }])
  for (const text of ["", null, undefined, "{}", "null", "5", "[", '[{"tag":"pl"']) assert.deepEqual(Servers.parse(text), [], String(text))
})

test("a city with a name of Object's own counts as any other", () => {
  const list = Servers.parse('[{"tag":"pl","code":"PL","city":"__proto__","groups":[11],"technologies":[35],"numbers":[1]},{"tag":"pl","code":"PL","city":"constructor","groups":[11],"technologies":[35],"numbers":[2]}]')
  assert.deepEqual(shape(Servers.places(list, catalog, "Standard_VPN_Servers", "nordlynx")), ["PL 2: "])
})

// --- the places of a group -----------------------------------------------------

test("a group has the countries and the cities with servers in it, with their number", () => {
  assert.deepEqual(shape(Servers.places(servers, catalog, "Double_VPN", "nordlynx")), ["US 2: Ashburn 1, New York 1", "NL 3: Amsterdam 3"])
  assert.deepEqual(shape(Servers.places(servers, catalog, "Onion_Over_VPN", "openvpn_tcp")), ["CH 1: Zurich 1"])
  assert.deepEqual(shape(Servers.places(servers, catalog, "Standard_VPN_Servers", "openvpn_udp")), ["GB 1: London 1", "US 2: Ashburn 1, New York 1", "NL 2: Amsterdam 2", "PL 3: Warsaw 3", "SE 1: Stockholm 1"])
})

test("the groups follow the protocol: Obfuscated is the ordinary servers with NordWhisper, and only with it", () => {
  assert.deepEqual(shape(Servers.places(servers, catalog, "Obfuscated", "nordwhisper")), ["GB 1: London 1", "US 2: Ashburn 1, New York 1", "NL 1: Amsterdam 1", "PL 3: Warsaw 3", "SE 1: Stockholm 1"])
  for (const [group, protocol] of [["Obfuscated", "nordlynx"], ["Double_VPN", "nordwhisper"], ["Onion_Over_VPN", "nordwhisper"], ["Double_VPN", ""], ["Double_VPN", "toString"]])
    assert.deepEqual(Servers.places(servers, catalog, group, protocol), [], group + " " + protocol)
})

test("no places for a group of the account, an unknown group, or without the list or the catalog", () => {
  for (const group of ["Dedicated_IP", "Dedicated_Server", "P2P", "toString", ""]) assert.deepEqual(Servers.places(servers, catalog, group, "nordlynx"), [], group)
  assert.deepEqual(Servers.places([], catalog, "Double_VPN", "nordlynx"), [])
  // `nordvpn countries` gives names only.
  assert.deepEqual(Servers.places(servers, Catalog.catalogFromNames(["Netherlands"]), "Double_VPN", "nordlynx"), [])
})

test("the places have the shape of the catalog, which stays as it was", () => {
  const before = JSON.stringify(catalog)
  const places = Servers.places(servers, catalog, "Double_VPN", "nordlynx")
  const us = places.find(c => c.code === "US")
  const [row, , newYork] = Rows.countryRows(us, "Double_VPN", null, [], "g:Double_VPN:US")
  assert.deepEqual([row.title, row.servers, row.cities, row.expandable, row.expanded], ["United States", 2, 2, true, true])
  assert.deepEqual([newYork.title, newYork.servers, us.cities[1].lat], ["New York", 1, 1])
  assert.deepEqual(Catalog.search(places, "нидер").map(h => h.target.code), ["NL"])
  assert.equal(JSON.stringify(catalog), before)
})

test("the groups of a protocol, each with its places: none for Standard VPN Servers, which Locations lists, and none without the list", () => {
  const names = ["Dedicated_IP", "Double_VPN", "Onion_Over_VPN", "Standard_VPN_Servers", "Dedicated_Server", "P2P"]
  const counts = (list, protocol) => Servers.withPlaces(names, list, catalog, protocol).map(g => g.group + " " + g.places.length)
  assert.deepEqual(counts(servers, "nordlynx"), ["Dedicated_IP 0", "Double_VPN 2", "Onion_Over_VPN 1", "Standard_VPN_Servers 0", "Dedicated_Server 0", "P2P 0"])
  for (const [list, protocol] of [[[], "nordlynx"], [servers, "nordwhisper"]]) assert.deepEqual(counts(list, protocol), names.map(name => name + " 0"))
})

// --- Double VPN ------------------------------------------------------------------

test("the entries of an exit country, and the servers of a pair", () => {
  assert.deepEqual(shape(Servers.entries(servers, catalog, "NL", "nordlynx")), ["GB 1: ", "SE 2: "])
  assert.deepEqual(shape(Servers.entries(servers, catalog, "US", "nordlynx")), ["CA 2: "])
  for (const [exit, protocol] of [["PL", "nordlynx"], ["CH", "nordlynx"], ["NL", "nordwhisper"], ["", "nordlynx"]]) assert.deepEqual(Servers.entries(servers, catalog, exit, protocol), [], exit)
  assert.deepEqual(Servers.pairServers(servers, "SE", "NL", "nordlynx"), ["se-nl18", "se-nl19"])
  assert.deepEqual(Servers.pairServers(servers, "GB", "NL", "openvpn_udp"), ["uk-nl10"])
  // Never another pair, nor the same one the other way round.
  for (const [entry, exit, protocol] of [["NL", "SE", "nordlynx"], ["CH", "NL", "nordlynx"], ["SE", "NL", "nordwhisper"], ["", "PL", "nordlynx"]])
    assert.deepEqual(Servers.pairServers(servers, entry, exit, protocol), [], entry + " " + exit)
})

// --- one server --------------------------------------------------------------------

test("every country of Double VPN has its entries, and no other group has any", () => {
  const entries = group => Servers.places(servers, catalog, group, "nordlynx").map(c => c.code + " " + (c.entries || []).map(e => e.code + e.servers).join(" "))
  assert.deepEqual(entries("Double_VPN"), ["US CA2", "NL GB1 SE2"])
  assert.deepEqual(entries("Onion_Over_VPN"), ["CH "])
})

// --- the server of a pair -----------------------------------------------------

const SE_NL = { entry: "SE", exit: "NL", protocol: "nordlynx" }
const loaded = (host, load, more = {}) => raw(host, "NL", "Amsterdam", { ...double, entry: { se: "SE", uk: "GB", ch: "CH" }[host.slice(0, 2)], load, ...more })
const choose = (list, pair = SE_NL, random = () => 0) => Servers.chooseServer(typeof list === "string" ? list : JSON.stringify(list), servers, catalog, pair, random)

test("the API is asked for the servers of the exit that can do the protocol; never with an empty filter", () => {
  const url = pair => Servers.recommendationsUrl(Catalog.parseCatalog('[{"id":153,"name":"Netherlands","code":"NL","cities":[]},{"name":"Poland","code":"PL","cities":[]}]'), pair)
  assert.match(url(SE_NL), /^https:\/\/api\.nordvpn\.com\/v1\/servers\/recommendations\?limit=0&filters\[servers_groups\]=1&filters\[country_id\]=153&filters\[servers_technologies\]=35&fields\[servers\.hostname\]&fields\[servers\.load\]&/)
  assert.match(url({ ...SE_NL, protocol: "openvpn_tcp" }), /filters\[servers_technologies\]=5&/)
  for (const pair of [{ ...SE_NL, exit: "PL" }, { ...SE_NL, exit: "DE" }, { ...SE_NL, protocol: "" }, { ...SE_NL, protocol: "toString" }]) assert.equal(url(pair), "", JSON.stringify(pair))
})

test("the server of a pair: the first of the ten best of the exit that comes in there, else the one with the lowest load", () => {
  // The order of the answer is random, and all of the ten best are as good.
  assert.equal(choose([loaded("uk-nl10", 1), loaded("se-nl19", 9), loaded("se-nl18", 5)]), "se-nl19")
  const best = Array.from({ length: 10 }, (_, i) => loaded("uk-nl" + (20 + i), 5 + i))
  assert.equal(choose([loaded("se-nl18", 90), ...best, loaded("se-nl19", 14)]), "se-nl19", "as good as the tenth")
  assert.equal(choose([loaded("se-nl18", 90), loaded("se-nl21", 30), ...best, loaded("se-nl19", 40)]), "se-nl21", "none among the ten")
})

test("an answer without the pair is none: another pair is never taken", () => {
  assert.equal(choose([loaded("uk-nl10", 1), loaded("ch-nl17", 2)]), "")
})

test("what is no answer about the exit leaves it to the panel's own list, any server of the pair", () => {
  const odd = [
    raw("se-nl18", "NL", "Amsterdam", { technologies: NO_WHISPER, entry: "SE", load: 1 }),            // not Double VPN
    loaded("se-nl18", 1, { status: "offline" }), loaded("se-nl18", 1, { technologies: [3, 5] }),
    raw("se-nl18", "PL", "Warsaw", { ...double, entry: "SE", load: 1 }), raw("se-nl18", "NL", "Amsterdam", { ...double, load: 1 }),
    loaded("se-nl18", 1, { specifications: loaded("uk-nl10", 1).specifications }),                      // the name says another entry
    { ...loaded("se-nl18", 1), hostname: "--help.nordvpn.com" }, { ...loaded("se-nl18", 1), hostname: "se-nl18.nordvpn.com.example.org" }, null, 7, {}
  ]
  for (const answer of ["", "<html>", "{}", "[]", JSON.stringify(odd), ...odd.map(s => JSON.stringify([s]))]) {
    assert.equal(choose(answer), "se-nl18", answer.slice(0, 80))
    assert.equal(choose(answer, SE_NL, () => 0.99), "se-nl19", answer.slice(0, 80))
  }
  for (const pair of [{ ...SE_NL, protocol: "nordwhisper" }, { ...SE_NL, entry: "PL" }]) assert.equal(choose("", pair), "", JSON.stringify(pair))
})

test("a server by its name: where it is, its group, and whether the protocol can use it", () => {
  assert.deepEqual(Servers.server(servers, "PL318", "nordwhisper"), { name: "pl318", number: 318, code: "PL", city: "Warsaw", entry: "", group: "", works: true })
  assert.deepEqual(Servers.server(servers, "se-nl18", "nordlynx"), { name: "se-nl18", number: 18, code: "NL", city: "Amsterdam", entry: "SE", group: "Double_VPN", works: true })
  assert.equal(Servers.server(servers, "se-nl18", "nordwhisper").works, false)
  assert.equal(Servers.server(servers, "ch-onion2", "nordlynx").group, "Onion_Over_VPN")
  assert.equal(Servers.server(servers, "de678", "nordlynx").group, "Dedicated_IP")
  for (const name of ["pl319", "de318", "socks-nl1", "pl", "318", "", null, "pl318.nordvpn.com", "pl318 --group", "pl0318"]) assert.equal(Servers.server(servers, name, "nordlynx"), null, String(name))
})

test("the search finds a server by its number: the exact one first, then those that start with it; it is meant (!) when no other has it", () => {
  assert.deepEqual(found("#318"), ["uk318", "pl318", "pl3180"])
  assert.deepEqual(found("#31"), ["pl31!", "uk318", "pl318", "pl3180"])
  assert.deepEqual(found("#18"), ["se18", "se-nl18"])
  assert.deepEqual(found("#0"), [])
  assert.deepEqual(found("#77"), [])
})

test("the search finds a server by what people see: its name, its country in both languages, its city", () => {
  for (const query of ["pl318", "PL318", "pl #318", "Poland #318", "poland 318", "Польша 318", "польша #318", "Warsaw · #318", "pol 318"]) assert.deepEqual(found(query), ["pl318!", "pl3180"], query)
  for (const query of ["uk318", "gb318", "United Kingdom #318", "kingdom 318"]) assert.deepEqual(found(query), ["uk318!"], query)
  for (const query of ["us5000", "usa 5000", "USA5000", "double vpn usa 70"]) assert.deepEqual(found(query), [query.includes("70") ? "ca-us70!" : "us5000!"], query)
  for (const query of ["se-nl18", "Sweden - Netherlands #18", "Швеция - Нидерланды 18"]) assert.deepEqual(found(query), ["se-nl18!"], query)
  for (const query of ["ch-onion2", "Switzerland Onion #2"]) assert.deepEqual(found(query), ["ch-onion2!"], query)
})

test("a server of Double VPN is found by the words that find its pair, and beside the name of a group by where it comes out", () => {
  for (const query of ["sweden netherlands 18", "sweden > netherlands #18", "Sweden-Netherlands 18", "se nl 18", "sweden nl 18", "swe neth 18", "Швеция Нидерланды 18", "Sweden › 18"]) assert.deepEqual(found(query), ["se-nl18!"], query)
  for (const query of ["double vpn netherlands 18", "double netherlands 18", "netherlands double vpn 18", "double nl 18", "double vpn sweden netherlands 18"]) assert.deepEqual(found(query), ["se-nl18!"], query)
  assert.deepEqual([found("onion switzerland 2"), found("double vpn uk nl 10")], [["ch-onion2!"], ["uk-nl10!"]])
  // Out in the Netherlands comes before in through them.
  const both = Servers.parse(JSON.stringify([
    { tag: "nl-se", code: "SE", city: "Stockholm", entry: "NL", groups: [1], technologies: [35], numbers: [18] },
    { tag: "se-nl", code: "NL", city: "Amsterdam", entry: "SE", groups: [1], technologies: [35], numbers: [18] }]))
  assert.deepEqual(Servers.find(both, catalog, "double netherlands 18", "nordlynx").map(s => [s.name, s.meant]), [["se-nl18", true], ["nl-se18", false]])
  for (const query of ["netherlands sweden 18", "sweden poland 18", "double poland 18", "sweden double 318"]) assert.deepEqual(found(query), [], query)
})

test("the server that is meant: not after a half-typed number, nor when the words fit two countries as well", () => {
  assert.deepEqual([found("pl3"), found("poland 3180"), found("nl90")], [["pl31", "pl318", "pl3180"], ["pl3180!"], ["nl900", "nl901"]])
  // "Sweden #18" itself, before the pair whose name starts with it.
  assert.deepEqual([found("sweden 18"), found("sw 18"), found("united 318")], [["se18!", "se-nl18"], ["se18!", "se-nl18"], ["uk318!"]])
})

test("a pair whose entry alone is named comes after all others, and is never meant: it would come out in another country", () => {
  for (const query of ["canada 64", "Canada #64", "double vpn canada 64", "canada double 64"]) assert.deepEqual(found(query), ["ca-us64"], query)
  for (const query of ["canada › 64", "canada us 64", "double vpn us 64"]) assert.deepEqual(found(query), ["ca-us64!"], query)
  // Out in Sweden comes before in through it, whatever the names of the others.
  const list = Servers.parse(JSON.stringify([["se-ca", "CA", "Toronto", "SE"], ["uk-se", "SE", "Stockholm", "GB"]]
    .map(([tag, code, city, entry]) => ({ tag, code, city, entry, groups: [1], technologies: [35], numbers: [1] }))))
  assert.deepEqual(Servers.find(list, catalog, "double vpn sweden 1", "nordlynx").map(s => s.name), ["uk-se1", "se-ca1"])
})

test("the name of a country means that country: a server in a city with this word in its name comes last, and is never meant", () => {
  const places = Catalog.localize(Catalog.parseCatalog(JSON.stringify([
    ["India", "IN", "Mumbai"], ["Indonesia", "ID", "Jakarta"], ["Mexico", "MX", "Mexico"], ["Spain", "ES", "Madrid"], ["Trinidad and Tobago", "TT", "Port of Spain"], ["United States", "US", "Indianapolis"]
  ].map(([name, code, city]) => ({ name, code, cities: [{ name: city }] })))), c => ({ IN: "インド", ID: "インドネシア" })[c.code] || c.name)
  const list = Servers.parse(JSON.stringify([["es", "ES", "Madrid", 30], ["id", "ID", "Jakarta", 5], ["mx", "MX", "Mexico", 3], ["tt", "TT", "Port of Spain", 3], ["us", "US", "Indianapolis", 5]]
    .map(([tag, code, city, number]) => ({ tag, code, city, groups: [11], technologies: [35], numbers: [number] }))))
  const names = query => Servers.find(list, places, query, "nordlynx").map(s => s.name + (s.meant ? "!" : ""))
  assert.deepEqual(["Spain 3", "spai 3", "India 5", "インド 5"].map(names), [["es30", "tt3"], ["es30", "tt3"], ["us5"], ["id5"]])
  assert.deepEqual(["Port of Spain 3", "Trinidad 3", "Mexico 3", "Indianapolis 5", "インドネシア 5"].map(names), [["tt3!"], ["tt3!"], ["mx3!"], ["us5!"], ["id5!"]])
})

test("a country whose name is written as its code is that country, with the pairs that come out there", () => {
  const german = Catalog.localize(catalog, c => c.code === "US" ? "USA" : c.name)
  const names = query => Servers.find(servers, german, query, "nordlynx").map(s => s.name + (s.meant ? "!" : ""))
  assert.deepEqual(["USA 64", "USA 5000", "us 64"].map(names), [["ca-us64!"], ["us5000!"], []])
})

test("the search takes a number and a name as a keyboard, NordVPN and the panel write them", () => {
  for (const query of ["№318", "＃３１８", "٣١٨", "۳۱۸", "३१८", "৩১৮", "௩௧௮"]) assert.deepEqual(found(query), found("#318"), query)
  assert.deepEqual(found("польша №318"), ["pl318!", "pl3180"])
  assert.deepEqual(found("pl318.nordvpn.com"), ["pl318!", "pl3180"])
  assert.deepEqual(found("Sweden › Netherlands #18"), ["se-nl18!"])
  assert.deepEqual([found("double vpn 18"), found("onion over vpn #2")], [["se-nl18!"], ["ch-onion2!"]])
})

test("the search never offers another server than the one that was typed, nor one that does not work", () => {
  // de678 is a dedicated IP; "de" is also inside "Sweden".
  for (const query of ["de678", "de 678", "de18", "land 318", "#678", "socks-nl1", "xx318"]) assert.deepEqual(found(query), [], query)
  assert.deepEqual(found("se-nl18", "nordwhisper"), [])
  assert.deepEqual(found("nl90", "nordwhisper"), ["nl900"])
})

test("with a protocol that nobody knows NordVPN says whether it can use a server: none is denied", () => {
  for (const protocol of ["", "nordquic", "toString"]) {
    assert.deepEqual(found("se-nl18", protocol), ["se-nl18!"], protocol)
    assert.equal(Servers.server(servers, "se-nl18", protocol).works, true, protocol)
    assert.deepEqual(Servers.pairServers(servers, "SE", "NL", protocol), ["se-nl18", "se-nl19"], protocol)
    assert.equal(Servers.chooseServer("", servers, catalog, { entry: "SE", exit: "NL", protocol }, () => 0), "se-nl18", protocol)
  }
})

test("a server with a name of a new kind is not offered: the panel could not say where it is", () => {
  const list = Servers.parse(JSON.stringify([
    { tag: "nl-tor", code: "NL", city: "Amsterdam", groups: [11], technologies: [35], numbers: [1] },
    { tag: "zz-nl", code: "NL", city: "Amsterdam", entry: "ZZ", groups: [1], technologies: [35], numbers: [1] },
    { tag: "nl", code: "NL", city: "Amsterdam", groups: [11], technologies: [35], numbers: [1] }]))
  assert.equal(list.length, 3)
  for (const query of ["1", "nl1", "netherlands 1"]) assert.deepEqual(Servers.find(list, catalog, query, "nordlynx").map(s => [s.name, s.meant]), [["nl1", true]], query)
  assert.deepEqual(Servers.find(list, catalog, "nl-tor1", "nordlynx"), [])
})

test("the servers of the group that is open come first, before the 50 are cut off, and Enter takes none that another one fits as well", () => {
  const names = (query, group, protocol = "nordlynx", list = servers) => Servers.find(list, catalog, query, protocol, group).map(s => s.name + (s.meant ? "!" : ""))
  assert.deepEqual(names("#18", ""), ["se18", "se-nl18"])
  assert.deepEqual(names("#18", "Double_VPN"), ["se-nl18", "se18"])
  assert.deepEqual(names("sweden 18", "Double_VPN"), ["se-nl18", "se18"])
  assert.deepEqual(names("se-nl18", "Double_VPN"), ["se-nl18!"])
  assert.deepEqual(names("#318", "Obfuscated", "nordwhisper"), names("#318", "", "nordwhisper"))
  const many = Servers.parse(JSON.stringify([
    { tag: "pl", code: "PL", city: "Warsaw", groups: [11], technologies: [35], numbers: Array.from({ length: 100 }, (_, i) => 1800 + i) },
    { tag: "se-nl", code: "NL", city: "Amsterdam", entry: "SE", groups: [1], technologies: [35], numbers: [18, 180] }]))
  assert.deepEqual(names("#1", "", "nordlynx", many).filter(name => name.startsWith("se-nl")), [])
  assert.deepEqual(names("#1", "Double_VPN", "nordlynx", many).slice(0, 3), ["se-nl18", "se-nl180", "pl1800"])
})

test("a search for a place finds no server, and without the list or the catalog there is none", () => {
  for (const query of ["poland", "pl", "#", "", "   ", null, "318 poland"]) assert.deepEqual(found(query), [], String(query))
  assert.deepEqual(Servers.find([], catalog, "#318", "nordlynx"), [])
  assert.deepEqual(Servers.find(servers, [], "#318", "nordlynx"), [])
})

test("the search gives 50 servers at most, the exact ones among them", () => {
  const many = Servers.parse(JSON.stringify([
    { tag: "pl", code: "PL", city: "Warsaw", groups: [11], technologies: [35], numbers: Array.from({ length: 100 }, (_, i) => 100 + i) },
    { tag: "uk", code: "GB", city: "London", groups: [11], technologies: [35], numbers: [1] }]))
  const list = Servers.find(many, catalog, "#1", "nordlynx")
  assert.deepEqual([list.length, list[0].name, list[0].meant, list[1].meant], [50, "uk1", true, false])
})

// --- the sandbox ---------------------------------------------------------------------

test("what fits the query better comes first: a country's code or the start of its name never goes to another country in a group, nor to a group", () => {
  const all = Catalog.localize(Catalog.parseCatalog(readFileSync(new URL("../../tools/sandbox/countries.json", import.meta.url), "utf8")), c => c.name)
  const servers = Servers.parse(small(readFileSync(new URL("../../tools/sandbox/servers.json", import.meta.url), "utf8")).stdout)
  const own = Servers.withPlaces(["Dedicated_IP", "Double_VPN", "Onion_Over_VPN", "Standard_VPN_Servers"], servers, all, "nordlynx")
  assert.ok(all.length > 100 && own[1].places.length === 10)
  const first = (query, specialty) => Rows.searchRows(all, own, () => [], query, [], "", null, specialty).find(Rows.isSelectable)
  for (const specialty of [false, true]) {
    for (const c of all) assert.equal(first(c.code.toLowerCase(), specialty).target.code, c.code, `${c.code}, Specialty ${specialty}`)
    for (const c of all) assert.equal(first(c.name.toLowerCase(), specialty).target.code, c.code, `${c.name}, Specialty ${specialty}`)
    // The first letters: what comes first starts with them too.
    for (const c of all) for (const start of [c.name.slice(0, 3), c.name.slice(0, 4)]) {
      const hit = first(start, specialty), name = hit.type === "group" ? hit.title : hit.target.city || hit.target.name
      assert.ok(Catalog.matchScore(name, start.toLowerCase().trim()) <= 1 || hit.target.code === start.toUpperCase(), `${start}, Specialty ${specialty}: ${hit.key}`)
    }
  }
  assert.deepEqual(["on", "vpn", "double", "ip", "ser"].map(q => first(q, false).key), ["g:Onion_Over_VPN", "g:Double_VPN", "g:Double_VPN", "g:Dedicated_IP", "c:RS"])
  assert.deepEqual(["sweden", "it"].map(q => first(q, true).key), ["g:Double_VPN:SE", "c:IT"])
})

test("the sandbox's small list has every kind of server that the cases need", () => {
  const list = Servers.parse(small(readFileSync(new URL("../../tools/sandbox/servers.json", import.meta.url), "utf8")).stdout)
  const places = Catalog.parseCatalog(readFileSync(new URL("../../tools/sandbox/countries.json", import.meta.url), "utf8"))
  const codes = (group, protocol) => Servers.places(list, places, group, protocol).map(c => c.code)
  assert.equal(codes("Double_VPN", "nordlynx").length, 10)
  assert.equal(codes("Onion_Over_VPN", "nordlynx").length, 3)
  assert.equal(codes("Obfuscated", "nordwhisper").length, 150)
  assert.deepEqual(Servers.entries(list, places, "NL", "nordlynx").map(c => c.code), ["SE", "CH", "GB"])
  assert.equal(Servers.server(list, "de678", "nordlynx").group, "Dedicated_IP")
  // Where tools/fake-nordvpn.sh lands.
  for (const name of ["pl282", "pl318", "de1100", "de1234", "nl900", "se400", "uk2000", "fr700", "us5000", "us6000", "jp600", "uk-nl10", "ca-us70", "ch-onion2"])
    assert.ok(Servers.server(list, name, "nordlynx")?.works, name)
})
