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
  required property real room
  // How much of the room the whole rows take. On a short screen no title with nothing under it.
  readonly property real whole: {
    var list = locationList, first = list.firstSight * list.slot - (list.titleIndex !== -1 && list.titleIndex < list.firstSight ? list.titleRoom : 0)
    var later = list.titleIndex === -1 ? first : list.inSight * list.slot
    return later + (first - later) * list.lowered - list.spacing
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

    // Every row is as high as the others.
    readonly property int slot: panel.metrics.rowHeight + spacing
    readonly property int inSight: Math.floor((view.room + spacing) / slot)
    // The row a page down (1) or up (-1) from this one.
    function pageFrom(index, dy) { return index + dy * Math.floor((height + spacing) / slot) }
    readonly property real scrolled: contentY - originY
    // But at the top of the list on a short screen the title of the recent places has no
    // room over it, so one more place fits. It gets it back as the list scrolls, while the
    // rows under it wait: from there on the rows are all as high again.
    readonly property int titleIndex: view.tight ? rows.findIndex(function(row) { return Rows.isTitle(row) && row.label === "recent" }) : -1
    readonly property int titleRoom: panel.metrics.rowHeight - panel.metrics.lowTitleHeight
    readonly property real lowered: titleIndex === -1 || jumps ? 0 : 1 - Math.min(1, Math.max(0, scrolled) / titleRoom)
    property bool jumps: false
    // How many rows show whole at the top of the list.
    readonly property int firstSight: {
      var more = Math.floor((view.room + spacing + titleRoom) / slot)
      if (titleIndex !== -1 && more > titleIndex + 1) return more
      return view.tight && inSight < rows.length && Rows.isTitle(rows[inSight - 1]) ? inSight - 1 : inSight
    }
    // An open row stays at the top while the rows under it scroll by, so it is
    // clear what they belong to, and one press closes it: a server group can
    // have 150 countries.
    readonly property int topIndex: Math.max(0, Math.floor(scrolled / slot))
    readonly property int nextIndex: Math.round(scrolled / slot) + 1
    readonly property int headIndex: Rows.headIndex(rows, topIndex, nextIndex)
    readonly property bool headKept: headIndex !== -1 && scrolled > headIndex * slot

    // Takes new rows, which put a list at its top. The same list stays scrolled as it
    // was, and the row at `anchor.from`, now at `anchor.to`, stays where it is on the
    // screen. Another list has no anchor (null).
    function take(next, anchor) {
      var y = scrolled, stays = anchor && y > 0
      // With rows of two heights the list guesses where a far one is.
      jumps = stays
      rows = next
      if (!stays) {
        positionViewAtBeginning()
        return
      }
      // Not from contentHeight: with new rows it is a guess.
      var last = rows.length * slot - spacing + footerItem.height - (titleIndex === -1 ? height : inSight * slot - spacing)
      contentY = originY + Math.max(0, Math.min(y + (anchor.to - anchor.from) * slot, last))
      jumps = false
      showRow(anchor.to)
    }

    // Scrolls just enough to show a whole row, not under the kept one.
    function showRow(index) {
      if (index < 0) return
      if (titleIndex === -1) positionViewAtIndex(index, ListView.Contain)
      // The title and the list get another height as it scrolls, so it is told where to go.
      else if (scrolled > 0 || index >= firstSight) {
        jumps = true
        forceLayout()
        contentY = originY + Math.max((index + 1 - inSight) * slot, Math.min(scrolled, index * slot))
        jumps = false
      }
      if (Rows.standsUnder(rows[index])) contentY = Math.min(contentY, originY + (index - 1) * slot)
    }

    Rectangle {
      objectName: "keptRow"
      parent: locationList
      z: 1
      visible: locationList.headKept
      x: locationList.leftMargin
      // The last row under it takes it along out of the list.
      y: Rows.standsUnder(locationList.rows[locationList.topIndex + 1]) ? 0 : locationList.topIndex * locationList.slot - locationList.scrolled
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
      lowered: index === locationList.titleIndex ? locationList.lowered : 0
    }
  }
}
