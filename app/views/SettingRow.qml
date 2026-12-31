import QtQuick
import QtQuick.Layouts
import qs.Commons
import qs.Ui

// A list row with a switch or buttons after its text. Buttons can move
// to a second slot when they do not fit beside the text; a field is always there.
CursorSurface {
  id: setting
  required property var panel
  required property string glyph
  required property string title
  property string description: ""
  // Shorter ways to say it, for when it does not fit.
  property var shorter: []
  required property Component trailing
  property bool clickable: false
  // Its control can be pressed now.
  property bool usable: true
  // The whole row cannot be pressed now, not its control alone.
  property bool off: false
  // The control stands under the text, whatever the text is now.
  property bool below: false
  // What the user should know before using the control, in whole sentences
  // under it. It has one more slot of the list, room for three lines.
  property string note: ""
  // The description says what is wrong.
  property bool wrong: false
  readonly property Item controlItem: control.item
  signal clicked()
  signal hovered()

  readonly property bool stacked: below || !clickable
    && (words.implicitWidth + controlSpace
      > width - 2 * panel.metrics.listRowInset - lead.Layout.preferredWidth - row.spacing
      || control.implicitHeight > panel.metrics.rowHeight)
  readonly property real controlSpace: control.width + panel.metrics.group

  foreground: panel.foreground
  readonly property real noteSpace: note === "" ? 0 : Math.max(panel.metrics.row + panel.metrics.rowHeight, noteText.implicitHeight)
  implicitHeight: (stacked ? 2 * panel.metrics.rowHeight + panel.metrics.row : panel.metrics.rowHeight) + noteSpace

  MouseArea {
    anchors.fill: parent
    hoverEnabled: true
    cursorShape: setting.clickable && setting.usable ? Qt.PointingHandCursor : Qt.ArrowCursor
    onEntered: setting.hovered()
    onPositionChanged: setting.hovered()
    onClicked: if (setting.clickable) setting.clicked()
  }

  Item {
    anchors.left: parent.left
    anchors.right: setting.stacked ? parent.right : control.left
    anchors.leftMargin: panel.metrics.listRowInset
    anchors.rightMargin: setting.stacked ? panel.metrics.listRowInset : panel.metrics.group
    height: panel.metrics.rowHeight
    opacity: setting.off ? panel.metrics.offOpacity : 1

    RowLayout {
      id: row
      anchors.left: parent.left
      anchors.right: parent.right
      anchors.verticalCenter: parent.verticalCenter
      spacing: panel.metrics.group

      ListRowGlyph {
        id: lead
        panel: setting.panel
        columnWidth: panel.metrics.settingGlyphSlot
        text: setting.glyph
        color: panel.dim
        pixelSize: Style.font.heading
      }

      RowText {
        id: words
        panel: setting.panel
        Layout.fillWidth: true
        title: setting.title
        lines: [setting.description].concat(setting.shorter)
        lineColor: setting.wrong ? panel.urgent : panel.dim
      }
    }
  }

  Loader {
    id: control
    objectName: "settingControl"
    anchors.right: parent.right
    anchors.rightMargin: panel.metrics.listRowInset
    anchors.verticalCenter: parent.verticalCenter
    // A field stands at the top of the second slot, so a note has what is left. In whole
    // pixels, as the anchor rounds the two halves: between two the rules are blurred.
    anchors.verticalCenterOffset: setting.below ? panel.metrics.rowHeight + panel.metrics.row + Math.ceil(height / 2) - Math.ceil(setting.height / 2)
      : setting.stacked ? Math.floor((panel.metrics.rowHeight + panel.metrics.row) / 2) : 0
    sourceComponent: setting.trailing
  }

  PlainText {
    id: noteText
    panel: setting.panel
    objectName: "settingNote"
    visible: text !== ""
    anchors.left: parent.left
    anchors.right: parent.right
    anchors.bottom: parent.bottom
    anchors.leftMargin: panel.metrics.listRowInset
    anchors.rightMargin: panel.metrics.listRowInset
    anchors.bottomMargin: (setting.height - control.y - control.height - height) / 2
    wrapMode: Text.WordWrap
    text: setting.note
    color: panel.dim
    font.pixelSize: Style.font.caption
  }
}
