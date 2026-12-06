import QtQuick
import QtQuick.Layouts
import qs.Commons
import qs.Ui

// Under the map, one line: what the place in the hero is (the country, the
// server, the address) and, at the far end, pause while connected.
RowLayout {
  required property var panel
  spacing: Style.spacing.lg

  Text {
    Layout.fillWidth: true
    Layout.alignment: Qt.AlignVCenter
    textFormat: Text.PlainText
    text: [String(panel.place.caption || ""), String(panel.place.detail || "")].filter(function(s) { return s !== "" }).join(" · ")
    color: panel.label
    font.family: panel.fontFamily
    font.pixelSize: Style.font.caption
    elide: Text.ElideRight
  }

  Text {
    visible: panel.showPause
    Layout.alignment: Qt.AlignVCenter
    textFormat: Text.PlainText
    text: panel.strings.t("pause.label").toUpperCase()
    color: panel.label
    font.family: panel.fontFamily
    font.pixelSize: Style.font.caption
    font.letterSpacing: 1
  }
  ButtonGroup {
    visible: panel.showPause
    Layout.alignment: Qt.AlignVCenter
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
