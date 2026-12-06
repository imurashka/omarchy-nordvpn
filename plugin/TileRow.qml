import QtQuick
import qs.Commons
import "Rows.js" as Rows

// One row of tiles, favorites or recents. The tiles share the row equally
// and fill it; as many as fit, so the page never grows with use. `shown`
// says how many; the panel's cursor walks only those.
Item {
  id: tileRow
  required property var panel
  // "favorites" or "recents".
  property string area: ""
  property var tiles: []
  property int shown: 0
  readonly property int gap: panel.metrics.group
  readonly property real tileWidth: shown > 0 ? (width - (shown - 1) * gap) / shown : 0

  implicitHeight: row.implicitHeight

  function recount() {
    var widths = []
    for (var i = 0; i < repeater.count; i++) {
      var item = repeater.itemAt(i)
      widths.push(item ? item.implicitWidth : 0)
    }
    shown = Rows.fitCount(widths, width, gap)
  }
  onWidthChanged: Qt.callLater(recount)

  Row {
    id: row
    spacing: tileRow.gap

    Repeater {
      id: repeater
      model: tileRow.tiles
      onItemAdded: Qt.callLater(tileRow.recount)
      onItemRemoved: Qt.callLater(tileRow.recount)
      PlaceTile {
        required property var modelData
        required property int index
        panel: tileRow.panel
        area: tileRow.area
        row: modelData
        tileIndex: index
        width: tileRow.tileWidth
        visible: index < tileRow.shown
        onImplicitWidthChanged: Qt.callLater(tileRow.recount)
      }
    }
  }
}
