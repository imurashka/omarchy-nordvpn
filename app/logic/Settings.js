.pragma library
.import "Cli.js" as Cli
.import "Labels.js" as Labels

// The pages of Settings: the ids of the rows on each, top to bottom. "" is the
// Settings tab itself. A row whose id is a page here opens that page, one
// level deeper, and Esc goes back to the page that has the row. The groups are
// those of NordVPN's app (gui/lib/settings/settings_home_screen.dart); what
// people change most is on the tab itself, with no page in between.
//
// A new row is its id in a list below, its line in ROWS, and its texts
// `setting.<id>` and `setting.<id>.help`. A new page is the same row and a list
// with its id here. What the user has put on a list of NordVPN's comes after the
// rows of its page (entries).
var PAGES = {
  "": ["killswitch", "autoconnect", "autoconnect-place", "protocol", "security", "protection", "general", "account", "plan", "account-details"],
  // Its rows are places (Rows.autoConnectRows).
  "autoconnect-place": [],
  "security": ["post-quantum", "allowlist", "dns", "lan-discovery", "firewall", "routing", "fwmark", "arp-ignore", "ech"],
  "allowlist": ["allowlist-use", "allowlist-port", "allowlist-subnet"],
  "dns": ["dns-use", "dns-add"],
  "general": ["notify", "tray", "analytics", "defaults"],
  "account-details": ["account-created", "dedicated-ip", "dedicated-server", "mfa", "terms", "renewal", "privacy"]
}

// What is always true of a row:
//   kind    what it does, which is also what stands at its end:
//             "switch"    turns something on or off
//             "opens"     goes one level deeper, to its page
//             "protocol"  the protocol buttons
//             "field"     a text field with Save or Add, under the texts
//             "entry"     deletes the entry of a list
//             "info"      nothing: it only says something
//             "button"    a button of its own: Restore, Log out, Manage, Open
//   title   the key of its title, when that is not `setting.<id>`
//   name    in place of a title, a name that is the same in every language
//   button  the key of the text on its button; without one it is Omarchy's "Open"
//   icon    the glyph on its button
//   url     the page its button opens in the browser
//   list    the list of the user's own that it changes, "dns" or "allowlist"
//   note    it has a text under its field, `setting.<id>.note`
var BROWSER = "\u{F03CC}"
var LEGAL = "https://my.nordaccount.com/legal/"
var ROWS = {
  "killswitch": { kind: "switch", glyph: "\u{F099C}" },
  "autoconnect": { kind: "switch", glyph: "\u{F1616}" },
  "autoconnect-place": { kind: "opens", glyph: "\u{F034E}" },
  "protocol": { kind: "protocol", glyph: "\u{F04E1}" },
  "security": { kind: "opens", glyph: "\u{F0483}" },
  "protection": { kind: "switch", glyph: "\u{F0CC8}" },
  "general": { kind: "opens", glyph: "\u{F062E}" },
  "account": { kind: "button", glyph: "\u{F0013}", title: "account.title", button: "account.signOut", icon: "\u{F0343}" },
  // Where Manage of NordVPN's app goes too.
  "plan": { kind: "button", glyph: "\u{F019B}", title: "plan.title", button: "plan.manage", icon: BROWSER, url: "https://my.nordaccount.com/billing/my-subscriptions/" },
  "account-details": { kind: "opens", glyph: "\u{F02FD}" },

  "post-quantum": { kind: "switch", glyph: "\u{F0341}" },
  "allowlist": { kind: "opens", glyph: "\u{F05C7}" },
  "dns": { kind: "opens", glyph: "\u{F01D6}" },
  "lan-discovery": { kind: "switch", glyph: "\u{F0317}" },
  "firewall": { kind: "switch", glyph: "\u{F1A11}" },
  "routing": { kind: "switch", glyph: "\u{F0461}" },
  "fwmark": { kind: "field", glyph: "\u{F04F9}" },
  "arp-ignore": { kind: "switch", glyph: "\u{F0209}" },
  "ech": { kind: "switch", glyph: "\u{F0306}" },

  "allowlist-use": { kind: "switch", glyph: "\u{F05C7}", list: "allowlist" },
  "allowlist-port": { kind: "field", glyph: "\u{F0419}", list: "allowlist", note: true },
  "allowlist-subnet": { kind: "field", glyph: "\u{F0419}", list: "allowlist" },

  "dns-use": { kind: "switch", glyph: "\u{F01D6}", list: "dns" },
  "dns-add": { kind: "field", glyph: "\u{F0419}", list: "dns", note: true },

  "notify": { kind: "switch", glyph: "\u{F009C}" },
  "tray": { kind: "switch", glyph: "\u{F10AC}" },
  "analytics": { kind: "switch", glyph: "\u{F0128}" },
  "defaults": { kind: "button", glyph: "\u{F099B}", title: "defaults.title", button: "defaults.restore" },

  "account-created": { kind: "info", glyph: "\u{F00ED}" },
  "dedicated-ip": { kind: "info", glyph: "\u{F0A60}", name: "Dedicated IP" },
  "dedicated-server": { kind: "info", glyph: "\u{F048B}", name: "Dedicated Server" },
  "mfa": { kind: "info", glyph: "\u{F033E}" },
  // The documents that `nordvpn account` links.
  "terms": { kind: "button", glyph: "\u{F0219}", title: "terms.title", icon: BROWSER, url: LEGAL + "terms-of-service/" },
  "renewal": { kind: "button", glyph: "\u{F0219}", title: "renewal.title", icon: BROWSER, url: LEGAL + "terms-of-service/subscription/" },
  "privacy": { kind: "button", glyph: "\u{F0219}", title: "consent.policy", icon: BROWSER, url: LEGAL + "privacy-policy/" }
}
// The same of the rows of entries, by the first part of their id.
var ENTRIES = {
  dns: { kind: "entry", glyph: "\u{F048B}", list: "dns" },
  port: { kind: "entry", glyph: "\u{F0200}", list: "allowlist" },
  subnet: { kind: "entry", glyph: "\u{F0317}", list: "allowlist" }
}

