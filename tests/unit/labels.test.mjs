// Tests for Labels.js. Run: node --test tests/
import { test } from "node:test"
import assert from "node:assert/strict"
import { load } from "./load.mjs"
import { catalog, connectedText, markup, tr, vpn } from "./fixtures.mjs"

const Labels = load("Labels.js")
// The whole form of the line over the buttons.
const mainCaption = (...args) => Labels.mainCaptions(...args).texts[0]
const Catalog = load("Catalog.js")
const Target = load("Target.js")

test("fill: one pass, so a value holding %2 is not filled again", () => {
  assert.equal(Labels.fill("%1 via %2", ["50%2 off", "Paris"]), "50%2 off via Paris")
  assert.equal(Labels.fill("%1%", [24]), "24%")
  assert.equal(Labels.fill("%1 and %3", ["a"]), "a and %3")
  assert.equal(Labels.fill(`<b>%1</b> · ${markup}`, [markup]), `<b>${markup}</b> · ${markup}`)
})

test("some: the first of a list, and how many there are when that is not all", () => {
  const list = ["a", "b", "c"]
  assert.deepEqual([0, 2, 3, 4].map(n => Labels.some(list.slice(0, n), 2)), ["", "a, b", "a, b …\u00a0(3)", "a, b …\u00a0(3)"])
  assert.equal(Labels.some(list, 3), "a, b, c")
})

test("key hints follow the cursor: another word for a key, or none, and the keys of the tabs", () => {
  const texts = { "keys.favorites": "↑↓ move · Enter connect", "keys.main": "↑↓ move · Enter press · %1 tabs", "keys.open": "%1 open", "keys.close": "%1 close" }
  const said = { t: (key, ...values) => Labels.fill(texts[key], values) }
  const line = (...args) => Labels.keyHints(args[0], said, ...args.slice(1)).replace(/[\u2068\u2069]/g, "")
  assert.equal(line("main"), "↑↓ move · Enter press · Alt+1–4 tabs")
  assert.equal(line("main", { Enter: "" }, "←→"), "↑↓ move · ←→ tabs")
  const country = { type: "country", expandable: true, expanded: false, depth: 0 }
  const hints = (row, rightToLeft = false) => line("favorites", Labels.rowHints(row, rightToLeft, said))
  assert.deepEqual([country, { ...country, depth: 1 }, { ...country, expanded: true }, { type: "city", depth: 1 }, { type: "city", depth: 0 }, { type: "header" }, undefined].map(row => hints(row)),
    ["→ open · Enter connect", "→ open · Enter connect", "← close · Enter connect", "← close · Enter connect", "↑↓ move · Enter connect", "↑↓ move · Enter connect", "↑↓ move · Enter connect"])
  assert.deepEqual([hints(country, true), hints({ ...country, expanded: true }, true)], ["← open · Enter connect", "→ close · Enter connect"], "from the right")
  // A key in the marks of a right-to-left language is the same key.
  assert.equal(Labels.keyHints("favorites", { t: () => "\u200F\u2066Enter\u2069 a · \u2066Esc\u2069 b" }, { Enter: "c" }), "\u200F\u2068c\u2069 · \u2068\u2066Esc\u2069 b\u2069")
})

test("key hints isolate each pair and keep the line's reading direction", () => {
  const english = { t: key => key === "keys.settings" ? "↑↓ move · Enter toggle · ←→ protocol" : "" }
  const arabic = { t: key => key === "keys.settings" ? "\u200F\u2066↑↓\u2069 تنقّل · \u2066Enter\u2069 تبديل · \u2066←→\u2069 البروتوكول" : "" }
  assert.equal(Labels.keyHints("settings", english), "\u2068↑↓ move\u2069 · \u2068Enter toggle\u2069 · \u2068←→ protocol\u2069")
  assert.equal(Labels.keyHints("settings", arabic), "\u200F\u2068\u2066↑↓\u2069 تنقّل\u2069 · \u2068\u2066Enter\u2069 تبديل\u2069 · \u2068\u2066←→\u2069 البروتوكول\u2069")
  assert.equal(Labels.keyHints("settings", { t: () => markup }), `\u2068${markup}\u2069`)
})

