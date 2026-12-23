import QtQuick
import QtQuick.Layouts
import qs.Commons
import qs.Ui

// Over the places for auto-connect, where the tabs are: what the list is for,
// the way back to Settings, and the place that NordVPN has just saved
// ("Auto-connect to … Poland").
CursorSurface {
  id: head
  required property var panel
  hasCursor: panel.hot("back")
  foreground: panel.foreground
  radius: 0
  color: hasCursor ? fill : "transparent"
  borderSpec: Border.none()

  PanelSeparator { anchors.bottom: parent.bottom; foreground: panel.foreground; strength: 0.18 }

  RowLayout {
    anchors.fill: parent
    anchors.leftMargin: panel.metrics.listRowInset
    anchors.rightMargin: panel.metrics.listRowInset
    spacing: panel.metrics.row

    ListRowGlyph {
      panel: head.panel
      text: I18n.rightToLeft ? "\u{F0142}" : "\u{F0141}"
      color: panel.dim
      pixelSize: Style.font.heading
    }
    Text {
      objectName: "autoConnectTitle"
      textFormat: Text.PlainText
      text: panel.strings.t("setting.autoconnect-place")
      color: panel.foreground
      font.family: panel.fontFamily
      font.pixelSize: Style.font.body
      font.bold: true
    }
    Text {
      objectName: "autoConnectPlace"
      Layout.fillWidth: true
      Layout.leftMargin: panel.metrics.group
      textFormat: Text.PlainText
      horizontalAlignment: Text.AlignRight
      text: panel.autoConnectName
      color: panel.accent
      font.family: panel.fontFamily
      font.pixelSize: Style.font.bodySmall
      elide: Text.ElideRight
    }
  }

  MouseArea {
    anchors.fill: parent
    hoverEnabled: true
    cursorShape: Qt.PointingHandCursor
    onEntered: panel.pointAt("back")
    onClicked: {
      panel.picking = false
      panel.clickSwapped()
    }
  }
}
