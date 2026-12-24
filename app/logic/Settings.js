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
// same row and a list with its id here.
var PAGES = {
  "": ["killswitch", "autoconnect", "autoconnect-place", "protocol", "security", "protection", "general", "account", "plan"],
  "security": ["post-quantum", "lan-discovery", "firewall", "fwmark", "routing", "arp-ignore", "ech"],
  "general": ["notify", "tray", "analytics", "defaults"]
}

function rows(page) { return PAGES.hasOwnProperty(page) ? PAGES[page] : [] }

// The page that has the row `id`, or "" when none has it. For a page it is
// the one that Esc goes back to.
function pageOf(id) {
  for (var page in PAGES) if (PAGES[page].indexOf(id) !== -1) return page
  return ""
}

// What a row does, which is also what stands at its end:
//   "switch"    turns a setting of Cli.OPTIONS on or off
//   "opens"     goes one level deeper: a page, or the places for auto-connect
//   "protocol"  the protocol buttons
//   "field"     a text field with Save, under the texts
//   "button"    a button of its own: Restore, Log out, Manage
function kind(id) {
  if (Cli.OPTIONS.hasOwnProperty(id)) return "switch"
  if (id === "autoconnect-place" || (id !== "" && PAGES.hasOwnProperty(id))) return "opens"
  return { protocol: "protocol", fwmark: "field" }[id] || "button"
}