test("errorText: a key of the panel is translated, the client's words pass as they are", () => {
  // As Omarchy's Translations: what is no key comes back as it is.
  const german = { t: key => ({ "signin.timeout": "Keine Antwort", "pause.failed": "Keine Verbindung" })[key] ?? key }
  assert.equal(Labels.errorText("signin.timeout", german), "Keine Antwort")
  assert.equal(Labels.errorText("pause.failed", german), "Keine Verbindung")
  for (const client of ["Setting analytics failed. Please try again. If the problem persists, contact our customer support.", "signin.timeout is not a key here", "%1 of 2", markup, ""])
    assert.equal(Labels.errorText(client, german), client)
  assert.equal(Labels.errorText(undefined, german), "")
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
  assert.equal(Labels.stateText(vpn("", { problem: "starting" }), tr), "state.starting")
  assert.equal(Labels.stateText(vpn("", { problem: "silent", loggedIn: false }), tr), "state.noAnswer")
  assert.equal(Labels.stateText(vpn("", { loggedIn: false }), tr), "state.signedOut")
  assert.equal(Labels.stateText(vpn("Status: Connecting\n"), tr), "state.connecting")
  assert.equal(Labels.stateText(vpn("Status: Paused\nPause time left: 04:59\n"), tr), "state.pausedLeft|4:59")
  assert.equal(Labels.stateText(vpn("Status: Paused\n"), tr), "state.paused")
  assert.equal(Labels.stateText(vpn(connectedText), tr), "state.connected")
  assert.equal(Labels.stateText(vpn("", { blocked: true }), tr), "state.blocked")
  assert.equal(Labels.stateText(vpn(""), tr), "state.disconnected")
})

test("what stands over the map: an error with its command, else what a change still needs, else a warning about one", () => {
  const says = (props, text = connectedText) => { const n = Labels.notice(vpn(text, props), tr); return n && [n.of, n.title, n.text, n.urgent, n.page && n.page.label] }
  assert.equal(says({}), null)
  for (const command of ["connect", "disconnect", "pause", "logout"]) assert.deepEqual(says({ lastError: "No.", lastErrorOf: command }), ["lastError", "error." + command, "No.", true, null])
  // No answer in time says nothing about the command, and Restore can work in part.
  assert.deepEqual([says({ lastError: "signin.timeout", lastErrorOf: "disconnect" })[1], says({ lastError: "No.", lastErrorOf: "defaults" })[1]], ["state.noAnswer", "defaults.title"])
  for (const command of ["killswitch", "dns", "allowlist", "", undefined]) assert.equal(says({ lastError: "No.", lastErrorOf: command })[1], "error.setting", command)
  // A key of the panel's texts is translated, never shown as it is.
  assert.equal(Labels.notice(vpn(connectedText, { lastError: "pause.failed" }), { t: key => "[" + key + "]" }).text, "[pause.failed]")
  assert.equal(says({ lastError: "Too many connection attempts.", lastErrorOf: "connect" })[4], "errorPage.guide")
  // Routing on matters only to a VPN that is up. An error goes before the notes, and they come back after it.
  assert.deepEqual(says({ routingNote: true, restartNote: true }), ["routingNote", "setting.routing", "setting.routing.reconnect", false, null])
  assert.equal(says({ routingNote: true }, ""), null)
  assert.deepEqual(says({ restartNote: true, subnetNote: true }, ""), ["restartNote", "setting.fwmark", "setting.fwmark.restart", false, null])
  assert.deepEqual(says({ subnetNote: true }, ""), ["subnetNote", "setting.allowlist", "setting.allowlist-subnet.large", true, null])
  assert.equal(says({ lastError: "No.", restartNote: true })[2], "No.")
})

