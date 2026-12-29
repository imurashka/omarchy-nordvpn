import QtQuick
import QtQuick.Layouts
import qs.Commons
import qs.Ui

// Where the tabs are, over a page of Settings and over the places for
// auto-connect: its title, the way back, and over the places the one that
// NordVPN has just saved ("Auto-connect to … Poland"), as whole as it fits
// beside the title (Labels.targetNames).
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
      objectName: "pageTitle"
      textFormat: Text.PlainText
      text: panel.strings.t("setting." + (panel.picking ? "autoconnect-place" : panel.settingsPage))
      color: panel.foreground
      font.family: panel.fontFamily
      font.pixelSize: Style.font.body
      font.bold: true
    }
    // The room beside the title: its width never follows the text in it.
    Item {
      Layout.fillWidth: true
      Layout.fillHeight: true
      Layout.leftMargin: Style.spacing.xs

      FitText {
        objectName: "autoConnectPlace"
        width: parent.width
        anchors.verticalCenter: parent.verticalCenter
        horizontalAlignment: Text.AlignRight
        texts: panel.picking ? panel.autoConnectNames : []
        color: panel.accent
        font.family: panel.fontFamily
        font.pixelSize: Style.font.bodySmall
      }
    }
  }

  MouseArea {
    anchors.fill: parent
    hoverEnabled: true
    cursorShape: Qt.PointingHandCursor
    onEntered: panel.pointAt("back")
    // The page behind has a head of its own when it is a page too.
    property bool secondClick: false
    onPressed: secondClick = panel.secondClick()
    onClicked: if (!secondClick) {
      panel.goBack()
      panel.clickSwapped()
    }
  }
}
