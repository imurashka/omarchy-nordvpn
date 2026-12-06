import QtQuick
import QtQuick.Layouts
import qs.Commons
import qs.Ui

// The list of the Favorites and Locations tabs, and of a search.
ColumnLayout {
  id: view
  required property var panel
  readonly property Item list: locationList
  spacing: panel.metrics.group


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
