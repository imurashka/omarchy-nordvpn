import QtQuick
import QtQuick.Controls
import QtQuick.Layouts
import qs.Commons
import qs.Ui

// A card: a title and a line under it on the shell's control surface (the
// fill and border of its Toggle), with an optional glyph before them, a
// control after them (`trailing`) and a control under them (`below`).
// Every row of Settings and Specialty is one. The look follows the panel's
// cursor: hovering moves the cursor here, and `hasCursor` paints it.
BorderSurface {
  required property var panel
  id: card
  signal clicked()
  signal hovered()
  property string glyph: ""
  property string title: ""
  property string description: ""
  property bool hasCursor: false
  // The connection goes through this card: accent title and selected fill.
  property bool current: false
  property bool pulsing: false
  // A card whose controls take the clicks does nothing on its own.
  property bool clickable: true
  property Component trailing: null
  property Component below: null

  implicitHeight: Math.max(Style.space(54), body.implicitHeight + Style.spacing.huge)
  radius: Style.cornerRadius
  color: current ? panel.selectedFill : Style.controlFill(false, hasCursor, panel.foreground, panel.accent)
  borderSpec: Border.controlSpec(hasCursor ? "hover-cursor" : "normal", panel.foreground, panel.accent)
  Behavior on color { ColorAnimation { duration: Style.duration(100) } }

  // Under the content, so the controls in it take their own clicks.
  MouseArea {
    anchors.fill: parent
    hoverEnabled: true
    cursorShape: card.clickable ? Qt.PointingHandCursor : Qt.ArrowCursor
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
      id: cardGlyph
      visible: card.glyph !== ""
      Layout.preferredWidth: Style.space(24)
      Layout.alignment: Qt.AlignVCenter
      horizontalAlignment: Text.AlignHCenter
      textFormat: Text.PlainText
      text: card.glyph
      color: card.current ? panel.accent : panel.dim
      font.family: panel.fontFamily
      font.pixelSize: Style.font.heading
      SequentialAnimation on opacity {
        running: card.pulsing && !Style.reduceMotion
        loops: Animation.Infinite
        NumberAnimation { to: 0.3; duration: Style.duration(520); easing.type: Easing.InOutQuad }
        NumberAnimation { to: 1.0; duration: Style.duration(520); easing.type: Easing.InOutQuad }
        onRunningChanged: if (!running) cardGlyph.opacity = 1
      }
    }

    ColumnLayout {
      Layout.fillWidth: true
      Layout.alignment: Qt.AlignVCenter
      spacing: Style.spacing.xs

      Text {
        Layout.fillWidth: true
        textFormat: Text.PlainText
        text: card.title
        color: card.current ? panel.accent : panel.foreground
        font.family: panel.fontFamily
        font.pixelSize: Style.font.body
        font.bold: true
        elide: Text.ElideRight
      }
      Text {
        Layout.fillWidth: true
        visible: text !== ""
        textFormat: Text.PlainText
        text: card.description
        color: panel.label
        font.family: panel.fontFamily
        font.pixelSize: Style.font.caption
        wrapMode: Text.WordWrap
      }
      Loader {
        active: card.below !== null
        visible: active
        Layout.topMargin: Style.spacing.xs
        sourceComponent: card.below
      }
    }

    Loader {
      active: card.trailing !== null
      visible: active
      Layout.alignment: Qt.AlignVCenter
      sourceComponent: card.trailing
    }
  }
}
