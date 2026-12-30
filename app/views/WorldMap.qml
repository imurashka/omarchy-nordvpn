import QtQuick
import qs.Commons
import qs.Commons as Commons
import "../logic/Geo.js" as Geo
import "../logic/WorldMask.js" as Mask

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
  readonly property real homeDotRadius: Math.max(2.2, step * 0.5)
  readonly property real homePulseReach: step * 0.9
  readonly property real serverDotRadius: Math.max(2.8, step * 0.65)
  readonly property real serverPulseReach: step * 2.6
  property real phase: 0

  // Geography does not mirror for right-to-left languages.
  LayoutMirroring.enabled: false
  LayoutMirroring.childrenInherit: true

  implicitHeight: Math.round(width * (north - south) / 360)

  function pointFor(place) { return Geo.pointFor(place, width, height, north, south) }

  readonly property var serverPoint: pointFor(server)
  readonly property var homePoint: pointFor(home)
  readonly property bool hasArc: Geo.hasArc(homePoint, serverPoint, step)
  // What the canvases draw, so the regression cases can read it.
  readonly property bool arcShown: hasArc && mode !== "off"
  readonly property bool serverShown: serverPoint !== null && mode !== "off"
  // Of the arc, 0 to 1. With the shell's animations off all of it, and no packet on it.
  readonly property real arcEnd: mode === "connecting" && !Style.reduceMotion ? phase : 1
  readonly property bool packetShown: arcShown && mode !== "paused" && !Style.reduceMotion
  readonly property bool animating: motion.running
  readonly property bool mirrored: LayoutMirroring.enabled
  // The rings of the favorites, none behind the name of a city.
  readonly property var rings: markers.map(function(place) { return pointFor(place) })
    .filter(function(p) { return p && !serverLabel.covers(p.x, p.y) && !homeLabel.covers(p.x, p.y) })

  onWidthChanged: dots.requestPaint()
  onHeightChanged: dots.requestPaint()
  onForegroundChanged: { dots.requestPaint(); overlay.requestPaint() }
  onAccentChanged: { dots.requestPaint(); overlay.requestPaint() }
  // The panel builds a new place object on every status poll, once a second
  // while open; the dot layer repaints only when the server's spot moves.
  readonly property string serverSpot: serverPoint ? serverPoint.x + "," + serverPoint.y : ""
  onServerSpotChanged: { dots.requestPaint(); overlay.requestPaint() }
  onHomePointChanged: overlay.requestPaint()
  onRingsChanged: overlay.requestPaint()
  // The running animation would write over a new phase in the next frame.
  onModeChanged: { if (motion.running) motion.restart(); else phase = 0; dots.requestPaint(); overlay.requestPaint() }
  onPhaseChanged: overlay.requestPaint()
  onPacketShownChanged: overlay.requestPaint()

  NumberAnimation on phase {
    id: motion
    running: root.live && root.mode !== "paused" && !Style.reduceMotion
    from: 0
    to: 1
    duration: Math.max(1, Style.duration(root.mode === "connecting" ? 1400 : 2400))
    loops: Animation.Infinite
  }

  function arcAt(t) { return Geo.arcAt(homePoint, serverPoint, t, height) }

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
          if (!Mask.isLand(lat, lon) || serverLabel.covers(x, y) || homeLabel.covers(x, y)) continue
          var heat = 0
          if (glow) {
            var d = Math.sqrt((x - glow.x) * (x - glow.x) + (y - glow.y) * (y - glow.y))
            heat = Math.max(0, 1 - d / reach)
          }
          ctx.fillStyle = Util.alpha(Util.mix(root.foreground, root.accent, Math.sqrt(heat)), 0.3 + heat * 0.55)
          ctx.beginPath()
          ctx.arc(x, y, r + heat * r * 0.6, 0, Math.PI * 2)
          ctx.fill()
        }
      }
    }
  }

  Canvas {
    id: overlay
    // Past the map's edges, so the ring of a server there is whole.
    readonly property real reach: Math.ceil(root.serverDotRadius + root.serverPulseReach + 1)
    anchors.fill: parent
    anchors.margins: -reach
    renderStrategy: Canvas.Cooperative
    onPaint: {
      var ctx = getContext("2d")
      ctx.reset()
      ctx.translate(reach, reach)
      var p = root.phase
      var s = root.step
      var i, pt

      // Favorites: small rings, so the map shows where you like to go.
      ctx.lineWidth = 1
      ctx.strokeStyle = Util.alpha(root.foreground, 0.55)
      for (i = 0; i < root.rings.length; i++) {
        pt = root.rings[i]
        ctx.beginPath()
        ctx.arc(pt.x, pt.y, Math.max(2, s * 0.45), 0, Math.PI * 2)
        ctx.stroke()
      }

      // The arc.
      if (root.arcShown) {
        var steps = 48
        ctx.beginPath()
        for (i = 0; i <= steps * root.arcEnd; i++) {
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
        if (root.packetShown) {
          var head = root.arcAt(p)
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
        ctx.arc(pt.x, pt.y, root.homeDotRadius, 0, Math.PI * 2)
        ctx.fillStyle = root.mode === "off" ? root.foreground : Util.alpha(root.foreground, 0.8)
        ctx.fill()
        if (root.mode === "off") {
          ctx.beginPath()
          ctx.arc(pt.x, pt.y, root.homeDotRadius + root.homePulseReach * (0.6 + 0.4 * Math.sin(p * Math.PI * 2)), 0, Math.PI * 2)
          ctx.lineWidth = 1
          ctx.strokeStyle = Util.alpha(root.foreground, 0.4)
          ctx.stroke()
        }
      }

      // The server: a dot, and a ring that pulses outward while connected.
      if (root.serverShown) {
        pt = root.serverPoint
        var dot = root.serverDotRadius
        if (root.mode === "on") {
          ctx.beginPath()
          ctx.arc(pt.x, pt.y, dot + root.serverPulseReach * p, 0, Math.PI * 2)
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

  // Keep the whole pulse clear, with the label on the same side as it grows. It
  // stands on the right, but not where the arc runs through it, nor where the other dot
  // is (`other`), over it or just before it: the name would read as the one of that dot.
  component CityLabel: Text {
    id: label
    required property var point
    required property var other
    required property real markerRadius
    property bool shown: true

    readonly property real offset: markerRadius + Style.space(3)
    readonly property real leftRoom: point ? point.x - offset - 2 : 0
    readonly property real rightRoom: point ? root.width - point.x - offset - 2 : 0
    readonly property bool fitsRight: implicitWidth <= rightRoom
    readonly property bool fitsLeft: implicitWidth <= leftRoom
    readonly property bool onRight: fitsRight && fitsLeft && taken(1) !== taken(-1) ? !taken(1)
      : fitsRight || (!fitsLeft && rightRoom > leftRoom)
    function taken(side) { return reaches(side) || crossed(side) }
    // By the size of the letters: the height comes from the width, and that from the side.
    function crossed(side) {
      if (root.mode === "off" || !point || !root.homePoint || !root.serverPoint) return false
      for (var i = 0; i <= 48; i++) {
        var at = root.arcAt(i / 48), away = (at.x - point.x) * side
        if (away > offset - 2 && away < offset + implicitWidth + 2 && Math.abs(at.y - point.y) < font.pixelSize * 0.6) return true
      }
      return false
    }
    function reaches(side) {
      if (!point || !other || Math.abs(other.y - point.y) > font.pixelSize) return false
      var away = (other.x - point.x) * side
      return away > 0 && away < offset + implicitWidth + Style.space(12)
    }
    // The land has no dots behind the name.
    function covers(x, y) { return visible && x > label.x - 3 && x < label.x + width + 3 && y > label.y && y < label.y + height }
    onXChanged: dots.requestPaint()
    onYChanged: dots.requestPaint()
    onWidthChanged: dots.requestPaint()
    onVisibleChanged: dots.requestPaint()

    visible: shown && point !== null && text !== "" && width > 0 && height <= root.height
    textFormat: Text.PlainText
    wrapMode: Text.Wrap
    width: Math.min(implicitWidth, Math.max(0, onRight ? rightRoom : leftRoom))
    font.family: root.fontFamily
    font.pixelSize: Style.font.caption
    font.letterSpacing: 1
    x: point ? (onRight ? point.x + offset : point.x - offset - width) : 0
    y: point ? Math.max(0, Math.min(root.height - height, point.y - height / 2)) : 0
  }

  CityLabel {
    id: serverLabel
    point: root.serverPoint
    other: root.homePoint
    markerRadius: root.serverDotRadius + root.serverPulseReach + 0.75
    shown: root.serverShown
    text: root.server ? String(root.server.city || "").toUpperCase() : ""
    color: root.accent
    font.bold: true
  }

  // With a house, so the dot is not taken for a server.
  CityLabel {
    id: homeLabel
    point: root.homePoint
    other: root.serverShown ? root.serverPoint : null
    markerRadius: root.homeDotRadius + root.homePulseReach + 0.5
    shown: !serverLabel.visible || Math.abs(y - serverLabel.y) > height
      || x > serverLabel.x + serverLabel.width + Style.space(4) || serverLabel.x > x + width + Style.space(4)
    text: root.home ? "\u{F02DC} " + String(root.home.city || "").toUpperCase() : ""
    color: Qt.darker(root.foreground, 1.4)
  }
}
