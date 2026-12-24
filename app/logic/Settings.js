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
  "": ["killswitch", "autoconnect", "autoconnect-place", "protocol", "security", "protection", "general", "account", "plan"],
  "security": ["post-quantum", "dns", "lan-discovery", "firewall", "fwmark", "routing", "arp-ignore", "ech"],
  "dns": ["dns-use", "dns-add"],
  "general": ["notify", "tray", "analytics", "defaults"]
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
// and the entry, "dns:1.1.1.1".
function entries(page, settings) {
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
//   "opens"     goes one level deeper: a page, or the places for auto-connect
//   "protocol"  the protocol buttons
//   "field"     a text field with Save, under the texts
//   "entry"     deletes the entry of a list
//   "button"    a button of its own: Restore, Log out, Manage
function kind(id) {
  if (entry(id)) return "entry"
  if (Cli.OPTIONS.hasOwnProperty(id) || id === "dns-use") return "switch"
  if (id === "autoconnect-place" || (id !== "" && PAGES.hasOwnProperty(id))) return "opens"
  return { protocol: "protocol", fwmark: "field", "dns-add": "field" }[id] || "button"
}
