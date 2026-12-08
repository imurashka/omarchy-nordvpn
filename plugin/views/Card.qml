import QtQuick
import QtQuick.Layouts
import qs.Commons
import qs.Ui

// Setup and sign-in cards grow to fit their text. The glyph pulses while
// `pulsing` (the sign-in waits for the browser).
BorderSurface {
  required property var panel
  id: card
  signal clicked()
  signal hovered()
  property string glyph: ""
  property string title: ""
  property string description: ""
  property bool hasCursor: false
  property bool pulsing: false

  implicitHeight: Math.max(Style.space(54), body.implicitHeight + Style.spacing.huge)
  radius: Style.cornerRadius
  color: Style.controlFill(false, hasCursor, panel.foreground, panel.accent)
  borderSpec: Border.controlSpec(hasCursor ? "hover-cursor" : "normal", panel.foreground, panel.accent)
  Behavior on color { ColorAnimation { duration: Style.duration(100) } }

  MouseArea {
    anchors.fill: parent
    hoverEnabled: true
    cursorShape: Qt.PointingHandCursor
    onEntered: card.hovered()
    onClicked: card.clicked()
  }

  RowLayout {
    id: body
    anchors.left: parent.left
    anchors.right: parent.right
    anchors.verticalCenter: parent.verticalCenter
    anchors.leftMargin: card.borderLeft + panel.metrics.inset
    anchors.rightMargin: card.borderRight + panel.metrics.inset
    spacing: panel.metrics.inset

    Text {
      id: glyphText
      visible: card.glyph !== ""
      Layout.preferredWidth: Style.space(24)
      Layout.alignment: Qt.AlignVCenter
      horizontalAlignment: Text.AlignHCenter
      textFormat: Text.PlainText
      text: card.glyph
      color: panel.dim
      font.family: panel.fontFamily
      font.pixelSize: Style.font.heading
      Pulse { target: glyphText; pulsing: card.pulsing }
    }

    ColumnLayout {
      Layout.fillWidth: true
      Layout.alignment: Qt.AlignVCenter
      spacing: Style.spacing.xs

      Text {
        Layout.fillWidth: true
        textFormat: Text.PlainText
        horizontalAlignment: Text.AlignLeft
        text: card.title
        color: panel.foreground
        font.family: panel.fontFamily
        font.pixelSize: Style.font.body
        font.bold: true
      }
      Text {
        Layout.fillWidth: true
        visible: text !== ""
        textFormat: Text.PlainText
        horizontalAlignment: Text.AlignLeft
        text: card.description
        color: panel.label
        font.family: panel.fontFamily
        font.pixelSize: Style.font.caption
        wrapMode: Text.WordWrap
      }
    }
  }
}