test("the line under the title: where you are, the target on the way, or the state, and never an error", () => {
  const all = { lastError: "No.", reconnectNote: true, routingNote: true, restartNote: true, subnetNote: true }
  assert.deepEqual(Labels.heroLine(vpn(connectedText, all), null, tr), Labels.heroLine(vpn(connectedText), null, tr))
  // With no room for the long one it is off, which is true too.
  assert.deepEqual(Labels.heroLine(vpn("", { ...all, blocked: true }), null, tr), { lead: "", text: "state.blocked", texts: ["state.blocked", "state.disconnected"] })
  assert.deepEqual(Labels.heroLine(vpn(connectedText), null, tr), { lead: "\u{1F1E9}\u{1F1EA}", text: "Frankfurt · \u2066#1234\u2069" })
  // A new setting waits for a reconnect: said over its button while there is a VPN to
  // reconnect, after what blocks and before what cannot be read.
  const paused = "Status: Paused\nPause time left: 04:59\n"
  const note = (text, more, open = false) => mainCaption(vpn(text, { reconnectNote: true, ...more }), open, tr)
  assert.deepEqual([connectedText, paused, ""].map(text => note(text)), ["setting.reconnect", "setting.reconnect", "quick.title"])
  assert.deepEqual([note(connectedText, { settingsUnread: true }), note(connectedText, {}, true), note(paused, { blocked: true }), note(connectedText, { notRouted: true, vpnSettings: { firewall: true } })],
    ["setting.reconnect", "main.pauseHow", "state.blocked", "state.routingOff"])
  const going = Labels.heroLine(vpn("", { connecting: true }), { kind: "country", code: "US", name: "United States" }, tr)
  assert.deepEqual(going, { lead: "\u{1F1FA}\u{1F1F8}", text: "hero.connectingTo|United States", texts: ["hero.connectingTo|United States"] })
  assert.deepEqual(Labels.heroLine(vpn("Status: Paused\nPause time left: 04:59\n"), null, tr), { lead: "", text: "state.pausedLeft|4:59" })
  assert.equal(Labels.heroLine(vpn("Status: Paused\n"), null, tr).text, "state.paused")
  assert.deepEqual(Labels.heroLine(vpn(""), null, tr), { lead: "", text: "state.disconnected" })
})

test("the way in stands before the place where there is room; Double VPN has both flags without it", () => {
  const double = connectedText.replace("Server: Germany #1234", "Server: United States - Germany #10")
  assert.deepEqual(Labels.heroLine(vpn(double), null, tr), { lead: "placeInGroup|\u{1F1FA}\u{1F1F8}|\u{1F1E9}\u{1F1EA}", text: "Frankfurt · \u2066#10\u2069",
    named: { via: "placeInGroup|\u{1F1FA}\u{1F1F8} United States|", lead: "\u{1F1E9}\u{1F1EA}" } })
  const fastest = Labels.heroLine(vpn(connectedText, { wayInKey: "r" }), null, tr)
  assert.deepEqual(fastest, { lead: "\u{1F1E9}\u{1F1EA}", text: "Frankfurt · \u2066#1234\u2069", named: { via: "placeInGroup|\u{F140B} quick.title|", lead: "\u{1F1E9}\u{1F1EA}" } })
  assert.equal(Labels.tooltip(vpn(connectedText, { wayInKey: "r" }), tr), "tooltip.connected|placeInGroup|quick.title|cityInCountry|Frankfurt|Germany\nde1234.nordvpn.com")
  for (const wayInKey of ["", "g:Double_VPN", "g:Double_VPN:DE"]) {
    assert.equal(Labels.heroLine(vpn(double + "Group: Double VPN\n", { wayInKey }), null, tr).named.via, "placeInGroup|\u{1F1FA}\u{1F1F8} United States|")
    // The tooltip has no flags, so it says it in words: the group, the entry, the exit.
    // Only the way through the two countries has the arrow.
    assert.equal(Labels.tooltip(vpn(double, { wayInKey }), tr), "tooltip.connected|Double VPN · placeInGroup|United States|cityInCountry|Frankfurt|Germany\nde1234.nordvpn.com")
  }
})

test("a server group in a place: while it connects, and where Resume now goes", () => {
  const target = Target.targetFromKey("g:Obfuscated:DE:Berlin", catalog)
  assert.equal(Labels.targetLabel(target, tr), "placeInGroup|Obfuscated|Berlin")
  assert.equal(Labels.targetLabel(Target.targetFromKey("g:Obfuscated:DE", catalog), tr), "placeInGroup|Obfuscated|Germany")
  assert.deepEqual(Labels.heroLine(vpn("Status: Connecting\n", { connecting: true }), target, tr),
    { lead: Catalog.groupIcon("Obfuscated"), text: "hero.connectingTo|placeInGroup|Obfuscated|Berlin", texts: ["hero.connectingTo|placeInGroup|Obfuscated|Berlin", "hero.connectingTo|Berlin"] })
  assert.equal(Labels.heroLine(vpn(connectedText, { wayInKey: "g:Obfuscated:DE:Berlin" }), null, tr).named.via, "placeInGroup|" + Catalog.groupIcon("Obfuscated") + " Obfuscated|")
})

