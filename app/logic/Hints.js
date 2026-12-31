.pragma library
.import "Settings.js" as Settings

// The key hints, the line under everything: the keys that work now, and none that
// does nothing. Each place has a text of its own, `keys.<name>`. Where a key does
// something else or nothing for the row with the cursor, its hint in that text is
// changed or left out.

var LINES = ["main", "favorites", "locations", "settings", "page", "allowlist", "entries", "autoconnect"]

// Every line in one, which is as high as the highest of them.
function all(tr) { return LINES.map(function(name) { return write(name, {}, tr) }).join(" ") }

// The line for where the panel is:
//   view         the tab on show
//   page         the page of Settings, or "" for none
//   searching    there is a query
//   missed       it finds nothing
//   area         where the cursor is (Cursor.js), or "" while there is none
//   pointed      the mouse has put it there, not the keys
//   row          the row at the cursor in a list of places (Rows.js)
//   setting      the id of the row at the cursor in Settings (Settings.js)
//   rightToLeft  the language is read from the right
function line(at, tr) {
  var picking = at.page === "autoconnect-place"
  // A search covers a page, but not the places for auto-connect, which it searches.
  var page = picking || !at.searching ? at.page : ""
  // Under the mouse the line stands still, whatever row it is on.
  var area = at.pointed ? "" : at.area
  // Over the list the way to the tabs, which a page has none of.
  if (page === "" && (area === "main" || area === "head")) return write("main", {}, tr)
  if (page === "" && area === "tabs") return write("main", { "Enter": "" }, tr, "←→")
  // No row to move to.
  if (at.missed) return ""
  if (picking || at.searching || at.view !== "settings")
    return write(picking ? "autoconnect" : at.view === "favorites" && !at.searching ? "favorites" : "locations",
      area === "content" ? placeHints(at.row, at.rightToLeft, tr) : {}, tr)
  // Under the mouse too: Enter deletes an entry, and no other row.
  if (at.area === "content" && Settings.entry(at.setting)) return write("entries", {}, tr)
  return write(page === "" ? "settings" : page === "allowlist" ? "allowlist" : "page",
    settingHints(area === "content" && at.setting ? [at.setting] : Settings.rows(page), tr), tr)
}

// What the arrow does on a row that opens, also on one under an open row, else on
// an open row and what stands under it. It is turned around where one reads from
// the right. The fastest server has no star, and Delete takes out only what is in a
// list of its own (`list`), so not a city under a favorite.
function placeHints(row, rightToLeft, tr) {
  if (!row || row.type === "header") return {}
  var hints = {}
  if (row.expandable && !row.expanded) hints["↑↓"] = tr.t("keys.open", rightToLeft ? "←" : "→")
  else if (row.expanded || row.depth > 0) hints["↑↓"] = tr.t("keys.close", rightToLeft ? "→" : "←")
  if (row.type === "quick") hints["Ctrl+S"] = ""
  if (!row.list) hints["Delete"] = ""
  return hints
}

// What Enter and the arrows do on these rows of Settings: the one at the cursor, or
// with none there all of the page. Enter turns a switch and chooses a protocol; else
// it opens a page, a question or the field, and on a row that only says something it
// does nothing. The arrows choose only where there are protocols.
function settingHints(ids, tr) {
  function any(kinds) { return ids.some(function(id) { return kinds.indexOf(Settings.kind(id)) !== -1 }) }
  var hints = {}
  if (!any(["switch", "protocol"])) hints["Enter"] = any(["opens", "field", "button"]) ? tr.t("keys.open", "Enter") : ""
  if (!any(["protocol"]) && ids.indexOf("allowlist-port") === -1) hints["←→"] = ""
  return hints
}

// The text `keys.<name>`. `instead` gives another hint for a key, or "" for none.
// `tabKeys` are the keys that change the tab, Alt with a digit when it is left out.
function write(name, instead, tr, tabKeys) {
  var text = tr.t("keys." + name, tabKeys || "Alt+1–4")
  // Keep the catalog's right-to-left mark outside the pairs, so it
  // still sets the reading direction of the whole line.
  var direction = text.charAt(0) === "\u200F" ? "\u200F" : ""
  return direction + text.slice(direction.length).split(" · ").map(function(hint) {
    for (var key in instead) if (hint.replace(/[\u2066-\u2069]/g, "").indexOf(key + " ") === 0) return instead[key]
    return hint
  }).filter(function(hint) { return hint !== "" }).map(function(hint) {
    return "\u2068" + hint + "\u2069"
  }).join(" · ")
}
