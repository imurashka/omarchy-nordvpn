import QtQuick
import QtQuick.Layouts
import qs.Commons
import qs.Ui

// A card: a title and a line under it on the shell's control surface (the
// fill and border of its Toggle), with an optional glyph and control.
// Settings cards use one slot, or two if the control needs its own line.
// Setup and sign-in cards grow to fit their text.
Item {
  required property var panel
  id: card
  signal clicked()
  signal hovered()
  property string glyph: ""
  property string title: ""
  property string description: ""
  property bool hasCursor: false
  // A card whose controls take the clicks does nothing on its own.
  property bool clickable: true
  property Component trailing: null
  property real slotHeight: 0
  property bool allowStacking: false
  readonly property bool stacked: allowStacking && control.active
    && (Math.max(titleText.implicitWidth, descriptionText.implicitWidth) + body.columnSpacing + control.implicitWidth > body.width
      || Math.max(copy.implicitHeight, control.implicitHeight) + 2 * Style.spacing.xxs > slotHeight)

  implicitHeight: slotHeight > 0 ? (stacked ? 2 * slotHeight + panel.metrics.row : slotHeight)
    : Math.max(Style.space(54), body.implicitHeight + Style.spacing.huge)
  BorderSurface {
    id: surface
    anchors.fill: parent
    // Keep the bottom border inside the slot even when the scroll clip
    // falls between two pixels.
    anchors.bottomMargin: card.slotHeight > 0 ? Style.spacing.hairline : 0
    radius: Style.cornerRadius
    color: Style.controlFill(false, card.hasCursor, panel.foreground, panel.accent)
    borderSpec: Border.controlSpec(card.hasCursor ? "hover-cursor" : "normal", panel.foreground, panel.accent)
    Behavior on color { ColorAnimation { duration: Style.duration(100) } }
  }

  // Under the content, so the controls in it take their own clicks.
  MouseArea {
    anchors.fill: parent
    hoverEnabled: true
    cursorShape: card.clickable ? Qt.PointingHandCursor : Qt.ArrowCursor
    onEntered: card.hovered()
    onClicked: card.clicked()
  }

  GridLayout {
    id: body
    anchors.left: parent.left
    anchors.right: parent.right
    anchors.verticalCenter: surface.verticalCenter
    anchors.leftMargin: surface.borderLeft + panel.metrics.inset
    anchors.rightMargin: surface.borderRight + panel.metrics.inset
    columnSpacing: panel.metrics.inset
    rowSpacing: Style.spacing.xs

    Text {
      visible: card.glyph !== ""
      Layout.row: 0
      Layout.column: 0
      Layout.preferredWidth: Style.space(24)
      Layout.alignment: Qt.AlignVCenter
      horizontalAlignment: Text.AlignHCenter
      textFormat: Text.PlainText
      text: card.glyph
      color: panel.dim
      font.family: panel.fontFamily
      font.pixelSize: Style.font.heading
    }

    ColumnLayout {
      id: copy
      Layout.row: 0
      Layout.column: 1
      Layout.columnSpan: card.stacked ? 2 : 1
      Layout.fillWidth: true
      Layout.alignment: Qt.AlignVCenter
      spacing: Style.spacing.xs

      Text {
        id: titleText
        Layout.fillWidth: true
        textFormat: Text.PlainText
        horizontalAlignment: Text.AlignLeft
        text: card.title
        color: panel.foreground
        font.family: panel.fontFamily
        font.pixelSize: Style.font.body
        font.bold: true
        elide: Text.ElideRight
      }
      Text {
        id: descriptionText
        objectName: card.slotHeight > 0 ? "settingDescription" : ""
        Layout.fillWidth: true
        visible: text !== ""
        textFormat: Text.PlainText
        horizontalAlignment: Text.AlignLeft
        text: card.description
        color: panel.label
        font.family: panel.fontFamily
        font.pixelSize: Style.font.caption
        wrapMode: card.slotHeight > 0 ? Text.NoWrap : Text.WordWrap
        clip: card.slotHeight > 0
      }
    }

    Loader {
      id: control
      active: card.trailing !== null
      visible: active
      Layout.row: card.stacked ? 1 : 0
      Layout.column: card.stacked ? 1 : 2
      Layout.columnSpan: card.stacked ? 2 : 1
      Layout.alignment: Qt.AlignVCenter
      sourceComponent: card.trailing
    }
  }
}
