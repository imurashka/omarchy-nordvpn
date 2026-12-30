import QtQuick
import QtQuick.Layouts
import qs.Commons
import qs.Ui
import "../logic/Cursor.js" as Cursor

// What went wrong, or what a change still needs (Labels.notice), over the map,
// which goes dark behind it. So the panel keeps its height whatever NordVPN has
// to say, and the head goes on saying where you are.
ColumnLayout {
  id: notice
  required property var panel
  readonly property var said: panel.notice
  readonly property color tone: said && said.urgent ? panel.urgent : panel.accent
  visible: said !== null
  spacing: Style.spacing.xs

  RowLayout {
    Layout.fillWidth: true
    spacing: Style.spacing.sm
    Text {
      textFormat: Text.PlainText
      text: notice.said && notice.said.urgent ? "\u{F0028}" : "\u{F02FD}"
      color: notice.tone
      font.family: panel.fontFamily
      font.pixelSize: Style.font.body
    }
    Text {
      objectName: "noticeTitle"
      Layout.fillWidth: true
      textFormat: Text.PlainText
      horizontalAlignment: Text.AlignLeft
      text: notice.said ? notice.said.title : ""
      color: notice.tone
      font.family: panel.fontFamily
      font.pixelSize: Style.font.body
      font.bold: true
      elide: Text.ElideRight
    }
    // Esc does the same (Panel.stepOut).
    PanelActionButton {
      objectName: "noticeClose"
      bordered: true
      iconText: "\u{F0156}"
      foreground: panel.foreground
      fontFamily: panel.fontFamily
      onClicked: panel.closeNotice()
    }
  }

  Text {
    objectName: "noticeText"
    Layout.fillWidth: true
    textFormat: Text.PlainText
    horizontalAlignment: Text.AlignLeft
    text: notice.said ? notice.said.text : ""
    color: panel.foreground
    font.family: panel.fontFamily
    font.pixelSize: Style.font.bodySmall
    wrapMode: Text.WordWrap
    // NordVPN's longest reason takes five.
    maximumLineCount: 6
    elide: Text.ElideRight
  }

  // Reached with Up from the buttons under the map, too.
  Link {
    objectName: "errorPage"
    Layout.topMargin: Style.spacing.xs
    panel: notice.panel
    color: panel.foreground
    font.pixelSize: Style.font.bodySmall
    visible: notice.panel.errorPage !== null
    text: visible ? panel.tr.t(panel.errorPage.label) : ""
    hasCursor: panel.hot("main") && panel.mainIndex === Cursor.PAGE
    onPointed: panel.gate.hover("main", { mainIndex: Cursor.PAGE })
    onClicked: panel.openPage(panel.errorPage.url)
  }
}
