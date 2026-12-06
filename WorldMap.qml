import QtQuick
import qs.Commons
import qs.Commons as Commons
import "Model.js" as Model
import "WorldMask.js" as Mask

// The dotted world map at the top of the panel: land as a grid of dots,
// home, the server, and the arc between them.
//
//   mode "off"         home alone, favorites as rings
//   mode "connecting"  the arc grows from home toward the server
//   mode "on"          the arc in full, a packet running along it, the
//                      server pulsing
//   mode "paused"      the arc dashed and still
//
// Two canvases: the dots repaint only when the size, the colors or the
// server change; the overlay repaints every frame while `live` animates.
Item {
  id: root

  property color foreground: Commons.Color.foreground
  property color accent: Commons.Color.accent
  property color background: Commons.Color.popups.background
  property string fontFamily: Style.font.family
  property var home: null       // { lat, lon, city, country, code }
  property var server: null
  property var markers: []      // favorites, drawn as rings
  property string mode: "off"
  property bool live: false

  readonly property real north: 74
  readonly property real south: -56
  readonly property real step: Math.max(4, Style.space(5))
  property real phase: 0

  // Geography does not mirror for right-to-left languages.
  LayoutMirroring.enabled: false
  LayoutMirroring.childrenInherit: true

  implicitHeight: Math.round(width * (north - south) / 360)

  function pointFor(place) {
    if (!place || place.lat === null || place.lat === undefined) return null
    return Model.project(place.lat, place.lon, width, height, north, south)
  }

  readonly property var serverPoint: pointFor(server)
  readonly property var homePoint: pointFor(home)
  readonly property bool hasArc: serverPoint !== null && homePoint !== null
    && Math.abs(serverPoint.x - homePoint.x) + Math.abs(serverPoint.y - homePoint.y) > step * 2

  onWidthChanged: dots.requestPaint()
  onHeightChanged: dots.requestPaint()
  onForegroundChanged: { dots.requestPaint(); overlay.requestPaint() }
  onAccentChanged: { dots.requestPaint(); overlay.requestPaint() }
  // The panel builds a new place object on every status poll, once a second
  // while open; the dot layer repaints only when the server's spot moves.
  readonly property string serverSpot: serverPoint ? serverPoint.x + "," + serverPoint.y : ""
  onServerSpotChanged: { dots.requestPaint(); overlay.requestPaint() }
  onHomePointChanged: overlay.requestPaint()
  onMarkersChanged: overlay.requestPaint()
  onModeChanged: { phase = 0; dots.requestPaint(); overlay.requestPaint() }
  onPhaseChanged: overlay.requestPaint()

  NumberAnimation on phase {
    running: root.live && root.mode !== "paused" && !Style.reduceMotion
    from: 0
    to: 1
    duration: Math.max(1, Style.duration(root.mode === "connecting" ? 1400 : 2400))
    loops: Animation.Infinite
  }

  // The point on the arc a fraction `t` of the way from home to the server:
  // a quadratic curve lifted by a third of the distance, like a flight path.
  function arcAt(t) {
    var a = homePoint, b = serverPoint
    var dx = b.x - a.x, dy = b.y - a.y
    var lift = Math.min(height * 0.45, Math.sqrt(dx * dx + dy * dy) * 0.33)
    var cx = (a.x + b.x) / 2, cy = Math.min(a.y, b.y) - lift
    var u = 1 - t
    return { x: u * u * a.x + 2 * u * t * cx + t * t * b.x, y: u * u * a.y + 2 * u * t * cy + t * t * b.y }
  }

  Canvas {
    id: dots
    anchors.fill: parent
    renderStrategy: Canvas.Cooperative
    onPaint: {
      var ctx = getContext("2d")
      ctx.reset()
      var s = root.step
      var r = Math.max(1, s * 0.24)
      var glow = root.serverPoint && root.mode !== "off" ? root.serverPoint : null
      var reach = s * 9
      for (var y = s / 2; y < height; y += s) {
        var lat = root.north - y / height * (root.north - root.south)
        for (var x = s / 2; x < width; x += s) {
          var lon = x / width * 360 - 180
          if (!Mask.isLand(lat, lon)) continue
          var heat = 0
          if (glow) {
            var d = Math.sqrt((x - glow.x) * (x - glow.x) + (y - glow.y) * (y - glow.y))
            heat = Math.max(0, 1 - d / reach)
          }
          ctx.fillStyle = heat > 0 ? Util.alpha(root.accent, 0.25 + heat * 0.6) : Util.alpha(root.foreground, 0.3)
          ctx.beginPath()
          ctx.arc(x, y, r + heat * r * 0.6, 0, Math.PI * 2)
          ctx.fill()
        }
      }
    }
  }

  Canvas {
    id: overlay
    anchors.fill: parent
    renderStrategy: Canvas.Cooperative
    onPaint: {
      var ctx = getContext("2d")
      ctx.reset()
      var p = root.phase
      var s = root.step
      var i, pt

      // Favorites: small rings, so the map shows where you like to go.
      ctx.lineWidth = 1
      ctx.strokeStyle = Util.alpha(root.foreground, 0.55)
      for (i = 0; i < root.markers.length; i++) {
        pt = root.pointFor(root.markers[i])
        if (!pt) continue
        ctx.beginPath()
        ctx.arc(pt.x, pt.y, Math.max(2, s * 0.45), 0, Math.PI * 2)
        ctx.stroke()
      }

      // The arc.
      if (root.hasArc && root.mode !== "off") {
        var end = root.mode === "connecting" ? p : 1
        var steps = 48
        ctx.beginPath()
        for (i = 0; i <= steps * end; i++) {
          pt = root.arcAt(i / steps)
          if (i === 0) ctx.moveTo(pt.x, pt.y)
          else ctx.lineTo(pt.x, pt.y)
        }
        ctx.lineWidth = Math.max(1.2, s * 0.3)
        ctx.strokeStyle = Util.alpha(root.accent, root.mode === "paused" ? 0.35 : 0.7)
        if (root.mode === "paused") ctx.setLineDash([3, 4])
        ctx.stroke()
        ctx.setLineDash([])

        // A packet on its way to the server, or the head of the growing arc.
        if (root.mode === "on" || root.mode === "connecting") {
          var head = root.arcAt(root.mode === "connecting" ? end : p)
          var g = ctx.createRadialGradient(head.x, head.y, 0, head.x, head.y, s * 1.6)
          g.addColorStop(0, Util.alpha(root.accent, 0.95))
          g.addColorStop(1, Util.alpha(root.accent, 0))
          ctx.fillStyle = g
          ctx.beginPath()
          ctx.arc(head.x, head.y, s * 1.6, 0, Math.PI * 2)
          ctx.fill()
        }
      }

      // Home.
      if (root.homePoint) {
        pt = root.homePoint
        ctx.beginPath()
        ctx.arc(pt.x, pt.y, Math.max(2.2, s * 0.5), 0, Math.PI * 2)
        ctx.fillStyle = root.mode === "off" ? root.foreground : Util.alpha(root.foreground, 0.8)
        ctx.fill()
        if (root.mode === "off") {
          ctx.beginPath()
          ctx.arc(pt.x, pt.y, Math.max(2.2, s * 0.5) + s * 0.9 * (0.6 + 0.4 * Math.sin(p * Math.PI * 2)), 0, Math.PI * 2)
          ctx.lineWidth = 1
          ctx.strokeStyle = Util.alpha(root.foreground, 0.4)
          ctx.stroke()
        }
      }

      // The server: a dot, and a ring that pulses outward while connected.
      if (root.serverPoint && root.mode !== "off") {
        pt = root.serverPoint
        var dot = Math.max(2.8, s * 0.65)
        if (root.mode === "on") {
          ctx.beginPath()
          ctx.arc(pt.x, pt.y, dot + s * 2.6 * p, 0, Math.PI * 2)
          ctx.lineWidth = 1.4
          ctx.strokeStyle = Util.alpha(root.accent, 0.8 * (1 - p))
          ctx.stroke()
        }
        ctx.beginPath()
        ctx.arc(pt.x, pt.y, dot, 0, Math.PI * 2)
        ctx.fillStyle = root.accent
        ctx.fill()
        ctx.lineWidth = 1.5
        ctx.strokeStyle = Util.alpha(root.background, 0.8)
        ctx.stroke()
      }
    }
  }

  // The server's city beside its dot, kept inside the map.
  Text {
    id: serverLabel
    visible: root.serverPoint !== null && root.mode !== "off" && root.server && String(root.server.city || "") !== ""
    textFormat: Text.PlainText
    text: root.server ? String(root.server.city || "").toUpperCase() : ""
    color: root.accent
    font.family: root.fontFamily
    font.pixelSize: Style.font.caption
    font.letterSpacing: 1
    font.bold: true
    readonly property bool leftSide: root.serverPoint !== null && root.serverPoint.x > root.width * 0.62
    x: root.serverPoint ? Math.max(2, Math.min(root.width - width - 2, leftSide ? root.serverPoint.x - width - root.step * 1.4 : root.serverPoint.x + root.step * 1.4)) : 0
    y: root.serverPoint ? Math.max(0, Math.min(root.height - height, root.serverPoint.y - height / 2)) : 0
  }

  Text {
    visible: root.homePoint !== null && root.home && (!serverLabel.visible || Math.abs(y - serverLabel.y) > height || Math.abs(x - serverLabel.x) > serverLabel.width + width)
    textFormat: Text.PlainText
    text: root.home ? String(root.home.city || "").toUpperCase() : ""
    color: Qt.darker(root.foreground, 1.4)
    font.family: root.fontFamily
    font.pixelSize: Style.font.caption
    font.letterSpacing: 1
    x: root.homePoint ? Math.max(2, Math.min(root.width - width - 2, root.homePoint.x - width / 2)) : 0
    y: root.homePoint ? Math.min(root.height - height, root.homePoint.y + root.step * 1.2) : 0
  }
}
