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

  // Whether `key` (in reading order) acts on the list or the buttons rather
  // than the caret, so a typo can be fixed: forward with the caret at the
  // end of the query (it opens a country, or walks the buttons), back on an
  // open country or one of its cities (it closes them), or on the buttons
  // while the field is empty.
  function arrowActs(key) {
    if (key === Qt.Key_Right) return cursorPosition === text.length
    if (key !== Qt.Key_Left) return false
    if (panel.area !== "content") return text === ""
    var row = panel.rows[panel.locIndex]
    return !!row && ((row.type === "country" && row.expanded) || (row.type === "city" && row.nested))
  }
  Keys.onPressed: function(event) {
    if (event.key === Qt.Key_Down || event.key === Qt.Key_Up) {
      // Up and down walk the page: the buttons under the map, the tabs, the list.
      if (panel.area === "content") panel.searchStep(event.key === Qt.Key_Down ? 1 : -1)
      else panel.moveCursor(0, event.key === Qt.Key_Down ? 1 : -1)
      event.accepted = true
    } else if (event.key === Qt.Key_Return || event.key === Qt.Key_Enter) {
      // Enter acts on what the cursor shows: a button, or a row (with a
      // query, the first result has it). With no cursor shown, nothing.
      if (panel.cursorActive) {
        if (panel.area === "content") panel.chooseRow(panel.rows[panel.locIndex])
        else panel.activateCursor()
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
    } else if (panel.cursorActive && arrowActs(Util.readingKey(event))) {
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
