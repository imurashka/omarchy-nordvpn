// Reads docs/nordvpn-cli.md, the one list of what the real client prints: the
// fake is held to it by fake-*.test.mjs on every PR, and the client of the day by
// .github/ci/client-check.mjs every week.
import assert from "node:assert/strict"
import { readFileSync } from "node:fs"

export const doc = readFileSync(new URL("../../docs/nordvpn-cli.md", import.meta.url), "utf8")

// The text under a heading, up to the next heading.
export function section(title) {
  const lines = doc.split("\n")
  const start = lines.findIndex(l => /^#+ /.test(l) && l.replace(/^#+ /, "") === title)
  assert.notEqual(start, -1, `no section "${title}"`)
  const end = lines.findIndex((l, i) => i > start && /^#+ /.test(l))
  return lines.slice(start + 1, end === -1 ? undefined : end).join("\n")
}

// The n-th code block of a section, also one inside a list.
export function block(title, n = 0) {
  const found = [...section(title).matchAll(/^( *)```\n([\s\S]*?)^\1```$/gm)][n]
  assert.ok(found, `no code block ${n} in "${title}"`)
  return found[2].replaceAll("\n" + found[1], "\n").slice(found[1].length)
}

// A section's first table, the header first, each row a list of cells.
function cells(title) {
  const lines = (/^\|.*(?:\n\|.*)*/m.exec(section(title)) || [""])[0].split("\n")
  assert.ok(lines.length > 2, `no table in "${title}"`)
  return lines.map(l => l.slice(1, -1).split(" | ").map(c => c.trim()))
}

// The rows of a section's table.
export const table = title => cells(title).slice(2)

export const quoted = cell => [...cell.matchAll(/``(.+?)``|`([^`]+)`/g)].map(m => m[1] || m[2])
export const code = cell => Number(/^\**(\d)/.exec(cell)[1])
export const escaped = s => s.replace(/[.*+?^${}()|[\]\\/]/g, "\\$&")

// The rows of a table with the columns `Output` and `rc`: { key, output, rc },
// the key being the cells before `Output`. "the same with `X`" and "the same,
// and on the next line" are written out from the row above.
export function rows(title) {
  const [header, , ...body] = cells(title)
  const at = header.indexOf("Output")
  let above = ""
  return body.map(row => {
    const key = row.slice(0, at).join(": ")
    let output = row[at]
    if (/^the same with /.test(output)) output = above.replace(/OpenVPN \(UDP\)/, quoted(output)[0])
    else if (/^the same, and /.test(output)) output = above + output
    else above = output
    // Of two values in a cell (`'enabled'` or `'disabled'`) the first is the text.
    if (/^undefined/.test(key)) output = "`" + quoted(output)[0] + "`"
    return { key, output, rc: code(row[header.indexOf("rc")]) }
  })
}

// A text of the page as a pattern: `[...]` and a last `...` stand for what is
// left out, `<value>` and `<uuid v4>` for what changes.
export function pattern(text) {
  return escaped(text.trimEnd())
    .replace(/\\\[\\\.\\\.\\\.\\\]/g, ".*")
    .replace(/ \\\.\\\.\\\.$/, "")
    .replace("<value>", "(enabled|disabled)")
    .replace("<uuid v4>", "[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[0-9a-f]{4}-[0-9a-f]{12}$")
}

// Every quoted text of `cell`, in its order and each at the start of a line.
export function outputPattern(cell) {
  const texts = quoted(cell)
  assert.ok(texts.length > 0, "the cell quotes no text: " + cell)
  return new RegExp(texts.map(t => "^" + pattern(t)).join("[\\s\\S]*?"), "m")
}

// A sentence a test checks: it must stand on the page.
export function said(text) {
  assert.ok(doc.includes(text), `not in docs/nordvpn-cli.md: ${text}`)
  return text
}

// The rows that a client prints signed out: the calls that lead there from the
// default settings, the last one is compared. fake-tables.test.mjs and client-check.mjs
// both walk through them.
const port53 = "allowlist add port 53 protocol TCP"
const ports3000 = "allowlist add ports 3000 3010 protocol TCP"
const subnet192 = "allowlist add subnet 192.0.2.0/24"
const whisper = ["set post-quantum off", "set protocol nordwhisper"]
export const signedOutCalls = {
  "`connect`": { "signed out": ["connect de"] },
  "`disconnect`": { "disconnected, signed out too": ["disconnect"] },
  "`pause`": { "disconnected, or paused already": ["pause 5m"], "no duration or another one": ["pause 10m"] },
  "The protocol and post-quantum encryption": {
    "post-quantum on: `set protocol openvpn_udp`": ["set protocol openvpn_udp"],
    "post-quantum on: `set protocol openvpn_tcp`": ["set protocol openvpn_tcp"],
    "post-quantum on: `set protocol nordwhisper`": ["set protocol nordwhisper"],
    "OpenVPN or NordWhisper: `set post-quantum on`": ["set post-quantum off", "set protocol openvpn_udp", "set post-quantum on"],
    "OpenVPN or NordWhisper: `set post-quantum off`": [...whisper, "set post-quantum off"]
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
  "`set dns`": {
    "any: `set dns 1.1.1.1 1.0.0.1`": ["set dns 1.1.1.1 1.0.0.1"],
    "any: `set dns off`": ["set dns 1.1.1.1", "set dns off"],
    "Real-time protection on: `set dns 9.9.9.9`": ["set protection on", "set dns 9.9.9.9"],
    "the same servers, in any order: `set dns 1.0.0.1 1.1.1.1`": ["set dns 1.1.1.1 1.0.0.1", "set dns 1.0.0.1 1.1.1.1"],
    "no servers: `set dns off`": ["set dns off"],
    "any: `set dns 1.1.1.1 1.0.0.1 9.9.9.9 8.8.8.8`": ["set dns 1.1.1.1 1.0.0.1 9.9.9.9 8.8.8.8"],
    "any: `set dns 2606:4700:4700::1111`": ["set dns 2606:4700:4700::1111"]
  },
  "`set fwmark`": {
    "any: `set fwmark 0x1234`": ["set fwmark 0x1234"],
    "the same mark: `set fwmark 0x1234`": ["set fwmark 0x1234", "set fwmark 0x1234"],
    "any: `set fwmark 0xzz`": ["set fwmark 0xzz"],
    "any: `set fwmark 0`": ["set fwmark 0"],
    "any: `set fwmark 0x100000000`": ["set fwmark 0x100000000"]
  },
  "`set routing`": {
    "on: `set routing off`": ["set routing off"],
    "off: `set routing on`": ["set routing off", "set routing on"],
    "off: `set routing off`": ["set routing off", "set routing off"]
  },
  "`set arp-ignore`": {
    "on: `set arp-ignore off`": ["set arp-ignore off"],
    "off: `set arp-ignore on`": ["set arp-ignore off", "set arp-ignore on"],
    "on: `set arp-ignore on`": ["set arp-ignore on"]
  },
  "`set ech`": {
    "NordWhisper: `set ech off`": [...whisper, "set ech off"],
    "NordWhisper, the same value: `set ech on`": [...whisper, "set ech on"],
    "NordLynx or OpenVPN: `set ech on` or `off`": ["set ech on"]
  },
  "`allowlist`": {
    "any: `allowlist add port 53 protocol TCP`": [port53],
    "on the list: `allowlist add port 53 protocol TCP`": [port53, port53],
    "any: `allowlist add port 0`": ["allowlist add port 0"],
    "any: `allowlist add ports 3000 3010 protocol TCP`": [ports3000],
    "any: `allowlist add ports 5000 4000`": ["allowlist add ports 5000 4000"],
    "on the list: `allowlist remove port 53 protocol TCP`": [port53, "allowlist remove port 53 protocol TCP"],
    "not on the list: `allowlist remove port 53 protocol TCP`": ["allowlist remove port 53 protocol TCP"],
    "on the list: `allowlist remove ports 3000 3010 protocol TCP`": [ports3000, "allowlist remove ports 3000 3010 protocol TCP"],
    "one of them is not on the list: `allowlist remove ports 3000 3010 protocol TCP`": ["allowlist add ports 3000 3009 protocol TCP", "allowlist remove ports 3000 3010 protocol TCP"],
    "any: `allowlist add subnet 192.0.2.0/24`": [subnet192],
    "on the list, or inside a subnet of the list: `allowlist add subnet 192.0.2.0/24`": ["allowlist add subnet 192.0.0.0/16", subnet192],
    "any: `allowlist add subnet 11.0.0.0/8`": ["allowlist add subnet 11.0.0.0/8"],
    "LAN discovery on: `allowlist add subnet 192.168.55.0/24`": ["set lan-discovery on", "allowlist add subnet 192.168.55.0/24"],
    "any: `allowlist add subnet abc`": ["allowlist add subnet abc"],
    "on the list: `allowlist remove subnet 192.0.2.0/24`": [subnet192, "allowlist remove subnet 192.0.2.0/24"],
    "not on the list: `allowlist remove subnet 192.0.2.0/24`": ["allowlist remove subnet 192.0.2.0/24"],
    "any, an empty list too: `allowlist remove all`": [port53, subnet192, "allowlist remove all"]
  }
}

// What the tables do not say about them: the calls from the default settings, and
// the values `Cli.parseSettings` reads afterwards.
const TCP = ["TCP"], BOTH = ["UDP", "TCP"]
export const networkValues = [
  [["set fwmark 4660"], { firewallMark: "0x4660" }],
  [["set fwmark 0x00AB"], { firewallMark: "0xab" }],
  [["set fwmark 0xffffffff"], { firewallMark: "0xffffffff" }],
  [["set fwmark 0X1234"], { firewallMark: "0xe1f1" }],
  [["set dns 9.9.9.9 1.1.1.1", "set dns 1.1.1.1 9.9.9.9"], { dns: ["9.9.9.9", "1.1.1.1"] }],
  [["set dns 9.9.9.9", "set dns 1.1.1.1"], { dns: ["1.1.1.1"] }],
  [["set dns 1.1.1.1 1.1.1.1"], { dns: ["1.1.1.1", "1.1.1.1"] }],
  ...["abc", "1.1.1", "01.1.1.1", "1.1.1.1,8.8.8.8", "on"].map(wrong => [["set dns " + wrong], { dns: [] }]),
  [["set protection on", "set dns 9.9.9.9", "set dns off"], { dns: [], protection: false }],
  [["set routing off"], { routing: false }],
  [["set arp-ignore off"], { arpIgnore: false }],
  [["set ech off"], { ech: null }],
  [whisper, { ech: true }],
  [[...whisper, "set ech off", "set protocol nordlynx", "set protocol nordwhisper"], { ech: false }],
  // With no protocol a port is both: refused when one of them is there, or missing.
  [["allowlist add port 53 protocol TCP", "allowlist add port 53"], { allowedPorts: [{ from: 53, to: 53, protocols: TCP }] }],
  [["allowlist add port 53 protocol TCP", "allowlist remove port 53"], { allowedPorts: [{ from: 53, to: 53, protocols: TCP }] }],
  [["allowlist add port 53", "allowlist remove port 53 protocol UDP"], { allowedPorts: [{ from: 53, to: 53, protocols: TCP }] }],
  [["allowlist add port 53 protocol udp", "allowlist add port 53 protocol SCTP", "allowlist add port ssh"], { allowedPorts: [] }],
  [["allowlist add ports 4000 4000", "allowlist add port 4001"], { allowedPorts: [{ from: 4000, to: 4001, protocols: BOTH }] }],
  // A range is single ports: a part of it goes, or comes twice.
  [["allowlist add ports 3000 3010", "allowlist remove ports 3004 3006", "allowlist add ports 3009 3011 protocol TCP"],
    { allowedPorts: [{ from: 3000, to: 3003, protocols: BOTH }, { from: 3007, to: 3010, protocols: BOTH }, { from: 3011, to: 3011, protocols: TCP }] }],
  [["allowlist add subnet 192.0.2.77/24", "allowlist add subnet 192.0.2.0/24", "allowlist remove subnet 192.0.2.0/24", "allowlist add subnet 198.51.100.7"], { allowedSubnets: ["192.0.2.77/24"] }],
  [["allowlist add subnet 198.51.100.7/32", "allowlist add subnet 0.0.0.0/0"], { allowedSubnets: ["0.0.0.0/0"] }]
]
