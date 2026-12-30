// The fake `nordvpn` (fake.mjs): every row of the tables of docs/nordvpn-cli.md. A new
// row fails until it has a line below, or in signedOutCalls of page.mjs.
// Run: node --test tests/
import { test } from "node:test"
import assert from "node:assert/strict"
import { words, TOKEN, prints, fresh } from "./fake.mjs"
import { rows as pageRows, signedOutCalls, table } from "./page.mjs"

const LINK = "nordvpn://login?action=login&exchange_token=abc&status=done"

const MARK_ADVICE = / For example, use the command `[^`]+` on systemd distributions\./

// The lines for the rows a table shares with client-check.mjs, and those of its own.
const shared = (title, own = {}) => [title, {
  ...Object.fromEntries(Object.entries(signedOutCalls[title]).map(([key, calls]) => [key, ["signed-out", [], ["set defaults", ...calls.slice(0, -1)], calls.at(-1)]])),
  ...own
}]

// [section, { the key of the row: how the fake gets there }]. A line is
// [preset, [vars], [calls before], the call]; a text is why the fake does not
// do it, or which test below does.
const tables = [
  shared("`connect`", {
    "the servers do not answer, or the network drops the protocol": ["off", ["CONNECT_SECONDS=9", "CONNECT_TIMEOUT=0.1"], [], "connect de"],
    "a second one while a connect runs": ["connecting", [], [], "connect de"],
    "an unknown place": ["off", [], [], "connect Nowhere"],
    "an unknown server, or a group the protocol does not have (Double VPN with NordWhisper)": ["off", ["PROTOCOL=nordwhisper"], [], "connect Double_VPN"],
    "`--group` with an unknown group": ["off", [], [], "connect --group Nope nl"],
    "`P2P`": ["off", [], [], "connect P2P"],
    "`Dedicated_IP`, no subscription": ["off", [], [], "connect Dedicated_IP"],
    "`Dedicated_Server`, no subscription, NordLynx, post-quantum off": ["off", ["PQ=disabled"], [], "connect Dedicated_Server"],
    "`Dedicated_Server`, post-quantum on": ["off", [], [], "connect Dedicated_Server"],
    "`Dedicated_Server`, another protocol": ["off", ["PROTOCOL=openvpn_tcp"], [], "connect Dedicated_Server"],
    "too many in a short time": "too many connects, below"
  }),
  shared("`disconnect`", {
    "connected": ["connected", [], [], "disconnect"],
    "connected, every fifth time since the daemon started": ["connected", ["DISCONNECTS=4"], [], "disconnect"],
    "paused": ["paused", [], [], "disconnect"],
    "a connect runs": "what waits for a connect, below"
  }),
  shared("`pause`", {
    "connected": ["connected", [], [], "pause 5m"],
    "disconnected, or paused already": ["paused", [], [], "pause 5m"]
  }),
  ["A server by its name", {
    "any: `connect pl277`, an ordinary server": ["off", [], [], "connect pl277"],
    "connected to `pl277`: `connect pl277`": ["off", [], ["connect pl277"], "connect pl277"],
    "any: `connect se-nl18`, a Double VPN server": ["connected", [], [], "connect se-nl18"],
    "any: `connect --group Double_VPN se-nl18`": ["off", [], [], "connect --group Double_VPN se-nl18"],
    "any: `connect pl99999`, no such server": ["connected", [], [], "connect pl99999"],
    "NordWhisper: `connect se-nl18` or `connect de678`, which do not have it": ["off", ["PROTOCOL=nordwhisper"], [], "connect de678"],
    "NordLynx, no subscription for a dedicated IP: `connect de678`, a dedicated IP server": ["off", [], [], "connect de678"],
    "any: `connect \"Poland #277\"`": ["off", [], [], ["connect", "Poland #277"]]
  }],
  ["The place of auto-connect", {
    "NordLynx: `set autoconnect on --group Double_VPN nl`": ["off", [], [], "set autoconnect on --group Double_VPN nl"],
    "NordLynx: `set autoconnect on --group Double_VPN nl amsterdam`": ["off", [], [], "set autoconnect on --group Double_VPN nl amsterdam"],
    "NordWhisper: `set autoconnect on --group Obfuscated nl`": ["off", ["PROTOCOL=nordwhisper"], [], "set autoconnect on --group Obfuscated nl"],
    "any: `set autoconnect on pl277`, any server's name": ["off", [], [], "set autoconnect on pl277"],
    "any: `set autoconnect on --group Double_VPN se-nl18`": ["signed-out", [], [], "set autoconnect on --group Double_VPN se-nl18"],
    "any: `set autoconnect on Nowhere`, an unknown place": ["off", [], [], "set autoconnect on Nowhere"],
    "any: `set autoconnect on --group Nope nl`": ["off", [], [], "set autoconnect on --group Nope nl"],
    "NordLynx: `set autoconnect on --group Double_VPN pl`, where the group has no server": ["off", [], [], "set autoconnect on --group Double_VPN pl"],
    "NordLynx: `set autoconnect on --group Obfuscated nl`": ["off", [], [], "set autoconnect on --group Obfuscated nl"],
    "NordWhisper: `set autoconnect on --group Double_VPN nl`": ["off", ["PROTOCOL=nordwhisper"], [], "set autoconnect on --group Double_VPN nl"],
    "no subscription for a dedicated IP: `set autoconnect on --group Dedicated_IP nl`": ["off", [], [], "set autoconnect on --group Dedicated_IP nl"],
    "auto-connect to Double VPN in the Netherlands, post-quantum off: `set protocol nordwhisper`": ["off", ["PQ=disabled"], ["set autoconnect on --group Double_VPN nl"], "set protocol nordwhisper"],
    "auto-connect to Obfuscated in the Netherlands, NordWhisper: `set protocol nordlynx`": ["off", ["PROTOCOL=nordwhisper"], ["set autoconnect on --group Obfuscated nl"], "set protocol nordlynx"]
  }],
  shared("The protocol and post-quantum encryption", {
    "post-quantum on: `set autoconnect on Dedicated_Server`": ["off", [], [], "set autoconnect on Dedicated_Server"],
    "auto-connect to a place the new protocol does not have (`Onion_Over_VPN`): `set protocol nordwhisper`": ["off", ["PQ=disabled"], ["set autoconnect on Onion_Over_VPN"], "set protocol nordwhisper"],
    "Meshnet on (source): `set post-quantum on`": "the fake has no Meshnet"
  }),
  ["What a switch deletes", {
    "DNS servers of the user's own: `set protection on`": ["off", ["DNS=1.1.1.1"], [], "set protection on"],
    "private subnets on the allowlist: `set lan-discovery on`": ["off", ["LAN=disabled", "SUBNETS=10.0.0.0/8"], [], "set lan-discovery on"]
  }],
  shared("`set dns`"),
  shared("`set fwmark`"),
  shared("`set routing`", { "Meshnet on (source): `set routing off`": "the fake has no Meshnet" }),
  shared("`set arp-ignore`"),
  shared("`set ech`", {
    "NordWhisper, connected: `set ech off`": ["connected", ["PROTOCOL=nordwhisper"], [], "set ech off"],
    "NordWhisper, turned off by NordVPN for everybody (source): `set ech on` or `off`": ["off", ["PROTOCOL=nordwhisper", "ECH_BLOCKED=1"], [], "set ech off"]
  }),
  shared("`allowlist`"),
  shared("`set analytics on|off`", {
    "undefined, either value": ["consent", [], [], "set analytics on"]
  }),
  ["`login` (browser) and `register`", {
    "signed out, Kill Switch on or off": ["signed-out", ["KILLSWITCH=enabled"], [], "login"],
    "signed in": ["off", [], [], "login"]
  }],
  shared("`login --callback <link>`", {
    "an unknown or used exchange token": ["signed-out", [], ["login"], `login --callback ${LINK}`],
    "a real Continue link (6.1.1)": "browser-continue, below",
    "signed in, any link": ["off", [], [], `login --callback ${LINK}`]
  }),
  shared("`login --token <token>`", {
    "wrong, revoked or too long": ["signed-out", [], [], "login --token abc"],
    "valid (64 hex characters); spaces around it are trimmed": "the Welcome text, below",
    "signed in": ["off", [], [], `login --token ${TOKEN}`]
  }),
  shared("`logout`", {
    "signed in through the browser (6.1.1)": ["connected", [], [], "logout"],
    "signed in with a token, Kill Switch on or off": "the three lines, below",
    "a token, `--revoke-token` (6.1.1)": "the panel never revokes a token",
    "a connect runs": "what waits for a connect, below"
  })
]

