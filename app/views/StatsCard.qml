import QtQuick
import qs.Commons

// The numbers on a card of their own under the map's card, a rule between
// the columns. On the map's card, under the place, the numbers' columns
// could not line up with the place's left edge.
Rectangle {
  id: card
  required property var panel
  implicitHeight: grid.implicitHeight + 2 * panel.metrics.group
  radius: Style.cornerRadius
  color: Style.normalFillFor(panel.foreground, panel.accent)

  StatGrid {
    id: grid
    panel: card.panel
    anchors.left: parent.left
    anchors.right: parent.right
    anchors.verticalCenter: parent.verticalCenter
    anchors.margins: panel.metrics.group
  }

  Repeater {
    model: Math.max(0, panel.stats.length - 1)
    Rectangle {
      required property int index
      readonly property real cell: (grid.width - (panel.stats.length - 1) * grid.columnSpacing) / panel.stats.length
      x: grid.x + (index + 1) * (cell + grid.columnSpacing) - grid.columnSpacing / 2
      y: panel.metrics.group
      width: panel.metrics.rule
      height: card.height - 2 * panel.metrics.group
      color: Util.alpha(panel.foreground, 0.12)
    }
  }
}
