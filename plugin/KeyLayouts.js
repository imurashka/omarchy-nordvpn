.pragma library

// A query typed on the wrong keyboard layout: "ПУК" on us,ru meant "GER".
// `layouts` is what layout_keys.py prints: one row of characters per
// configured layout, a position per key, so the characters at one position
// come from the same key press.
//
// shortcut: copied from Omarchy's menu (omacom/omarchy#21289); when Omarchy
// ships it as a shared helper, use that and drop this file and layout_keys.py.

function characters(text) {
  var out = []
  for (var i = 0; i < text.length; i++) {
    var code = text.charCodeAt(i)
    var paired = code >= 0xd800 && code <= 0xdbff && i + 1 < text.length
    out.push(paired ? text.substr(i, 2) : text[i])
    if (paired) i++
  }
  return out
}

// What the same key presses type on the other layouts, in configured order.
// A layout counts as the one typed on only when it types every character of
// the query, so "ger" on us,ru reads as "пук" and never the other way round.
function retypings(query, layouts) {
  var text = String(query || "")
  var out = []
  if (!text.trim() || !(layouts instanceof Array)) return out
  var chars = characters(text)
  for (var typed = 0; typed < layouts.length; typed++) {
    var row = layouts[typed]
    if (!(row instanceof Array)) continue
    // A character on several keys belongs to the first; the reader lists the
    // letter keys first.
    var keyOf = {}
    for (var key = 0; key < row.length; key++)
      if (row[key] && !Object.prototype.hasOwnProperty.call(keyOf, row[key])) keyOf[row[key]] = key
    var keys = []
    for (var i = 0; i < chars.length; i++) {
      if (Object.prototype.hasOwnProperty.call(keyOf, chars[i])) keys.push(keyOf[chars[i]])
      else if (/\s/.test(chars[i])) keys.push(-1)
      else break
    }
    if (keys.length < chars.length) continue
    for (var meant = 0; meant < layouts.length; meant++) {
      if (meant === typed || !(layouts[meant] instanceof Array)) continue
      var retyped = ""
      for (var j = 0; j < keys.length; j++) {
        var other = keys[j] >= 0 ? layouts[meant][keys[j]] : ""
        retyped += typeof other === "string" && other ? other : chars[j]
      }
      if (retyped !== text && out.indexOf(retyped) < 0) out.push(retyped)
    }
  }
  return out
}
