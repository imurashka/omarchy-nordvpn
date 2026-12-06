import QtQuick
import QtQuick.Controls
import QtQuick.Layouts
import qs.Commons
import qs.Ui

// The Locations tab: a search field over every country and city.
ColumnLayout {
  id: view
  required property var panel
  readonly property Item searchField: search
  readonly property Item list: locationList
  spacing: panel.metrics.group

  TextField {
    id: search
    Layout.fillWidth: true
    foreground: panel.foreground
    placeholderText: panel.strings.t("search.placeholder")
    onTextChanged: panel.query = text
    Keys.onPressed: function(event) {
      if (event.key === Qt.Key_Down || event.key === Qt.Key_Up) {
        panel.searchStep(event.key === Qt.Key_Down ? 1 : -1)
        event.accepted = true
      } else if (event.key === Qt.Key_Return || event.key === Qt.Key_Enter) {
        if (!panel.cursorActive) panel.searchStep(0)
        panel.chooseRow(panel.rows[panel.locIndex])
        event.accepted = true
      } else if (event.key === Qt.Key_Escape) {
        if (text !== "") text = ""
        else panel.close()
        event.accepted = true
      } else if (panel.cursorActive && (Util.readingKey(event) === Qt.Key_Right || Util.readingKey(event) === Qt.Key_Left)) {
        // On the list, not the text: open or close a country's cities.
        panel.moveCursor(Util.readingKey(event) === Qt.Key_Right ? 1 : -1, 0)
        event.accepted = true
      } else if (event.key === Qt.Key_Tab || event.key === Qt.Key_Backtab) {
        panel.switchPanel(event.key === Qt.Key_Backtab ? -1 : 1)
        event.accepted = true
      } else if ((event.modifiers & Qt.ControlModifier) && event.key === Qt.Key_S) {
        panel.favoriteCursor()
        event.accepted = true
      } else if ((event.modifiers & Qt.ShiftModifier) && event.key === Qt.Key_Delete && panel.cursorActive) {
        // A browser's address bar drops a suggestion the same way.
        panel.forgetCursor()
        event.accepted = true
      }
    }
  }

  Text {
    Layout.fillWidth: true
    visible: panel.query.trim() !== "" && panel.rows.length === 0
    textFormat: Text.PlainText
    text: panel.strings.t("search.none")
    color: panel.dim
    font.family: panel.fontFamily
    font.pixelSize: Style.font.bodySmall
    horizontalAlignment: Text.AlignHCenter
  }

  Text {
    Layout.fillWidth: true
    visible: panel.query.trim() === "" && panel.vpn.catalog.length === 0
    textFormat: Text.PlainText
    text: panel.vpn.catalogLoading ? panel.strings.t("catalog.loading") : panel.strings.t("catalog.empty")
    color: panel.dim
    font.family: panel.fontFamily
    font.pixelSize: Style.font.bodySmall
    horizontalAlignment: Text.AlignHCenter
  }

  ScrollList {
    panel: view.panel
    id: locationList
    Layout.fillWidth: true
    Layout.fillHeight: true
    spacing: panel.metrics.row
    model: panel.rows
    delegate: LocationRow {
      panel: view.panel
      required property var modelData
      required property int index
      width: ListView.view.contentWidth
      row: modelData
      rowIndex: index
    }
  }
}
