import QtQuick
import QtQuick.Controls
import QtQuick.Layouts
import qs.Commons
import qs.Ui

// Favorites, as tiles: one click away. Fewer than a row's worth share the
// row between them.
GridLayout {
  id: grid
  required property var panel
  columns: panel.favColumns
  uniformCellWidths: true
  columnSpacing: panel.metrics.group
  rowSpacing: panel.metrics.group

  Repeater {
    model: panel.favTiles
    FavoriteTile {
      panel: grid.panel
      required property var modelData
      required property int index
      Layout.fillWidth: true
      row: modelData
      tileIndex: index
    }
  }
}