function rows(page) { return PAGES.hasOwnProperty(page) ? PAGES[page] : [] }

// The page that has the row `id`, or "" when none has it. For a page it is
// the one that Esc goes back to.
function pageOf(id) {
  for (var page in PAGES) if (PAGES[page].indexOf(id) !== -1) return page
  return ""
}

// The rows after those of the page: one for each entry of the user's own list,
// as NordVPN has it saved (`settings` is Cli.parseSettings). The id is the list
// and the entry, "dns:1.1.1.1", "port:3000-3010/TCP" or "subnet:192.0.2.0/24".
function entries(page, settings) {
  if (page === "allowlist") return settings.allowedPorts.map(function(p) { return "port:" + Cli.portsValue(p) })
    .concat(Cli.distinct(settings.allowedSubnets).map(function(s) { return "subnet:" + s }))
  if (page !== "dns") return []
  return Cli.distinct(settings.dns).map(function(server) { return "dns:" + server })
}
// { list, value } of such a row, or null for any other.
function entry(id) {
  var at = String(id).indexOf(":")
  return at > 0 ? { list: id.slice(0, at), value: id.slice(at + 1) } : null
}

function always(id) {
  var e = entry(id)
  return (e ? ENTRIES[e.list] : ROWS[id]) || {}
}
function kind(id) { return always(id).kind || "" }
function listOf(id) { return always(id).list || "" }

// The functions below take the Service as `vpn`, and as `ui` what only the panel
// knows:
//   page      the page on show
//   wanted    the switch of that page's list is on with no entry yet
//   places    the names of the place that NordVPN has just saved for auto-connect,
//             the whole one first
//   target()  where Reconnect and Resume now go (Press.js)

// Is the user's own list on? NordVPN knows only its entries.
function listOn(list, vpn, ui) {
  var set = vpn.vpnSettings, wanted = ui.wanted && ui.page === list
  return list === "dns" ? set.dns.length > 0 || (wanted && !set.protection)
    : set.allowedPorts.length + set.allowedSubnets.length > 0 || wanted
}

// Can the control of a row not be pressed now?
function off(id, vpn, ui) {
  var set = vpn.vpnSettings, row = always(id)
  // A press would change a value nobody knows. What reads none still works.
  if (vpn.settingsOld && (id === "autoconnect-place" || (row.kind !== "opens" && row.kind !== "info" && !row.url && id !== "account"))) return true
  if (row.list === "allowlist") return vpn.saving("allowlist") || vpn.saving("lan-discovery") || (id !== "allowlist-use" && !listOn("allowlist", vpn, ui))
  if (row.list === "dns") return vpn.saving("dns") || vpn.saving("protection")
    || (id === "dns-add" && (!listOn("dns", vpn, ui) || Cli.distinct(set.dns).length >= Cli.MAX_DNS))
  if (vpn.saving(id === "account" ? "logout" : id)) return true
  switch (id) {
  // It deletes servers, ports or subnets of the user's, and the question
  // would not name what is being saved.
  case "defaults": return vpn.saving("dns") || vpn.saving("allowlist")
  // Custom DNS and Real-time protection turn each other off, so while one is
  // saved nobody knows yet what a press on the other would cost.
  case "protection": return vpn.saving("dns")
  // So do LAN discovery and private subnets on the allowlist.
  case "lan-discovery": return vpn.saving("allowlist")
  case "protocol": return vpn.connecting
  case "post-quantum": return set.protocol !== "nordlynx"
  case "ech": return set.ech === null
  case "killswitch":
  case "fwmark": return !set.firewall
  case "autoconnect-place": return !set.autoConnect || vpn.saving("autoconnect")
  }
  return false
}

