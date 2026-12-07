import QtQuick
import QtQuick.Layouts
import qs.Commons
import qs.Ui

// A list row with a switch or buttons after its text. Buttons can move
// to a second slot when they do not fit beside the text.
CursorSurface {
  id: setting
  required property var panel
  required property string glyph
  required property string title
  property string description: ""
  required property Component trailing
  property bool clickable: false
  signal clicked()
  signal hovered()

  readonly property bool stacked: !clickable
    && (Math.max(titleText.implicitWidth, descriptionText.implicitWidth) + controlSpace
      > width - panel.metrics.inset - panel.metrics.row - lead.Layout.preferredWidth - row.spacing
      || control.implicitHeight > panel.metrics.rowHeight)
  readonly property real controlSpace: control.implicitWidth + panel.metrics.row

  foreground: panel.foreground
  implicitHeight: stacked ? 2 * panel.metrics.rowHeight + panel.metrics.row : panel.metrics.rowHeight

  MouseArea {
    anchors.fill: parent
    hoverEnabled: true
    cursorShape: setting.clickable ? Qt.PointingHandCursor : Qt.ArrowCursor
    onEntered: setting.hovered()
    onClicked: if (setting.clickable) setting.clicked()
  }

  Item {
    width: parent.width
    height: panel.metrics.rowHeight

    RowLayout {
      id: row
      anchors.left: parent.left
      anchors.right: parent.right
      anchors.verticalCenter: parent.verticalCenter
      anchors.leftMargin: panel.metrics.inset
      anchors.rightMargin: panel.metrics.row + (setting.stacked ? 0 : setting.controlSpace)
      spacing: Style.spacing.xl

      Text {
        id: lead
        Layout.preferredWidth: Style.space(28)
        Layout.alignment: Qt.AlignVCenter
        horizontalAlignment: Text.AlignHCenter
        textFormat: Text.PlainText
        text: setting.glyph
        color: panel.dim
        font.family: panel.fontFamily
        font.pixelSize: Style.font.heading
      }

      ColumnLayout {
        Layout.fillWidth: true
        spacing: Style.spacing.hairline
        Text {
          id: titleText
          objectName: "rowTitle"
          Layout.fillWidth: true
          textFormat: Text.PlainText
          horizontalAlignment: Text.AlignLeft
          text: setting.title
          color: panel.foreground
          font.family: panel.fontFamily
          font.pixelSize: Style.font.body
          clip: true
        }
        Text {
          id: descriptionText
          objectName: "settingDescription"
          Layout.fillWidth: true
          visible: text !== ""
          textFormat: Text.PlainText
          horizontalAlignment: Text.AlignLeft
          text: setting.description
          color: panel.dim
          font.family: panel.fontFamily
          font.pixelSize: Style.font.caption
          // Keep long translated descriptions and subscriptions on one line.
          fontSizeMode: Text.HorizontalFit
          minimumPixelSize: Math.max(1, Style.font.caption - Style.space(2))
          clip: true
        }
      }
    }
  }

  Loader {
    id: control
    anchors.right: parent.right
    anchors.rightMargin: panel.metrics.row
    anchors.verticalCenter: parent.verticalCenter
    anchors.verticalCenterOffset: setting.stacked ? (panel.metrics.rowHeight + panel.metrics.row) / 2 : 0
    sourceComponent: setting.trailing
  }
}