test("the names of a place from the whole one to the shortest: the country of a city goes first, then a group has its icon", () => {
  const names = key => Labels.targetNames(Target.targetFromKey(key, catalog), tr)
  const icon = Catalog.groupIcon("Obfuscated")
  assert.deepEqual(["r", "c:DE", "t:DE:Berlin", "g:Obfuscated"].map(names), [["quick.title"], ["Germany"], ["cityInCountry|Berlin|Germany", "Berlin"], ["Obfuscated"]])
  assert.deepEqual(names("g:Obfuscated:DE"), ["placeInGroup|Obfuscated|Germany", icon + " Germany"])
  assert.deepEqual(names("g:Obfuscated:DE:Berlin"), ["placeInGroup|Obfuscated|cityInCountry|Berlin|Germany", "placeInGroup|Obfuscated|Berlin", icon + " Berlin"])
})

test("a place in Double VPN is named with its entry, or any, and never with the group before the arrow", () => {
  const icon = Catalog.groupIcon("Double_VPN") + " "
  const target = (key, entry) => ({ ...Target.targetFromKey(key, catalog), ...entry })
  const any = target("g:Double_VPN:DE"), one = target("g:Double_VPN:DE:Berlin", { entryCode: "US", entryName: "United States" })
  assert.deepEqual([any, one].map(t => Labels.targetLabel(t, tr)), ["placeInGroup|entries.anyCountry|Germany", "placeInGroup|United States|Berlin"])
  assert.deepEqual(Labels.targetNames(any, tr), ["Double VPN · placeInGroup|entries.anyCountry|Germany", icon + "placeInGroup|entries.anyCountry|Germany", icon + "Germany"])
  assert.deepEqual(Labels.targetNames(one, tr), ["Double VPN · placeInGroup|United States|cityInCountry|Berlin|Germany", icon + "placeInGroup|United States|Berlin", icon + "Berlin"])
  const caption = t => mainCaption(vpn("Status: Paused\nPause time left: 04:59\n", { vpnSettings: {} }), false, tr, t)
  assert.deepEqual([any, target("p:US:DE"), target("g:Obfuscated:DE")].map(caption), ["main.resumeTo|Double VPN · placeInGroup|entries.anyCountry|Germany", "main.resumeTo|placeInGroup|United States|Germany", "main.resumeTo|placeInGroup|Obfuscated|Germany"])
})

test("one server by its name: the country and the number, of Double VPN both countries; the head has the group's icon or the flag", () => {
  const said = key => {
    const t = Target.targetFromKey(key, catalog)
    return [Labels.targetLabel(t, tr), Labels.targetFlag(t), Labels.targetNames(t, tr).length]
  }
  assert.deepEqual(said("s:de318"), ["Germany \u2066#318\u2069", "🇩🇪", 1])
  assert.deepEqual(said("s:us-de18"), ["placeInGroup|United States|Germany \u2066#18\u2069", Catalog.groupIcon("Double_VPN"), 2])
  assert.deepEqual(said("s:de-onion2"), ["Germany \u2066#2\u2069", Catalog.groupIcon("Onion_Over_VPN"), 1])
})

test("a pair of Double VPN is named with the entry first, everywhere", () => {
  const t = Target.targetFromKey("p:US:DE", catalog)
  assert.deepEqual([Labels.targetLabel(t, tr), Labels.targetNames(t, tr), Labels.targetFlag(t)], ["placeInGroup|United States|Germany", ["placeInGroup|United States|Germany", "placeInGroup|🇺🇸|🇩🇪"], Catalog.groupIcon("Double_VPN")])
  assert.equal(Labels.heroLine(vpn(connectedText, { connecting: true }), t, tr).text, "hero.connectingTo|placeInGroup|United States|Germany")
  assert.equal(Labels.errorText("pair.none", tr), "pair.none")
})

