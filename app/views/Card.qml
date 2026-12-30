import QtQuick
import QtQuick.Layouts
import qs.Commons
import qs.Ui

// Setup and sign-in cards grow to fit their text. The glyph pulses while
// `pulsing` (the sign-in waits for the browser).
CursorSurface {
  id: card
  required property var panel
  signal clicked()
  signal hovered()
  property string glyph: ""
  property string title: ""
  property string description: ""
  property bool pulsing: false

  implicitHeight: Math.max(Style.space(54), body.implicitHeight + Style.spacing.huge)
  bordered: true
  foreground: panel.foreground
  color: Style.controlFill(false, hasCursor, panel.foreground, panel.accent)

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
    spacing: panel.metrics.group

    // The glyph column of the Settings rows.
    ListRowGlyph {
      id: glyphText
      panel: card.panel
      columnWidth: panel.metrics.settingGlyphSlot
      text: card.glyph
      color: panel.dim
      pixelSize: Style.font.heading
      Pulse { target: glyphText; pulsing: panel.opened && card.pulsing }
    }

    ColumnLayout {
      Layout.fillWidth: true
      Layout.alignment: Qt.AlignVCenter
      spacing: Style.spacing.xs

      PlainText {
        panel: card.panel
        Layout.fillWidth: true
        text: card.title
        font.pixelSize: Style.font.body
        font.bold: true
      }
      PlainText {
        panel: card.panel
        Layout.fillWidth: true
        visible: text !== ""
        text: card.description
        color: panel.dim
        font.pixelSize: Style.font.caption
        wrapMode: Text.WordWrap
      }
    }
  }
}
