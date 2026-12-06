import QtQuick
import qs.Commons
import qs.Ui

// The search over every tab, above the tabs. A query hides the tabs and
// lists places and specialty servers (Rows.searchRows).
TextField {
  id: search
  required property var panel
  foreground: panel.foreground
  placeholderText: panel.strings.t("search.placeholder")
  onTextChanged: panel.query = text
  Keys.onPressed: function(event) {
    if (event.key === Qt.Key_Down || event.key === Qt.Key_Up) {
      // Up and down walk the page: the buttons under the map, the tabs, the list.
      if (panel.area === "content") panel.searchStep(event.key === Qt.Key_Down ? 1 : -1)
      else panel.moveCursor(0, event.key === Qt.Key_Down ? 1 : -1)
      event.accepted = true
    } else if (event.key === Qt.Key_Return || event.key === Qt.Key_Enter) {
      // The cursor may be up on the buttons under the map.
      if (panel.area !== "content") {
        panel.cursorActive = true
        panel.activateCursor()
      } else {
        if (!panel.cursorActive) panel.searchStep(0)
        panel.chooseRow(panel.rows[panel.locIndex])
      }
      event.accepted = true
    } else if (event.key === Qt.Key_Escape) {
      if (panel.pauseOpen) panel.pauseOpen = false
      else if (text !== "") text = ""
      else panel.close()
      event.accepted = true
    } else if (event.key === Qt.Key_Delete && text === "" && panel.cursorActive) {
      panel.removeCursor()
      event.accepted = true
    } else if (panel.cursorActive && (Util.readingKey(event) === Qt.Key_Right || Util.readingKey(event) === Qt.Key_Left)) {
      // On the list or the buttons, not the text: a country's cities, or the next button.
      panel.moveCursor(Util.readingKey(event) === Qt.Key_Right ? 1 : -1, 0)
      event.accepted = true
    } else if (event.key === Qt.Key_Tab || event.key === Qt.Key_Backtab) {
      panel.switchPanel(event.key === Qt.Key_Backtab ? -1 : 1)
      event.accepted = true
    } else if ((event.modifiers & Qt.ControlModifier) && event.key === Qt.Key_S) {
      panel.favoriteCursor()
      event.accepted = true
    }
  }
}
