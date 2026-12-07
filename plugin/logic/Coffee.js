.pragma library
.import "../animations/Cup01.js" as Cup01
.import "../animations/Cup02.js" as Cup02
.import "../animations/Cup03.js" as Cup03
.import "../animations/Cup04.js" as Cup04
.import "../animations/Cup05.js" as Cup05
.import "../animations/Cup06.js" as Cup06
.import "../animations/Cup07.js" as Cup07
.import "../animations/Cup08.js" as Cup08
.import "../animations/Cup09.js" as Cup09
.import "../animations/Cup10.js" as Cup10
.import "../animations/Cup11.js" as Cup11
.import "../animations/Cup12.js" as Cup12
.import "../animations/Cup13.js" as Cup13

// The animated cups beside Buy me a coffee, one file each (animations/CupNN.js): dot
// frames of SIZE x SIZE, `#` full, `+` half, `-` faint, `.` none. Which cup
// and frame show comes from the clock alone (pick), so nothing is kept
// between frames.

var SIZE = 14
var CUPS = [Cup01.cup, Cup02.cup, Cup03.cup, Cup04.cup, Cup05.cup, Cup06.cup, Cup07.cup, Cup08.cup, Cup09.cup, Cup10.cup, Cup11.cup, Cup12.cup, Cup13.cup]

// The cup of the current minute and its frame at `ms` (milliseconds since the epoch).
function pick(ms) {
  var cup = CUPS[Math.floor(ms / 60000) % CUPS.length]
  return { cup: cup, frame: Math.floor(ms * cup.fps / 1000) % cup.frames.length }
}

// The brightness of a dot: 1, 0.55, 0.25, or 0 for none.
function level(ch) { return ch === "#" ? 1 : ch === "+" ? 0.55 : ch === "-" ? 0.25 : 0 }
