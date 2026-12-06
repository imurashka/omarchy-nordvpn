import QtQuick
import QtQuick.Layouts
import qs.Commons
import qs.Ui

// Where you are: a big flag, the place and what it is; at the far end,
// pause while connected.
RowLayout {
  required property var panel
  spacing: Style.spacing.xxxl

  Text {
    Layout.alignment: Qt.AlignVCenter
    textFormat: Text.PlainText
    text: panel.place.flag
    color: panel.foreground
    font.family: panel.fontFamily
    font.pixelSize: Style.font.display
  }

  ColumnLayout {
    Layout.fillWidth: true
    Layout.alignment: Qt.AlignVCenter
    spacing: panel.metrics.line

    Text {
      Layout.fillWidth: true
      textFormat: Text.PlainText
      // Set, so a right-to-left language mirrors it to the right; unset, it
      // follows the text, and a Latin name like "Warsaw" stays on the left.
      horizontalAlignment: Text.AlignLeft
      text: String(panel.place.title)
      color: panel.foreground
      font.family: panel.fontFamily
      font.pixelSize: Style.font.display
      font.bold: true
      // "Amsterdam" beside the pause chips shrinks to fit before it elides.
      fontSizeMode: Text.HorizontalFit
      minimumPixelSize: Style.font.title
      elide: Text.ElideRight
    }
    Text {
      Layout.fillWidth: true
      visible: text !== ""
      textFormat: Text.PlainText
      horizontalAlignment: Text.AlignLeft
      text: String(panel.place.caption).toUpperCase()
      color: panel.label
      font.family: panel.fontFamily
      font.pixelSize: Style.font.bodySmall
      font.letterSpacing: 1
      elide: Text.ElideRight
    }
    Text {
      Layout.fillWidth: true
      visible: text !== ""
      textFormat: Text.PlainText
      horizontalAlignment: Text.AlignLeft
      text: String(panel.place.detail || "")
      color: panel.dim
      font.family: panel.fontFamily
      font.pixelSize: Style.font.caption
      elide: Text.ElideRight
    }
  }

  // At the top, so the chips sit beside the name, not under it.
  ColumnLayout {
    visible: panel.showPause
    Layout.alignment: Qt.AlignTop
    spacing: Style.spacing.md

    Text {
      Layout.alignment: Qt.AlignRight
      textFormat: Text.PlainText
      text: panel.strings.t("pause.label").toUpperCase()
      color: panel.label
      font.family: panel.fontFamily
      font.pixelSize: Style.font.caption
      font.letterSpacing: 1
    }
    ButtonGroup {
      Layout.alignment: Qt.AlignRight
      options: panel.pauseOptions
      value: ""
      focusable: false
      foreground: panel.foreground
      fontFamily: panel.fontFamily
      fontSize: Style.font.caption
      cursorIndex: panel.hot("pause") ? panel.pauseIndex : -1
      onHovered: function(index, on) { if (on) panel.pointAt("pause", { pauseIndex: index }) }
      onChanged: function(value) { panel.vpn.pause(value) }
    }
  }
}
