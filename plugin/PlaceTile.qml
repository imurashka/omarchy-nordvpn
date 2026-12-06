import QtQuick
import qs.Commons
import qs.Ui
import "Labels.js" as Labels
import "Rows.js" as Rows

// A favorite or recent place as a one-line tile: the flag and the ISO code
// for a country, the flag and the name for a city, the glyph and the short
// name for a group. A click connects (or disconnects from the connection);
// a right click takes the tile out of its row.
CursorSurface {
  id: tile
  required property var panel
  // "favorites" or "recents": the cursor area the tile is in.
  property string area: ""
  property var row: null
  property int tileIndex: 0
  readonly property bool isCurrent: panel.rowIsCurrent(row)

  hasCursor: panel.hot(area) && panel[area === "favorites" ? "favIndex" : "recentIndex"] === tileIndex
  current: isCurrent
  bordered: false
  foreground: panel.foreground
  // The kit's surface is clear when idle; a tile keeps the control fill.
  color: hasCursor ? fill : (current ? currentFill : Style.normalFillFor(panel.foreground, panel.accent))
  implicitWidth: body.implicitWidth + 2 * Style.spacing.lg
  implicitHeight: body.implicitHeight + 2 * Style.spacing.lg

  Row {
    id: body
    anchors.centerIn: parent
    spacing: Style.spacing.md

    Text {
      id: lead
      anchors.verticalCenter: parent.verticalCenter
      textFormat: Text.PlainText
      text: Rows.lead(tile.row)
      color: tile.isCurrent ? panel.accent : panel.foreground
      font.family: panel.fontFamily
      font.pixelSize: Style.font.heading
      // One height for flags and glyphs, so a row of tiles lines up.
      height: Math.round(Style.font.heading * 1.25)
      verticalAlignment: Text.AlignVCenter
      Pulse { target: lead; pulsing: tile.isCurrent && panel.vpn.connecting }
    }
    Text {
      anchors.verticalCenter: parent.verticalCenter
      textFormat: Text.PlainText
      text: Rows.tileText(tile.row)
      color: tile.isCurrent ? panel.accent : panel.foreground
      font.family: panel.fontFamily
      font.pixelSize: Style.font.body
      font.bold: true
    }
  }

  MouseArea {
    id: mouse
    anchors.fill: parent
    hoverEnabled: true
    acceptedButtons: Qt.LeftButton | Qt.RightButton
    cursorShape: Qt.PointingHandCursor
    onEntered: panel.pointAt(tile.area, tile.area === "favorites" ? { favIndex: tile.tileIndex } : { recentIndex: tile.tileIndex })
    onClicked: function(m) {
      if (m.button === Qt.RightButton) panel.removeTile(tile.area, tile.row.key)
      else panel.chooseRow(tile.row)
    }
  }

  PanelToolTip {
    visible: mouse.containsMouse
    text: Labels.tileTooltip(tile.row, tile.isCurrent, panel.tr)
    fontFamily: panel.fontFamily
  }
}
