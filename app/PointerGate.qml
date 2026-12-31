import QtQuick

// Tells a pointer that moves from one that rests, and a press from the second one
// of a double click, a second Enter and a held key. The panel swaps what is under
// the pointer all the time, and none of these is meant for what has just come there.
//
// The items ask: hover, second, swap. The panel says what has happened: fresh,
// keys, changed.
Item {
  id: gate
  // The panel's HoverHandler over everything, or null before the panel is built.
  property var watch: null
  // Two presses nearer than this are at one spot.
  property real reach: 0

  // The mouse put the cursor where it is, not the keys.
  property bool leads: false
  // The pointer is on this item now: ("main", { mainIndex: 1 }).
  signal pointed(string name, var indexes)

  // Where the pointer was when something else moved the cursor, and the item that a
  // hover asked for since.
  property point _rest: Qt.point(-1, -1)
  property var _held: null
  // The panel has not seen the pointer yet, which may rest where it opened: its first
  // place counts as no move, as in the shell's own lists (PointerMoveGate).
  property bool unseen: false

  // The panel has opened, or another screen has come.
  function fresh() {
    unseen = true
    leads = false
    _held = null
  }

  // The keys have moved the cursor, or changed the list.
  function keys() {
    changed()
    leads = false
    enterTimer.stop()
  }

  // Other things are under a pointer that may rest there. A held hover stays when
  // `stands(name, indexes)`: Qt sends no second one to an item that was not
  // built again, as with an equal list.
  function changed(stands) {
    _rest = watch && watch.hovered ? watch.point.scenePosition : Qt.point(-1, -1)
    if (_held && !(stands && stands(_held.name, _held.indexes))) _held = null
  }

  // The pointer is over an item. A new tab or a scroll puts other items under a
  // pointer that did not move, and Qt sends them a hover: that must not pull the
  // cursor off the place the keys put it. Such a hover is held until the pointer moves.
  // An item that says every move, with the place of the pointer (`at`), says that one
  // too, so for it nothing is held: the pointer may leave the item with that move.
  function hover(name, indexes, at) {
    if (at && still(at)) return
    if (still()) {
      _held = { name: name, indexes: indexes || {} }
      return
    }
    _held = null
    leads = true
    pointed(name, indexes || {})
  }

  // `at` is where an item has the pointer, a moment before `watch` has it there.
  function still(at) {
    if (!watch) return false
    if (unseen) {
      if (watch.hovered) {
        _rest = watch.point.scenePosition
        unseen = false
      }
      return true
    }
    if (!watch.hovered) return false
    var p = at || watch.point.scenePosition
    return p.x === _rest.x && p.y === _rest.y
  }

  // The item under the pointer gets the hover before `watch` does, so a real move
  // applies the hover held a moment ago.
  Connections {
    target: gate.watch
    function onPointChanged() { if (gate._held && !gate.still()) gate.hover(gate._held.name, gate._held.indexes) }
  }

  // A press has swapped what is under the pointer, or under Enter.
  readonly property bool swapped: clickTimer.running
  property point _spot: Qt.point(-1, -1)
  Timer { id: clickTimer; interval: Qt.styleHints.mouseDoubleClickInterval }
  Timer { id: enterTimer; interval: clickTimer.interval }
  function swap(byEnter) {
    if (byEnter) enterTimer.restart()
    else if (watch) {
      _spot = watch.point.scenePosition
      clickTimer.restart()
    }
  }
  // Is this press the second one? An item asks when the button goes down, since the
  // second press can be held for longer than a double click takes. A press at another
  // spot is a click of its own, and so is an Enter after another key.
  function second(byEnter) {
    if (byEnter) return enterTimer.running
    if (!swapped) return false
    var p = watch.point.scenePosition
    return Math.max(Math.abs(p.x - _spot.x), Math.abs(p.y - _spot.y)) <= reach
  }

  // A key that presses or deletes, held down: every press after the first is the
  // keyboard's, not the user's.
  function heldKey(event) {
    return event.isAutoRepeat && [Qt.Key_Return, Qt.Key_Enter, Qt.Key_Space, Qt.Key_Delete].indexOf(event.key) !== -1
  }
}