test("the head while it connects and the line over Resume now have shorter forms for a long place", () => {
  const forms = key => {
    const t = Target.targetFromKey(key, catalog)
    return [Labels.heroLine(vpn(connectedText, { connecting: true }), t, tr).texts, Labels.mainCaptions(vpn("Status: Paused\n", { vpnSettings: {} }), false, tr, t).texts]
      .map(texts => texts.map(text => text.replace(/^[a-z.]+To\|/i, "")))
  }
  const icon = Catalog.groupIcon("Double_VPN") + " "
  assert.deepEqual(forms("g:Double_VPN:DE"), [["placeInGroup|entries.anyCountry|Germany", "Germany"], ["Double VPN · placeInGroup|entries.anyCountry|Germany", icon + "placeInGroup|entries.anyCountry|Germany", icon + "Germany"]])
  assert.deepEqual(forms("p:US:DE"), Array(2).fill(["placeInGroup|United States|Germany", "placeInGroup|🇺🇸|🇩🇪"]))
  assert.deepEqual(forms("s:us-de18")[0][1], "placeInGroup|🇺🇸|🇩🇪 \u2066#18\u2069")
  assert.deepEqual(forms("t:DE:Berlin"), Array(2).fill(["cityInCountry|Berlin|Germany", "Berlin"]))
  assert.deepEqual([forms("c:DE"), forms("s:de318"), forms("g:Double_VPN"), forms("r")].map(f => f.map(texts => texts.length)), Array(4).fill([1, 1]))
})