for (const [title, rows] of tables) {
  test(`fake: every row of the table ${title}`, t => {
    const found = pageRows(title)
    for (const { key, output, rc } of found) {
      assert.ok(key in rows, `the row "${key}" has no line here`)
      if (typeof rows[key] === "string") continue
      const [preset, vars, before, call] = rows[key]
      const f = fresh(t, preset, ...vars)
      for (const c of before) f.run(words(c))
      // The fake is in tools/, which must hold no command that asks for root.
      prints(f.run(words(call)), output.replace(MARK_ADVICE, ""), rc, key)
    }
    assert.deepEqual(Object.keys(rows).filter(k => !found.some(r => r.key === k)), [], "lines here with no row in the document")
  })
}

test("fake: every row of the table `set`, a new value and the one it has", t => {
  // name of the row: [vars, the set that gives its first text, the set after it that gives its second]
  const rows = {
    "`killswitch`": [[], "killswitch on", "killswitch on"],
    "`autoconnect on [<place>]`": [[], "autoconnect on de", ""],
    "`autoconnect off`": [["AUTOCONNECT=enabled"], "autoconnect off", "autoconnect off"],
    "`lan-discovery`": [[], "lan-discovery off", "lan-discovery off"],
    "`protection`": [["PROTECTION=enabled"], "protection off", "protection off"],
    "`post-quantum`": [["PQ=disabled"], "post-quantum on", "post-quantum on"],
    "`protocol`": [["PQ=disabled"], "protocol openvpn_udp", ""],
    "`notify`": [["NOTIFY=enabled"], "notify off", "notify off"],
    "`tray`": [[], "tray on", "tray on"],
    "`firewall`": [[], "firewall off", "firewall off"],
    "`analytics`": [[], "", ""]
  }
  for (const [name, fresh_, has] of table("`set`")) {
    assert.ok(name in rows, `the row ${name} has no line here`)
    const [vars, first, second] = rows[name]
    if (first === "") continue
    const f = fresh(t, "off", ...vars)
    prints(f.run(words("set " + first)), fresh_, 0, name)
    if (second !== "") prints(f.run(words("set " + second)), has, Number(/rc (\d)/.exec(has)[1]), name + " again")
  }
  const f = fresh(t, "off")
  prints(f.run(["set", "protocol", "nordlynx"]), table("`set`").find(r => r[0] === "`protocol`")[2], 0, "protocol again")
  assert.equal(f.run(["set", "autoconnect", "on"]).stdout, f.run(["set", "autoconnect", "on"]).stdout, "autoconnect on again")
})
