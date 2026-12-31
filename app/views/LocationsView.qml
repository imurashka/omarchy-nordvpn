import QtQuick
import QtQuick.Layouts
import qs.Commons
import qs.Commons as Commons
import qs.Ui
import "../logic/Rows.js" as Rows

// The list of the Favorites, Locations and Specialty tabs, of a search, and of
// the places for auto-connect.
ColumnLayout {
  id: view
  required property var panel
  readonly property Item list: locationList
  // How high it is in a search, on a screen with room for the whole panel.
  required property real searchHeight
  // A screen too short for the whole panel.
  required property bool tight
  // How much of `room` the whole rows take. On a short screen a title with nothing under it stays out.
  function whole(room) {
    var count = locationList.at(room + locationList.spacing)
    if (tight && count < locationList.count && Rows.isTitle(locationList.rows[count - 1])) count--
    return locationList.rowY(count) - locationList.spacing
  }
  // Why there is nothing, or not all of it: a search with no result, no server
  // list yet, or no saved place and how to get one.
  readonly property string message: {
    if (panel.searching) return panel.searchMissed ? panel.searchNone() : ""
    if (panel.vpn.catalog.length === 0 || (panel.view === "favorites" && panel.placesWaiting))
      return panel.strings.t(panel.vpn.catalogLoading ? "catalog.loading" : "catalog.empty")
    return panel.view === "favorites" && !panel.hasPlaces ? panel.strings.t("favorites.empty") : ""
  }

  ScrollList {
    panel: view.panel
    id: locationList
    Layout.fillWidth: true
    Layout.fillHeight: true
    // In a search one more row takes the place of the tabs. They are a little lower
    // than a row, so the gaps share what is missing. A short screen has the same gaps.
    spacing: view.tight || (panel.searching && !panel.picking) ? Math.floor((view.searchHeight - (panel.metrics.slots + 1) * panel.metrics.rowHeight) / panel.metrics.slots) : panel.metrics.row
    // Those of the panel, which gives them with `take`.
    property var rows: []
    model: rows
    Component.onCompleted: take(panel.rows, null)

    // Every row is as high as the others, but for the title of the recent places on a
    // short screen: the empty room over it goes to one more place.
    readonly property int slot: panel.metrics.rowHeight + spacing
    readonly property int lowTitle: view.tight ? rows.findIndex(function(row) { return Rows.isTitle(row) && row.label === "recent" }) : -1
    readonly property int saved: panel.metrics.rowHeight - panel.metrics.lowTitleHeight
    // Else the list guesses where the rows are that it has not made yet.
    cacheBuffer: lowTitle === -1 ? 320 : 4000
    // Where a row starts, and which one is there.
    function rowY(index) { return index * slot - (lowTitle !== -1 && index > lowTitle ? saved : 0) }
    function at(y) {
      if (lowTitle !== -1) y = y >= rowY(lowTitle + 1) ? y + saved : Math.min(y, rowY(lowTitle))
      return Math.floor(y / slot)
    }
    // The row a page down (1) or up (-1) from this one.
    function pageFrom(index, dy) { return at(rowY(index) + dy * (height + spacing)) }
    readonly property real scrolled: contentY - originY
    // An open row stays at the top while the rows under it scroll by, so it is
    // clear what they belong to, and one press closes it: a server group can
    // have 150 countries.
    readonly property int topIndex: Math.max(0, at(scrolled))
    readonly property int nextIndex: at(scrolled + slot / 2) + 1
    readonly property int headIndex: Rows.headIndex(rows, topIndex, nextIndex)
    readonly property bool headKept: headIndex !== -1 && scrolled > rowY(headIndex)

    // Takes new rows, which put a list at its top. The same list stays scrolled as it
    // was, and the row at `anchor.from`, now at `anchor.to`, stays where it is on the
    // screen. Another list has no anchor (null).
    function take(next, anchor) {
      var y = scrolled, from = anchor ? rowY(anchor.from) : 0
      rows = next
      if (!anchor || y <= 0) {
        positionViewAtBeginning()
        return
      }
      contentY = originY + Math.max(0, Math.min(y + rowY(anchor.to) - from, contentHeight - height))
      showRow(anchor.to)
    }

    // Scrolls just enough to show a whole row, not under the kept one.
    function showRow(index) {
      if (index < 0) return
      positionViewAtIndex(index, ListView.Contain)
      if (Rows.standsUnder(rows[index])) contentY = Math.min(contentY, originY + rowY(index) - slot)
    }

    Rectangle {
      objectName: "keptRow"
      parent: locationList
      z: 1
      visible: locationList.headKept
      x: locationList.leftMargin
      // The last row under it takes it along out of the list.
      y: Rows.standsUnder(locationList.rows[locationList.topIndex + 1]) ? 0 : locationList.rowY(locationList.topIndex) - locationList.scrolled
      width: locationList.contentWidth
      height: locationList.slot
      // The color of the panel, never see-through.
      color: Util.alpha(Commons.Color.popups.background, 1)
      LocationRow {
        panel: view.panel
        width: parent.width
        row: locationList.headKept ? Rows.head(locationList.rows, locationList.headIndex) : null
        rowIndex: locationList.headIndex
      }
      // The strip under the row covers the list too: no press goes through it.
      MouseArea {
        z: -1
        anchors.fill: parent
        hoverEnabled: true
      }
      PanelSeparator { anchors.bottom: parent.bottom; foreground: panel.foreground; strength: 0.18 }
    }

    // Under the rows, so they stay where they are when the server list lands.
    footer: Item {
      width: locationList.contentWidth
      height: messageText.text === "" ? 0 : messageText.implicitHeight
      PlainText {
        id: messageText
        panel: view.panel
        objectName: "listMessage"
        width: parent.width
        topPadding: locationList.count > 0 ? panel.metrics.group : 0
        text: view.message
        color: panel.dim
        font.pixelSize: Style.font.bodySmall
        horizontalAlignment: Text.AlignHCenter
        wrapMode: Text.WordWrap
      }
    }
    delegate: LocationRow {
      panel: view.panel
      required property var modelData
      required property int index
      width: ListView.view.contentWidth
      row: modelData
      rowIndex: index
      low: index === locationList.lowTitle
    }
  }
}