test("the buttons under the map, for each state", () => {
  assert.deepEqual(Labels.mainActions(vpn("")), ["quick"])
  assert.deepEqual(Labels.mainActions(vpn("", { connecting: true })), ["cancel"])
  assert.deepEqual(Labels.mainActions(vpn(connectedText)), ["reconnect", "pause", "disconnect"])
  assert.deepEqual(Labels.mainActions(vpn("Status: Paused\n")), ["resume", "disconnect"])
  assert.deepEqual(Labels.mainAction("quick", tr), { text: "main.quick", icon: "\u{F140B}", primary: true })
  assert.deepEqual(Labels.mainAction("resume", tr), { text: "main.resume", icon: "\u{F040A}", primary: true })
  assert.deepEqual(Labels.mainAction("disconnect", tr).primary, false)
  assert.deepEqual(Labels.mainAction("15m", tr), { text: "pause.15m", icon: "", primary: false })
  assert.equal(mainCaption(vpn(connectedText), false, tr), "main.ip|185.130.184.20")
  assert.equal(mainCaption(vpn(connectedText), true, tr), "main.pauseHow")
  // What was paused is known, or it began before the panel did.
  const before = { lastConnected: vpn(connectedText).status }
  assert.equal(mainCaption(vpn("Status: Paused\n", before), false, tr), "main.pausedHelp")
  assert.equal(mainCaption(vpn("Status: Paused\n"), false, tr, { kind: "group", group: "Double_VPN" }), "main.resumeTo|Double VPN")
  assert.equal(mainCaption(vpn("Status: Paused\n", { blocked: true }), false, tr), "state.blocked")
  assert.equal(Labels.protocolQuestion("openvpn_tcp", null, tr), "protocol.confirm")
  assert.equal(Labels.protocolQuestion("openvpn_tcp", { name: "Dedicated Server", server: false }, tr), "protocol.confirmWithout|Dedicated Server|OpenVPN (TCP)")
  assert.equal(Labels.protocolQuestion("nordwhisper", { name: "Germany #7", server: true }, tr), "protocol.confirmServer|Germany #7|NordWhisper")
  assert.equal(Labels.notWith({ kind: "server", group: "Double_VPN", server: "se-nl18", number: "18" }, "nordwhisper", tr), "search.noneWith|Double VPN|NordWhisper")
  assert.match(Labels.notWith({ kind: "server", group: "", server: "de7", number: "7", code: "DE", name: "Germany" }, "nordwhisper", tr), /^search\.noneWith\|.*#7.*\|NordWhisper$/)
  assert.equal(mainCaption(vpn("Status: Connecting\n"), false, tr), "main.connectingHelp")
  assert.equal(mainCaption(vpn("Status: Connecting\n", { cancelWaits: true }), false, tr), "main.cancelWaits")
  assert.equal(mainCaption(vpn(""), false, tr), "quick.title")
  // Blocked, the head says so, also under an error.
  assert.equal(mainCaption(vpn("", { blocked: true, lastError: "pause.failed" }), false, tr), "quick.title")
})

test("the numbers: the same four columns in every state", () => {
  const on = Labels.stats(vpn(connectedText, { serverLoad: 42 }), tr)
  assert.deepEqual(on.map(s => s.value), ["1:05:03", "1.25 MiB", "312.40 KiB", "stat.loadValue|42"])
  assert.equal(on[3].meter, 0.42)
  assert.equal(Labels.stats(vpn(connectedText), tr)[3].meter, 0)
  const off = Labels.stats(vpn(""), tr)
  assert.deepEqual(off.map(s => s.label), ["stat.uptime", "stat.down", "stat.up", "stat.load"])
  assert.deepEqual(off.map(s => s.value), ["—", "—", "—", "—"])
})

test("the traffic is in the user's digits, with NordVPN's point and unit", () => {
  const persian = { ...tr, num: n => String(n).replace(/\d/g, d => "۰۱۲۳۴۵۶۷۸۹"[d]) }
  assert.deepEqual(Labels.stats(vpn(connectedText), persian).slice(1, 3).map(s => s.value), ["۱.۲۵ MiB", "۳۱۲.۴۰ KiB"])
})

test("the bar icon and its tooltip", () => {
  assert.equal(Labels.barGlyph(vpn("", { blocked: true })), "\u{F0ECC}")
  assert.equal(Labels.barGlyph(vpn(connectedText)), "\u{F099D}")
  assert.equal(Labels.barGlyph(vpn("", { problem: "daemon", blocked: true })), "\u{F0ADD}")
  assert.equal(Labels.barGlyph(vpn("", { problem: "access" })), "\u{F0BC5}")
  assert.equal(Labels.tooltip(vpn(connectedText), tr), "tooltip.connected|cityInCountry|Frankfurt|Germany\nde1234.nordvpn.com")
  // The encryption that the tunnel has, and no line for one that it has not. A dedicated server has no host name.
  const quantum = connectedText.replace("Post-quantum VPN: Disabled", "Post-quantum VPN: Enabled")
  assert.equal(Labels.connectionDetails(vpn(quantum), tr), "\nde1234.nordvpn.com\nsetting.post-quantum")
  assert.equal(Labels.connectionDetails(vpn(connectedText + "ECH: Enabled\n"), tr), "\nde1234.nordvpn.com\nsetting.ech")
  assert.equal(Labels.connectionDetails(vpn(quantum.replace(/Hostname.*\n/, "")), tr), "\nsetting.post-quantum")
  assert.equal(Labels.tooltip(vpn(""), tr), "state.disconnected")
})

test("connected with NordVPN's routing off: urgent, and the tooltip and the caption say what that means, by the firewall", () => {
  for (const [firewall, text] of [[true, "state.routingOff"], [false, "state.routingOffNoFirewall"]]) {
    const service = vpn(connectedText, { notRouted: true, vpnSettings: { firewall } })
    assert.deepEqual([Labels.urgent(service), mainCaption(service, false, tr), Labels.tooltip(service, tr), Labels.stateText(service, tr)],
      [true, text, "tooltip.connected|cityInCountry|Frankfurt|Germany\n" + text + "\nde1234.nordvpn.com", text])
    assert.equal(mainCaption(service, true, tr), "main.pauseHow")
  }
})

test("settings that cannot be read: over the buttons and in the tooltip, after what is known to block", () => {
  const says = (text, more) => [mainCaption(vpn(text, { settingsUnread: true, ...more }), false, tr), Labels.tooltip(vpn(text, { settingsUnread: true, ...more }), tr).replace("\nde1234.nordvpn.com", "").split("\n").slice(1).join()]
  const paused = "Status: Paused\nPause time left: 04:59\n", unread = "state.settingsUnread"
  for (const text of [connectedText, paused, "Status: Disconnected\n"]) assert.deepEqual(says(text), [unread, unread], text)
  assert.deepEqual(says(connectedText, { notRouted: true, vpnSettings: { firewall: true } }), ["state.routingOff", "state.routingOff," + unread])
  assert.deepEqual(says(paused, { blocked: true }), ["state.blocked", "state.blocked," + unread])
  assert.deepEqual(says("Status: Connecting\n"), ["main.connectingHelp", ""])
  assert.equal(Labels.urgent(vpn(connectedText, { settingsUnread: true })), false)
  // Nobody knows if the traffic goes into the VPN: an empty shield, never "Secured".
  const unknown = vpn(connectedText, { settingsUnread: true, protectionUnknown: true })
  assert.deepEqual([Labels.barGlyph(unknown), Labels.stateText(unknown, tr)], [Labels.barGlyph(vpn("", { problem: "starting" })), unread])
})

test("the icon, the tooltip, the head, the caption and the buttons say the same in every state", () => {
  const paused = "Status: Paused\nPause time left: 04:59\n"
  for (const [what, service, glyph, urgent, text, tip, caption, buttons] of [
    ["not installed", vpn("", { installed: false }), "\u{F099C}", false, "state.notInstalled", "", "", []],
    ["starting", vpn("", { problem: "starting" }), "\u{F0499}", false, "state.starting", "", "", []],
    ["silent", vpn("", { problem: "silent" }), "\u{F0ECD}", true, "state.noAnswer", "", "", []],
    ["daemon", vpn("", { problem: "daemon" }), "\u{F0ADD}", true, "state.daemonDown", "", "", []],
    ["access", vpn("", { problem: "access" }), "\u{F0BC5}", true, "state.noAccess", "", "", []],
    ["signed out", vpn("", { loggedIn: false }), "\u{F099C}", false, "state.signedOut", "", "", []],
    ["signed out, blocked", vpn("", { loggedIn: false, blocked: true }), "\u{F099C}", true, "state.signedOut", "\nstate.blocked", "", []],
    ["off", vpn("Status: Disconnected\n"), "\u{F099C}", false, "state.disconnected", "", "quick.title", ["quick"]],
    ["blocked", vpn("Status: Disconnected\n", { blocked: true }), "\u{F0ECC}", true, "state.blocked", "", "quick.title", ["quick"]],
    ["connecting", vpn("Status: Connecting\n"), "\u{F11A2}", false, "state.connecting", "", "main.connectingHelp", ["cancel"]],
    ["paused", vpn(paused), "\u{F199B}", false, "state.pausedLeft|4:59", "", "main.resumeTo|quick.title", ["resume", "disconnect"]],
    ["paused, blocked", vpn(paused, { blocked: true }), "\u{F199B}", true, "state.pausedLeft|4:59", "\nstate.blocked", "state.blocked", ["resume", "disconnect"]]
  ]) {
    assert.deepEqual([Labels.barGlyph(service), Labels.urgent(service), Labels.stateText(service, tr), Labels.tooltip(service, tr),
      mainCaption(service, false, tr), Labels.mainActions(service)], [glyph, urgent, text, text + tip, caption, buttons], what)
  }
})

test("the color of the state and of the line over the buttons, and every line of the head and of the caption is in its sample", () => {
  const paused = "Status: Paused\nPause time left: 04:59\n", routing = firewall => ({ notRouted: true, vpnSettings: { firewall } })
  const heads = new Set(), captions = new Set()
  for (const [text, more, open, tone, caption] of [
    [connectedText, {}, false, "safe", ""], [connectedText, {}, true, "safe", ""],
    [connectedText, { reconnectNote: true }, false, "safe", "bright"], [connectedText, { reconnectNote: true }, true, "safe", ""],
    [connectedText, { connecting: true }, false, "safe", ""],
    [connectedText, { settingsUnread: true, protectionUnknown: true }, false, "", ""],
    [connectedText, routing(true), false, "urgent", "urgent"], [connectedText, { ...routing(false), reconnectNote: true }, false, "urgent", "urgent"],
    [connectedText, routing(true), true, "urgent", ""],
    ["Status: Connecting\n", {}, false, "", ""], ["Status: Connecting\n", { cancelWaits: true }, false, "", ""],
    [paused, {}, false, "", ""], ["Status: Paused\n", { lastConnected: vpn(connectedText).status }, false, "", ""],
    [paused, { reconnectNote: true }, false, "", "bright"], [paused, { blocked: true }, false, "urgent", ""],
    ["", {}, false, "", ""], ["", { blocked: true }, false, "urgent", ""], ["", { loggedIn: false }, false, "", ""], ["", { installed: false }, false, "", ""],
    ["", { problem: "starting" }, false, "", ""], ...["silent", "daemon", "access"].map(problem => ["", { problem }, false, "urgent", ""])
  ]) {
    const service = vpn(text, more), what = JSON.stringify([text.split("\n")[0], more, open])
    assert.deepEqual([Labels.tone(service), Labels.mainCaptions(service, open, tr).tone], [tone, caption], what)
    heads.add(Labels.stateText(service, tr).split("|")[0])
    captions.add(mainCaption(service, open, tr).split("|")[0])
  }
  // The head says the place while it is connected, and the way to one.
  assert.deepEqual([...Labels.HEAD_LINES].sort(), [...heads, "hero.connectingTo"].sort())
  assert.deepEqual([...Labels.CAPTIONS].sort(), [...captions].filter(key => key !== "").sort())
})

test("option lists", () => {
  assert.equal(Labels.protocolName("openvpn_tcp"), "TCP")
  assert.equal(Labels.protocolIndex("nordwhisper"), 3)
  assert.equal(Labels.protocols(tr)[0].tooltip, "protocol.nordlynx")
})

test("the setup card: what is wrong, or nothing", () => {
  assert.equal(Labels.setupHelp(vpn("", { installed: false }), tr), "setup.notInstalled")
  assert.equal(Labels.setupHelp(vpn("", { problem: "daemon" }), tr), "setup.daemonDown")
  assert.equal(Labels.setupHelp(vpn("", { problem: "access" }), tr), "setup.noAccess")
  assert.equal(Labels.setupHelp(vpn("", { loggedIn: false }), tr), "")
  // The service runs, so setup would not help; before the first answer nothing is wrong yet.
  assert.equal(Labels.setupHelp(vpn("", { problem: "silent" }), tr), "")
  assert.equal(Labels.noAnswerHelp(vpn("", { problem: "silent" }), tr), "state.noAnswerHelp")
  assert.equal(Labels.noAnswerHelp(vpn("", { problem: "starting" }), tr), "")
  assert.equal(Labels.noAnswerHelp(vpn(""), tr), "")
})

test("countries in the UI language where a string exists", () => {
  const ru = { ...tr, t: (key, ...args) => key === "country.DE" ? "Германия" : tr.t(key, ...args) }
  assert.equal(Labels.countryName("DE", "Germany", ru), "Германия")
  assert.equal(Labels.countryName("US", "United States", ru), "United States")
  assert.equal(Labels.countryName("", "Germany", ru), "Germany")
  assert.equal(Labels.targetLabel({ kind: "city", code: "DE", name: "Germany", city: "Berlin" }, ru), "cityInCountry|Berlin|Германия")
  assert.equal(Labels.placeName(vpn(connectedText), ru), "cityInCountry|Frankfurt|Германия")
})

test("the header and tooltip keep markup in errors and place names", () => {
  const city = { kind: "city", code: "", name: markup, city: "<img src=x>" }
  const going = vpn("Status: Connecting\n")
  assert.equal(Labels.targetLabel(city, tr), `cityInCountry|<img src=x>|${markup}`)
  assert.equal(Labels.heroLine(going, city, tr).text, `hero.connectingTo|cityInCountry|<img src=x>|${markup}`)
  assert.equal(Labels.notice(vpn(connectedText, { lastError: markup }), tr).text, markup)

  const on = vpn(`Status: Connected\nServer: Germany #1234\nHostname: de1234.nordvpn.com\nCountry: ${markup}\nCity: <img src=x>\n`)
  assert.equal(Labels.heroLine(on, null, tr).text, `cityInCountry|<img src=x>|${markup} · \u2066#1234\u2069`)
  assert.equal(Labels.tooltip(on, tr), `tooltip.connected|cityInCountry|<img src=x>|${markup}\nde1234.nordvpn.com`)
  assert.equal(Labels.tooltip(vpn(`Status: Connected\nServer: ${markup}\n`), tr), `tooltip.connected|${markup}`)

  const grouped = vpn(connectedText + `Group: ${markup}\n`)
  assert.equal(Labels.heroLine(grouped, null, tr).named.via, `placeInGroup|\u{F0582} ${markup}|`)
  assert.equal(Labels.tooltip(grouped, tr), `tooltip.connected|placeInGroup|${markup}|cityInCountry|Frankfurt|Germany\nde1234.nordvpn.com`)
})

test("the caption and traffic keep markup", () => {
  const on = vpn(`Status: Connected\nIP: ${markup}\nTransfer: <b>x</b> received, <img src=x> sent\n`)
  assert.equal(mainCaption(on, false, tr), `main.ip|${markup}`)
  assert.deepEqual(Labels.stats(on, tr).slice(1, 3).map(s => s.value), ["<b>x</b>", "<img src=x>"])
})
