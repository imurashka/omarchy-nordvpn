.pragma library
.import "common.js" as C

// Languages: 50 files in texts/, English the source. tools/check.mjs checks
// keys, plural forms and placeholders; these check the panel in a language.

var STATES = [["connected", {}], ["double", {}], ["off", {}], ["connecting", {}], ["paused", {}], ["blocked", {}], ["signed-out", {}], ["daemon-down", {}], ["no-access", {}], ["off", { installed: false }]]
var VIEWS = ["favorites", "locations", "specialty", "settings"]
var LAYOUT_STATES = ["connected", "off", "paused", "double", "connecting"]
var ONE_LINE = ["rowTitle", "rowDescription", "rowHeader", "settingDescription", "keyHints"]

function inEachLayout(t, check) {
  LAYOUT_STATES.forEach(function(state, index) {
    if (index > 0) t.start(state)
    VIEWS.forEach(function(view) {
      C.setView(t, view)
      check(state + "/" + view, view)
    })
  })
}

function panelHeight(t) {
  return t.find(function(i) { return i.objectName === "lookPanelCard" }).height
}

function oneHeight(t) {
  var blocks = ["HeroBar", "MapCard", "MainAction", "StatsCard"]
  function heights() {
    return [panelHeight(t)].concat(blocks.map(function(name) {
      return t.find(function(item) { return String(item).startsWith(name) }).height
    }))
  }
  var expected = heights()
  t.check(expected.every(function(height) { return height > 0 }), "panel and block heights")
  inEachLayout(t, function(label) { t.eq(heights(), expected, label + ": panel and block heights") })
}

function visibleText(item) {
  if (item.lineCount === undefined || !item.text || !item.visible || item.width <= 0 || item.height <= 0) return false
  for (var parent = item; parent; parent = parent.parent) {
    if (parent.opacity === 0) return false
    if (parent === item || !parent.clip) continue
    var p = item.mapToItem(parent, 0, 0)
    if (p.y >= parent.height || p.y + item.height <= 0 || p.x >= parent.width || p.x + item.width <= 0) return false
  }
  return true
}

function textFits(t) {
  var bad = []
  inEachLayout(t, function(label) {
    var texts = t.findAll(visibleText)
    t.check(texts.some(function(i) { return i.objectName === "keyHints" }), label + ": no hints")
    texts.forEach(function(i) {
      var oneLine = ONE_LINE.indexOf(i.objectName) !== -1
      if (i.truncated || (oneLine && (i.lineCount !== 1 || i.contentWidth > i.width + 0.01 || i.contentHeight > i.height + 0.01)))
        bad.push(label + ": " + i.text + " (" + i.lineCount + " lines, " + i.contentWidth + " of " + i.width + " px)")
    })
  })
  t.eq(bad, [], "text that does not fit")
}

function firstViewFits(t) {
  inEachLayout(t, function(label, view) {
    var p = t.panel
    var list = view === "settings" ? p.settingsFlick : (view === "specialty" ? p.specialtyFlick : p.locationList)
    var count = view === "settings" ? p.settingIds.length : list.count
    var slots = p.metrics.slots
    t.eq(list.height, p.metrics.tabHeight, label + ": list height")
    var lastBottom = 0
    for (var n = 0; n < count; n++) {
      var item = view === "settings" ? list.rowAt(n) : list.itemAtIndex(n)
      if (!item) break
      var y = item.mapToItem(list, 0, 0).y
      if (y >= list.height - 0.01) break
      t.check(y >= -0.01 && y + item.height <= list.height + 0.01, label + ": item " + n + " is cut")
      lastBottom = y + item.height
    }
    t.check(n === Math.min(count, slots), label + ": " + n + " whole items")
    if (count >= slots) t.check(Math.abs(lastBottom - list.height) < 0.01, label + ": last item does not reach the bottom")
  })
}

// Every state, every tab: no string key shows in place of a text.
function noKeys(t) {
  var bad = []
  STATES.forEach(function(s) {
    t.start(s[0], s[1])
    VIEWS.forEach(function(v) {
      C.setView(t, v)
      t.texts().forEach(function(x) { if (/^[a-z]+(\.[A-Za-z0-9_-]+)+$/.test(x) && bad.indexOf(x) === -1) bad.push(x) })
    })
  })
  t.eq(bad, [], "keys shown")
}

function hintsFit(t) {
  var bad = []
  VIEWS.forEach(function(v) {
    C.setView(t, v)
    var hint = t.find(function(i) { return i.objectName === "keyHints" && i.visible })
    if (!hint || hint.lineCount !== 1 || hint.contentWidth > hint.width + 0.01) bad.push(v + ": " + (hint ? hint.lineCount + " lines, " + hint.contentWidth + " of " + hint.width + " px" : "none"))
  })
  t.eq(bad, [], "hints that do not fit")
}

// Every tab: no text is cut short (elided or past its line count).
function noneCut(t) {
  var bad = []
  VIEWS.forEach(function(v) {
    C.setView(t, v)
    t.findAll(function(i) { return i.truncated === true && i.visible && i.opacity > 0 }).forEach(function(i) {
      if (bad.indexOf(v + ": " + i.text) === -1) bad.push(v + ": " + i.text)
    })
  })
  t.eq(bad, [], "cut")
}

