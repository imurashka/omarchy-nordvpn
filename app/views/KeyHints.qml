import QtQuick
import QtQuick.Layouts
import qs.Commons
import "../logic/Hints.js" as Hints

// Under everything: the keys that work now (Hints.js), one line of one height.
PlainText {
  id: hints
  Layout.preferredHeight: sample.implicitHeight
  objectName: "keyHints"
  text: Hints.line({
    view: panel.view,
    page: panel.settingsPage,
    searching: panel.searching,
    missed: panel.searchMissed,
    area: panel.cursorActive ? panel.area : "",
    pointed: panel.gate.leads,
    row: panel.rows[panel.locIndex],
    setting: panel.settingIds[panel.settingIndex],
    rightToLeft: I18n.rightToLeft
  }, panel.tr)
  color: panel.dim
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
