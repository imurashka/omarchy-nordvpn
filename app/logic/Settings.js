.pragma library
.import "Cli.js" as Cli

// The pages of Settings: the ids of the rows on each, top to bottom. "" is the
// Settings tab itself. A row whose id is a page here opens that page, one
// level deeper, and Esc goes back to the page that has the row. The groups are
// those of NordVPN's app (gui/lib/settings/settings_home_screen.dart); what
// people change most is on the tab itself, with no page in between.
//
// A new row is its id in a list below, its texts `setting.<id>` and
// `setting.<id>.help`, and its glyph in SettingsView.qml. A new page is the
// same row and a list with its id here. What the user has put on a list of
// NordVPN's comes after the rows of its page (entries).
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

// What a row does, which is also what stands at its end:
//   "switch"    turns a setting of Cli.OPTIONS on or off
//   "opens"     goes one level deeper, to its page
//   "protocol"  the protocol buttons
//   "field"     a text field with Save, under the texts
//   "entry"     deletes the entry of a list
//   "info"      nothing: it only says something
//   "button"    a button of its own: Restore, Log out, Manage, Open
function kind(id) {
  if (entry(id)) return "entry"
  if (Cli.OPTIONS.hasOwnProperty(id) || id === "dns-use" || id === "allowlist-use") return "switch"
  if (id !== "" && PAGES.hasOwnProperty(id)) return "opens"
  return { protocol: "protocol", fwmark: "field", "dns-add": "field", "allowlist-port": "field", "allowlist-subnet": "field",
    "account-created": "info", "dedicated-ip": "info", "dedicated-server": "info", mfa: "info" }[id] || "button"
}

// The list of the user's own that a row changes, "dns" or "allowlist", or "".
function listOf(id) {
  var at = entry(id)
  if (at) return at.list === "dns" ? "dns" : "allowlist"
  var page = pageOf(id)
  return page === "dns" || page === "allowlist" ? page : ""
}

// Can the control of a row not be pressed now? `vpn` is the Service, and `on`
// says which list of the user's own is on: { dns, allowlist }.
function off(id, vpn, on) {
  // A press would change a value nobody knows.
  if (vpn.settingsOld && (kind(id) !== "opens" || id === "autoconnect-place")
    && id !== "account" && id !== "plan" && pageOf(id) !== "account-details") return true
  // It deletes servers, ports or subnets of the user's, and the question
  // would not name what is being saved.
  if (id === "defaults" && (vpn.saving("dns") || vpn.saving("allowlist"))) return true
  if (id === "dns-add" && (!on.dns || Cli.distinct(vpn.vpnSettings.dns).length >= Cli.MAX_DNS)) return true
  // Custom DNS and Real-time protection turn each other off, so while one is
  // saved nobody knows yet what a press on the other would cost.
  if (id === "protection" && vpn.saving("dns")) return true
  // So do LAN discovery and private subnets on the allowlist.
  if (id === "lan-discovery" && vpn.saving("allowlist")) return true
  var list = listOf(id)
  if (list === "allowlist") return vpn.saving("allowlist") || vpn.saving("lan-discovery") || (id !== "allowlist-use" && !on.allowlist)
  if (list === "dns") return vpn.saving("dns") || vpn.saving("protection")
  return vpn.saving(id === "account" ? "logout" : id) || (id === "protocol" && vpn.connecting)
    || (id === "post-quantum" && vpn.vpnSettings.protocol !== "nordlynx")
    || (id === "ech" && vpn.vpnSettings.ech === null)
    || ((id === "killswitch" || id === "fwmark") && !vpn.vpnSettings.firewall)
    || (id === "autoconnect-place" && (!vpn.vpnSettings.autoConnect || vpn.saving("autoconnect")))
}
