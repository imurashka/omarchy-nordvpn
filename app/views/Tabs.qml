import QtQuick
import QtQuick.Layouts
import qs.Commons
import qs.Ui

// The tabs, sharing the row: flat, the one on show underlined in the accent
// over a hairline across the row. Filled and bordered tabs (the kit's
// ButtonGroup, then three Buttons) read as more buttons and were turned
// down in #34 and #46.
Item {
  id: tabs
  required property var panel
  implicitHeight: strip.implicitHeight

  PanelSeparator { anchors.bottom: parent.bottom; foreground: panel.foreground; strength: 0.18 }

  GridLayout {
    id: strip
    width: parent.width
    columns: panel.tabOptions.length
    uniformCellWidths: true
    columnSpacing: 0

    Repeater {
      model: panel.tabOptions
      CursorSurface {
        id: tab
        required property var modelData
        readonly property bool open: modelData.value === panel.view
        Layout.fillWidth: true
        implicitHeight: body.implicitHeight + 2 * Style.spacing.lg
        hasCursor: panel.hot("tabs") && open
        foreground: panel.foreground
        radius: 0
        color: hasCursor ? fill : "transparent"
        borderSpec: Border.none()

        Row {
          id: body
          anchors.centerIn: parent
          spacing: Style.spacing.md
          opacity: tab.open ? 1 : 0.55
          Text {
            anchors.verticalCenter: parent.verticalCenter
            textFormat: Text.PlainText
            text: tab.modelData.icon
            color: tab.open ? panel.accent : panel.foreground
            font.family: panel.fontFamily
            font.pixelSize: Style.font.body
          }
          Text {
            anchors.verticalCenter: parent.verticalCenter
            textFormat: Text.PlainText
            text: tab.modelData.label
            objectName: "tabLabel"
            color: panel.foreground
            font.family: panel.fontFamily
            font.pixelSize: Style.font.bodySmall
            font.bold: tab.open
          }
        }
        Rectangle {
          anchors.bottom: parent.bottom
          anchors.horizontalCenter: parent.horizontalCenter
          width: parent.width - 2 * Style.spacing.lg
          height: Style.space(2)
          radius: height / 2
          color: panel.accent
          visible: tab.open
        }
        MouseArea {
          anchors.fill: parent
          hoverEnabled: true
          cursorShape: Qt.PointingHandCursor
          onEntered: panel.pointAt("tabs")
          property bool secondClick: false
          onPressed: secondClick = panel.secondClick()
          onClicked: if (!secondClick) panel.setView(tab.modelData.value)
        }
      }
    }
  }
}
