import QtQuick
import QtQuick.Controls
import QtQuick.Layouts
import qs.Commons
import qs.Ui

// Where you are: a big flag, the place and what it is; at the far end,
// pause (or resume while paused).
RowLayout {
  required property var panel
  spacing: Style.spacing.xxxl

  Text {
    Layout.alignment: Qt.AlignVCenter
    textFormat: Text.PlainText
    text: panel.place.flag
    color: panel.foreground
    font.family: panel.fontFamily
    // A flag reads as a picture, so it goes past the type scale.
    font.pixelSize: 42
  }

  ColumnLayout {
    Layout.fillWidth: true
    Layout.alignment: Qt.AlignVCenter
    spacing: panel.metrics.line

    Text {
      Layout.fillWidth: true
      textFormat: Text.PlainText
      text: String(panel.place.title)
      color: panel.foreground
      font.family: panel.fontFamily
      font.pixelSize: Style.font.displayLarge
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
      text: String(panel.place.detail || "")
      color: panel.dim
      font.family: panel.fontFamily
      font.pixelSize: Style.font.caption
      elide: Text.ElideRight
    }
  }

  ColumnLayout {
    visible: panel.showPause
    Layout.alignment: Qt.AlignVCenter
    spacing: Style.spacing.md

    Text {
      Layout.alignment: Qt.AlignRight
      textFormat: Text.PlainText
      text: (panel.vpn.paused ? panel.strings.t("pause.pausedLabel") : panel.strings.t("pause.label")).toUpperCase()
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
      onChanged: function(value) { panel.choosePause(value) }
    }
  }
}
