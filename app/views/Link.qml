import QtQuick
import qs.Commons
import qs.Ui

// A page in the browser, as one small line of text.
Text {
  id: link
  required property var panel
  property bool hasCursor: false
  signal clicked()
  signal pointed()
  textFormat: Text.PlainText
  color: linkMouse.containsMouse || hasCursor ? panel.foreground : panel.dim
  font.family: panel.fontFamily
  font.pixelSize: Style.font.caption
  font.underline: true
  CursorSurface {
    z: -1
    anchors.fill: parent
    anchors.leftMargin: -Style.spacing.sm
    anchors.rightMargin: -Style.spacing.sm
    foreground: link.panel.foreground
    hasCursor: link.hasCursor
  }
  MouseArea {
    id: linkMouse
    anchors.fill: parent
    hoverEnabled: true
    cursorShape: Qt.PointingHandCursor
    onEntered: link.pointed()
    onClicked: link.clicked()
  }
}