// What a row shows now:
//   { glyph, title, lines, note, button, icon, wrong, off, checked, unknown }
//   `lines` is what stands under the title, the whole of it first, then up to two
//   shorter forms for when it does not fit. `wrong`: it says what is wrong.
//   `checked` is of a switch. `unknown`: NordVPN does not say whether it is on, or
//   its settings cannot be read.
function row(id, vpn, ui, tr) {
  var now = always(id), e = entry(id), set = vpn.vpnSettings
  var blocked = e !== null && e.list === "dns" && Cli.dnsBlocked(e.value, set)
  return {
    glyph: now.glyph,
    title: titleOf(id, tr),
    lines: blocked ? [tr.t("setting.dns.blocked")] : lines(id, vpn, ui, tr),
    note: now.note ? tr.t("setting." + id + ".note") : "",
    button: now.button ? tr.t(now.button) : "",
    icon: now.icon || "",
    wrong: blocked,
    off: off(id, vpn, ui),
    checked: now.kind === "switch" && (now.list ? listOn(now.list, vpn, ui) : Cli.optionOn(set, id)),
    unknown: (now.kind === "switch" && vpn.settingsOld) || (id === "ech" && set.ech === null)
  }
}

function titleOf(id, tr) {
  var e = entry(id), now = always(id)
  if (e) return e.list === "port" ? e.value.split("/")[0] : e.value
  return now.name || tr.t(now.title || "setting." + id)
}

function lines(id, vpn, ui, tr) {
  var e = entry(id), now = always(id)
  // While the settings cannot be read, a line that hangs on no value.
  var set = vpn.settingsOld ? { dns: [], allowedPorts: [], allowedSubnets: [], firewall: true, arpIgnore: true, ech: false, tray: true, autoConnect: false } : vpn.vpnSettings
  if (e) return [e.list === "port" ? Labels.portProtocols(e.value.split("/")[1]) : ""]
  if (now.kind === "info") return [vpn.accountDetails[id] || "—"]
  switch (id) {
  case "protocol": return [""]
  case "defaults": return [tr.t("defaults.help")]
  // The range and the kind need no word of any language.
  case "allowlist-port": return ["1 - 65535"]
  case "allowlist-subnet": return ["IPv4"]
  case "account": return [vpn.email || tr.t("account.unknown")]
  case "plan": return [vpn.subscription || tr.t("plan.unknown")]
  case "autoconnect-place":
    if (ui.places.length > 0) return ui.places.map(function(name) { return tr.t("setting.autoconnect-place.set", name) })
    // With auto-connect off no place is saved, and there is nothing to say.
    return [set.autoConnect ? tr.t("setting.autoconnect-place.unsaid") : ""]
  case "dns": return [Cli.distinct(set.dns).join(", ") || tr.t("setting.dns-use.help")]
  case "allowlist":
    var titles = entries("allowlist", set).map(function(one) { return titleOf(one, tr) })
    return titles.length > 0 ? [10, 4, 2].map(function(n) { return Labels.some(titles, n) }) : [tr.t("setting.allowlist-use.help")]
  case "killswitch": if (!set.firewall) return [tr.t("setting.killswitch.turnOnFirewall")]; break
  case "fwmark": if (!set.firewall) return [tr.t("setting.killswitch.needsFirewall")]; break
  // What off means, also before it is off; NordVPN does not say it.
  case "routing": if (!set.firewall) return [tr.t("setting.routing.helpNoFirewall")]; break
  // The command warns when it goes off.
  case "arp-ignore": if (!set.arpIgnore) return [tr.t("setting.arp-ignore.off")]; break
  case "ech": if (set.ech === null) return [tr.t("setting.ech.needsWhisper")]; break
  // Only the client's tray icon sends the notifications.
  case "notify": if (!set.tray) return [tr.t("setting.notify.needsTray")]; break
  }
  // A document: where it opens.
  if (now.url) return [now.url.split("/")[2]]
  return [tr.t("setting." + id + ".help")]
}

// The key hints on a row (Labels.keyHints): Enter turns a switch, chooses a
// protocol and deletes an entry; on any other row it opens a page, a question or
// the field, and on one that only says something it does nothing. The arrows
// choose only where there are protocols.
function hints(id, tr) {
  var now = kind(id), out = {}
  if (["switch", "protocol", "entry"].indexOf(now) === -1) out["Enter"] = now === "info" ? "" : tr.t("keys.open", "Enter")
  if (now !== "protocol" && id !== "allowlist-port") out["←→"] = ""
  return out
}
