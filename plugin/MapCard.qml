import QtQuick
import QtQuick.Layouts
import qs.Commons
import "Geo.js" as Geo

// The connection on one card: the map, a line on the place with pause beside it,
// and the numbers, on the fill of the rest of the shell's cards.
Rectangle {
  id: mapCard
  required property var panel
  implicitHeight: body.implicitHeight + 2 * panel.metrics.group
  radius: Style.cornerRadius
  color: Style.normalFillFor(panel.foreground, panel.accent)

  ColumnLayout {
    id: body
    anchors.fill: parent
    anchors.margins: panel.metrics.group
    spacing: panel.metrics.group

    WorldMap {
      Layout.fillWidth: true
      Layout.preferredHeight: implicitHeight
      foreground: panel.foreground
      accent: panel.vpn.blocked ? panel.urgent : panel.accent
      fontFamily: panel.fontFamily
      home: Geo.homeFromZone(panel.vpn.zonePath, panel.vpn.catalog)
      server: Geo.serverPlace(panel.vpn, panel.pendingTarget)
      markers: Geo.favoritePlaces(panel.vpn.catalog, panel.favTiles)
      mode: Geo.mapMode(panel.vpn)
      live: panel.opened
    }
    PlaceRow { panel: mapCard.panel; Layout.fillWidth: true; Layout.leftMargin: panel.metrics.row; Layout.rightMargin: panel.metrics.row; visible: panel.ready }
    StatGrid { panel: mapCard.panel; Layout.fillWidth: true; Layout.bottomMargin: panel.metrics.row; visible: panel.ready }
  }
}
