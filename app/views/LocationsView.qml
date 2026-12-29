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
  spacing: panel.metrics.group


  Text {
    Layout.fillWidth: true
    visible: panel.searchMissed
    textFormat: Text.PlainText
    text: visible ? panel.searchNone() : ""
    color: panel.dim
    font.family: panel.fontFamily
    font.pixelSize: Style.font.bodySmall
    horizontalAlignment: Text.AlignHCenter
    wrapMode: Text.WordWrap
  }

  Text {
    Layout.fillWidth: true
    visible: panel.query.trim() === "" && (panel.vpn.catalog.length === 0 || (panel.view === "favorites" && panel.placesWaiting))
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

    // Every row is as high as the others.
    readonly property int slot: panel.metrics.rowHeight + spacing
    readonly property real scrolled: contentY - originY
    // An open row stays at the top while the rows under it scroll by, so it is
    // clear what they belong to, and one press closes it: a server group can
    // have 150 countries.
    readonly property int topIndex: Math.max(0, Math.floor(scrolled / slot))
    readonly property int nextIndex: Math.round(scrolled / slot) + 1
    readonly property int headIndex: Rows.headIndex(panel.rows, topIndex, nextIndex)
    readonly property bool headKept: headIndex !== -1 && scrolled > headIndex * slot

    // Scrolls just enough to show a whole row, not under the kept one.
    function showRow(index) {
      if (index < 0) return
      positionViewAtIndex(index, ListView.Contain)
      if (Rows.standsUnder(panel.rows[index])) contentY = Math.min(contentY, originY + (index - 1) * slot)
    }

    Rectangle {
      objectName: "keptRow"
      parent: locationList
      z: 1
      visible: locationList.headKept
      x: locationList.leftMargin
      // The last row under it takes it along out of the list.
      y: Rows.standsUnder(panel.rows[locationList.topIndex + 1]) ? 0 : locationList.topIndex * locationList.slot - locationList.scrolled
      width: locationList.contentWidth
      height: locationList.slot
      // The color of the panel, never see-through.
      color: Qt.rgba(Commons.Color.popups.background.r, Commons.Color.popups.background.g, Commons.Color.popups.background.b, 1)
      LocationRow {
        panel: view.panel
        width: parent.width
        row: locationList.headKept ? Rows.head(panel.rows, locationList.headIndex) : null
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

    // The Favorites tab with nothing saved: how to fill it, under Fastest server.
    footer: Item {
      readonly property bool shown: panel.view === "favorites" && !panel.searching && !panel.hasPlaces && !panel.placesWaiting
      width: locationList.contentWidth
      height: shown ? emptyHint.implicitHeight + panel.metrics.group : 0
      Text {
        id: emptyHint
        visible: parent.shown
        y: panel.metrics.group
        width: parent.width
        textFormat: Text.PlainText
        text: panel.strings.t("favorites.empty")
        color: panel.dim
        font.family: panel.fontFamily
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
    }
  }
}
