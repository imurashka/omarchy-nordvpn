import QtQuick
import qs.Commons
import qs.Ui

// The search over every tab, above the tabs. A query hides the tabs and
// lists places, specialty servers and single servers (Rows.searchRows), and only
// places while one for auto-connect is chosen.
TextField {
  id: search
  required property var panel
  foreground: panel.foreground
  placeholderText: panel.strings.t(panel.picking ? "search.placeholderPlaces" : "search.placeholder")
  // More than any name has. The shell stood still for seconds while the panel
  // searched for a whole page of pasted text.
  maximumLength: 100
  // Qt aligns an empty field and a Latin text to the left also from right to left;
  // said here, the mirroring turns it.
  horizontalAlignment: TextInput.AlignLeft
  onTextChanged: panel.query = text
  trailingPadding: clear.visible ? clear.width + 2 * clear.gap : 0

  // Esc for the mouse: a search hides the tabs, and this brings them back.
  PanelActionButton {
    id: clear
    objectName: "searchClear"
    readonly property real gap: (search.height - height) / 2
    anchors.right: parent.right
    anchors.rightMargin: gap
    anchors.verticalCenter: parent.verticalCenter
    visible: search.text !== ""
    iconText: "\u{F0156}"
    foreground: search.panel.dim
    hoverColor: search.panel.foreground
    fontFamily: search.panel.fontFamily
    onClicked: search.panel.endSearch()
  }

  // Whether `key` (in reading order) acts on the list or the buttons rather
  // than the caret, so a typo can be fixed: forward with the caret at the
  // end of the query (it opens a country, or walks the buttons), back on an
  // open country or group or a row under it (it closes them), or on the
  // buttons while the field is empty.
  function arrowActs(key) {
    if (key === Qt.Key_Right) return cursorPosition === text.length
    if (key !== Qt.Key_Left) return false
    if (panel.area !== "content" || !panel.listView) return text === ""
    var row = panel.rows[panel.locIndex]
    return !!row && (row.expanded === true || row.depth > 0)
  }
  Keys.onPressed: function(event) {
    if (event.key === Qt.Key_Down || event.key === Qt.Key_Up) {
      // Up and down walk the page: the buttons under the map, the tabs, the list.
      if (panel.area === "content" && panel.listView) panel.searchStep(event.key === Qt.Key_Down ? 1 : -1)
      else panel.moveCursor(0, event.key === Qt.Key_Down ? 1 : -1)
      event.accepted = true
    } else if (event.key === Qt.Key_Return || event.key === Qt.Key_Enter) {
      // Enter acts on what the cursor shows: a button, or a row (with a
      // query, the first result has it). With no cursor shown, nothing.
      if (!event.isAutoRepeat) panel.activateCursor()
      event.accepted = true
    } else if (event.key === Qt.Key_Escape) {
      if (text !== "" && !panel.pauseOpen) panel.endSearch()
      else panel.stepOut()
      event.accepted = true
    } else if (event.key === Qt.Key_Delete && text === "" && panel.cursorActive) {
      if (!event.isAutoRepeat) panel.removeCursor()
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
    } else if (panel.tabKey(event)) event.accepted = true
  }
}
