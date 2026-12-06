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
  { id: "L10N-05", language: "ar", state: "connected", title: "Arabic: chevron points left, #282 left to right", run: function(t) {
    C.setView(t, "locations")
    t.check(t.findAll(function(i) { return i.iconText === "\u{F0141}" && i.visible }).length > 0, "no left chevron")
    t.check(t.panel.heroLine.text.indexOf(C.LTR("#282")) !== -1, "number")
  } },
  { id: "L10N-06", blocked: "a look; the maintainer decided the taller Arabic, Persian and Urdu panel is fine" },
  { id: "L10N-08", state: "off", title: "Brand and feature names stay in English in every language", run: function(t) {
    var dir = t.panel.strings.directory ? String(t.panel.strings.directory).replace(/^file:\/\//, "") : ""
    var bad = t.sh("cd " + JSON.stringify(dir) + " && for f in *.json; do jq -e '([.\"setting.killswitch\", .\"setting.protection\"] | (.[0] | contains(\"Kill Switch\")) and (.[1] | contains(\"Threat Protection\"))) and (.\"signin.title\" | contains(\"NordVPN\")) and (.\"protocol.nordlynx\" | contains(\"NordLynx\"))' \"$f\" >/dev/null || echo \"$f\"; done").split("\n").filter(function(s) { return s !== "" })
    t.check(dir !== "", "no texts folder")
    t.eq(bad, [], "files")
  } },
  { id: "L10N-09-zh", language: "zh-CN", state: "off", title: "zh-CN hints fit two lines", run: hintsFit },
  { id: "L10N-09-ko", language: "ko", state: "off", title: "ko hints fit two lines", run: hintsFit },
  { id: "L10N-09-ja", language: "ja", state: "off", title: "ja hints fit two lines", run: hintsFit },
  { id: "L10N-10", blocked: "a known gap of tools/check.mjs, not a behaviour" },

  // In the real bar, by hand (`bar`: the steps; tests/README.md)
  { id: "L10N-05", p: 1, bar: "`ar`",
    expected: "The panel mirrors: glyphs on the right, texts aligned right, the chevron of a country points left; the map and flags are not mirrored; `#282` reads left to right" },
  { id: "L10N-07", p: 2, bar: "Switch the shell's language while the panel is open",
    expected: "The texts change to the new language without a restart" }
]
