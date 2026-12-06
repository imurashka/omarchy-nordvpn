import QtQuick
import QtQuick.Controls
import QtQuick.Layouts
import qs.Commons
import qs.Ui
import "Labels.js" as Labels

// A favorite: the flag over the name, filled in the accent while it's the
// connection, like the agents panel's starter tiles.
Rectangle {
  required property var panel
  id: favTile
  property var row: null
  property int tileIndex: 0
  readonly property bool isCurrent: panel.rowIsCurrent(row)
  readonly property bool hot: panel.hot("favorites") && panel.favIndex === tileIndex || favMouse.containsMouse
  implicitHeight: favBody.implicitHeight + 2 * panel.metrics.group
  radius: Style.cornerRadius
  color: isCurrent ? Util.alpha(panel.accent, 0.22) : (hot ? Util.alpha(panel.accent, 0.14) : Util.alpha(panel.foreground, 0.05))
  border.width: isCurrent ? Math.max(1, Style.hoverBorderWidth) : 0
  border.color: panel.accent

  ColumnLayout {
    id: favBody
    anchors.left: parent.left
    anchors.right: parent.right
    anchors.verticalCenter: parent.verticalCenter
    anchors.leftMargin: Style.spacing.md
    anchors.rightMargin: Style.spacing.md
    spacing: panel.metrics.line

    Text {
      id: favLead
      Layout.alignment: Qt.AlignHCenter
      textFormat: Text.PlainText
      text: favTile.row ? (favTile.row.type === "group" ? favTile.row.icon : favTile.row.flag) : ""
      color: favTile.isCurrent ? panel.accent : panel.foreground
      font.family: panel.fontFamily
      font.pixelSize: Style.font.displayLarge
      SequentialAnimation on opacity {
        running: favTile.isCurrent && panel.vpn.connecting && !Style.reduceMotion
        loops: Animation.Infinite
        NumberAnimation { to: 0.3; duration: Style.duration(520); easing.type: Easing.InOutQuad }
        NumberAnimation { to: 1.0; duration: Style.duration(520); easing.type: Easing.InOutQuad }
        onRunningChanged: if (!running) favLead.opacity = 1
      }
    }
    Text {
      Layout.fillWidth: true
      horizontalAlignment: Text.AlignHCenter
      textFormat: Text.PlainText
      text: favTile.row ? String(favTile.row.title || "") : ""
      color: favTile.isCurrent || favTile.hot ? panel.accent : panel.foreground
      font.family: panel.fontFamily
      font.pixelSize: Style.font.bodySmall
      // "United States" shrinks to fit the tile before it elides.
      fontSizeMode: Text.HorizontalFit
      minimumPixelSize: Style.font.caption - 1
      font.bold: true
      elide: Text.ElideRight
    }
  }

  MouseArea {
    id: favMouse
    anchors.fill: parent
    hoverEnabled: true
    acceptedButtons: Qt.LeftButton | Qt.RightButton
    cursorShape: Qt.PointingHandCursor
    onEntered: panel.pointAt("favorites", { favIndex: favTile.tileIndex })
    onClicked: function(mouse) {
      if (mouse.button === Qt.RightButton) panel.toggleFavorite(favTile.row.key)
      else panel.chooseRow(favTile.row)
    }
  }

  PanelToolTip {
    visible: favMouse.containsMouse
    text: Labels.tileTooltip(favTile.row, favTile.isCurrent, panel.tr)
    fontFamily: panel.fontFamily
  }
}
