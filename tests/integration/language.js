.pragma library
.import "common.js" as C

// Languages: 50 files in texts/, English the source. tools/check.mjs checks
// keys, plural forms and placeholders; these check the panel in a language.

var STATES = [["connected", {}], ["double", {}], ["off", {}], ["connecting", {}], ["paused", {}], ["blocked", {}], ["signed-out", {}], ["daemon-down", {}], ["no-access", {}], ["off", { installed: false }]]
var VIEWS = ["favorites", "locations", "specialty", "settings"]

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
    var hint = t.find(function(i) { return i.text === t.panel.tr.t("keys." + v) && i.lineCount !== undefined && i.visible })
    if (!hint || hint.lineCount > 2) bad.push(v + ": " + (hint ? hint.lineCount + " lines" : "none"))
  })
  t.eq(bad, [], "hints over two lines")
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
  { id: "L10N-06-ar", language: "ar", state: "connected", title: "Arabic: no text is cut", run: noneCut },
  { id: "L10N-06-fa", language: "fa", state: "connected", title: "Persian: no text is cut", run: noneCut },
  { id: "L10N-06-ur", language: "ur", state: "connected", title: "Urdu: no text is cut", run: noneCut },
  { id: "L10N-07", state: "off", title: "The shell's language switched while the panel is open: the texts follow", run: function(t) {
    var file = "\"$CASES_WORK/language\""
    t.sh("echo de >" + file)
    var de = t.until(function() { return t.panel.searchField.placeholderText === "Orte und Server suchen" }, 3000)
    // Back to English whatever happened: the next cases of this sandbox read the same file.
    t.sh("echo en >" + file)
    var en = t.until(function() { return t.panel.searchField.placeholderText === "Search places and servers" }, 3000)
    t.eq([de, en], [true, true], "German, then English again")
  } },
  { id: "L10N-09-zh", language: "zh-CN", state: "off", title: "zh-CN hints fit two lines", run: hintsFit },
  { id: "L10N-09-ko", language: "ko", state: "off", title: "ko hints fit two lines", run: hintsFit },
  { id: "L10N-09-ja", language: "ja", state: "off", title: "ja hints fit two lines", run: hintsFit },
]