var cases = [
  { id: "L10N-02", state: "off", title: "English: no key shows", run: noKeys },
  { id: "L10N-02-ru", language: "ru", state: "off", title: "Russian: no key shows", run: noKeys },
  { id: "L10N-02-de", language: "de", state: "off", title: "German: no key shows", run: noKeys },
  { id: "L10N-02-ja", language: "ja", state: "off", title: "Japanese: no key shows", run: noKeys },
  { id: "L10N-02-ar", language: "ar", state: "off", title: "Arabic: no key shows", run: noKeys },
  { id: "L10N-03", language: "ru", state: "off", title: "Russian plurals", run: function(t) {
    t.eq([1, 2, 5, 21].map(function(n) { return t.panel.tr.tn("servers", n, n) }), ["1 сервер", "2 сервера", "5 серверов", "21 сервер"], "forms")
  } },
  { id: "L10N-04", language: "fa", state: "connected", title: "Persian digits (the shell writes Arabic with Latin ones, ar-AE)", run: function(t) {
    var shown = [t.panel.stats[0].value, t.panel.tr.tn("servers", 12, t.panel.tr.num(12))]
    t.check(shown.every(function(s) { return !/[0-9]/.test(s) && /[۰-۹]/.test(s) }), "digits: " + JSON.stringify(shown))
  } },
  { id: "L10N-05", language: "ar", state: "connected", title: "Arabic: the panel mirrors, chevron points left, #282 left to right", run: function(t) {
    // The map is drawn on a canvas, which mirroring never flips; WorldMap.qml turns it off for its children too.
    var hero = t.find(function(i) { return String(i).indexOf("HeroBar") === 0 })
    var glyph = hero.children[0]
    t.check(glyph.mapToItem(hero, 0, 0).x > hero.width / 2, "the state's glyph is not on the right")
    var line = t.find(function(i) { return i.text === t.panel.heroLine.text && i.effectiveHorizontalAlignment !== undefined && i.visible })
    t.eq(line.effectiveHorizontalAlignment, Qt.AlignRight, "the head's line alignment")
    C.setView(t, "locations")
    t.check(t.findAll(function(i) { return i.iconText === "\u{F0141}" && i.visible }).length > 0, "no left chevron")
    t.check(t.panel.heroLine.text.indexOf(C.LTR("#282")) !== -1, "number")
  } },
  { id: "L10N-06", language: "ar", state: "connected", title: "Arabic: no text is cut", run: noneCut },
  { id: "L10N-11", language: "fa", state: "connected", title: "Persian: no text is cut", run: noneCut },
  { id: "L10N-12", language: "ur", state: "connected", title: "Urdu: no text is cut", run: noneCut },
  { id: "L10N-07", state: "off", title: "The shell's language switched while the panel is open: the texts follow", run: function(t) {
    var file = "\"$CASES_WORK/language\""
    t.sh("echo de >" + file)
    var de = t.until(function() { return t.panel.searchField.placeholderText === "Orte und Server suchen" }, 3000)
    // Back to English whatever happened: the next cases of this sandbox read the same file.
    t.sh("echo en >" + file)
    var en = t.until(function() { return t.panel.searchField.placeholderText === "Search places and servers" }, 3000)
    t.eq([de, en], [true, true], "German, then English again")
  } },
  { id: "L10N-09-zh", language: "zh-CN", state: "off", title: "zh-CN hints fit one line", run: hintsFit },
  { id: "L10N-09-ko", language: "ko", state: "off", title: "ko hints fit one line", run: hintsFit },
  { id: "L10N-09-ja", language: "ja", state: "off", title: "ja hints fit one line", run: hintsFit },
  { id: "L10N-13", state: "connected", title: "English: one panel height on every tab and in every state", run: oneHeight },
  { id: "L10N-13-ar", language: "ar", state: "connected", title: "Arabic: one panel height on every tab and in every state", run: oneHeight },
  { id: "L10N-13-fa", language: "fa", state: "connected", title: "Persian: one panel height on every tab and in every state", run: oneHeight },
  { id: "L10N-13-ur", language: "ur", state: "connected", title: "Urdu: one panel height on every tab and in every state", run: oneHeight },
  { id: "L10N-14", state: "connected", title: "English: visible text fits and labels stay on one line", run: textFits },
  { id: "L10N-14-de", language: "de", state: "connected", title: "German: visible text fits and labels stay on one line", run: textFits },
  { id: "L10N-14-fr", language: "fr", state: "connected", title: "French: visible text fits and labels stay on one line", run: textFits },
  { id: "L10N-14-lt", language: "lt", state: "connected", title: "Lithuanian: visible text fits and labels stay on one line", run: textFits },
  { id: "L10N-14-ar", language: "ar", state: "connected", title: "Arabic: visible text fits and labels stay on one line", run: textFits },
  { id: "L10N-15", state: "connected", title: "English: the first view of each tab has whole items", run: firstViewFits },
  { id: "L10N-15-ar", language: "ar", state: "connected", title: "Arabic: the first view of each tab has whole items", run: firstViewFits },
]
