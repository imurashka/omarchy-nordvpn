import QtQuick
import QtQuick.Layouts
import qs.Commons
import "../logic/Hints.js" as Hints

// Under everything: the keys that work now (Hints.js), one line of one height.
Text {
  id: hints
  required property var panel
  Layout.preferredHeight: sample.implicitHeight
  objectName: "keyHints"
  textFormat: Text.PlainText
  text: Hints.line({
    view: panel.view,
    page: panel.settingsPage,
    searching: panel.searching,
    area: panel.cursorActive ? panel.area : "",
    pointed: panel.gate.leads,
    row: panel.rows[panel.locIndex],
    setting: panel.settingIds[panel.settingIndex],
    rightToLeft: I18n.rightToLeft
  }, panel.tr)
  color: panel.dim
  font.family: panel.fontFamily
  font.pixelSize: Style.font.caption
  horizontalAlignment: Text.AlignHCenter
  verticalAlignment: Text.AlignVCenter
  clip: true

  Text {
    id: sample
    visible: false
    textFormat: Text.PlainText
    font: hints.font
    text: Hints.all(panel.tr)
  }
}
