import QtQuick
import qs.Commons
import "../logic/Coffee.js" as Coffee

// A cup drawn in round dots, like the map. The clock picks the cup (one per
// minute, Coffee.pick) and its frame, so the timer only asks for a repaint.
Canvas {
  id: cup
  property color color: "white"
  property bool playing: true
  property double now: Date.now()

  renderStrategy: Canvas.Cooperative
  onAvailableChanged: requestPaint()
  onNowChanged: requestPaint()
  onColorChanged: requestPaint()
  onWidthChanged: requestPaint()
  onHeightChanged: requestPaint()

  Timer {
    interval: 1000 / Coffee.pick(cup.now).cup.fps
    repeat: true
    running: cup.playing && cup.visible && !Style.reduceMotion
    onTriggered: cup.now = Date.now()
  }

  onPaint: {
    var ctx = getContext("2d")
    ctx.reset()
    var p = Coffee.pick(now)
    var dot = Math.min(width, height) / Coffee.SIZE
    var left = (width - dot * Coffee.SIZE) / 2, top = (height - dot * Coffee.SIZE) / 2
    for (var y = 0; y < Coffee.SIZE; y++) {
      for (var x = 0; x < Coffee.SIZE; x++) {
        var a = Coffee.level(p.cup.rows[y][p.left + x])
        if (a === 0) continue
        ctx.fillStyle = Qt.rgba(cup.color.r, cup.color.g, cup.color.b, a)
        ctx.beginPath()
        ctx.arc(left + (x + 0.5) * dot, top + (y + 0.5) * dot, dot * 0.38, 0, 2 * Math.PI)
        ctx.fill()
      }
    }
  }
}
