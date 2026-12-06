import QtQuick
import QtQuick.Controls
import QtQuick.Layouts
import qs.Commons
import qs.Ui
import "Geo.js" as Geo

// The map, on a card the color of the rest of the shell's cards.
Rectangle {
  required property var panel
  implicitHeight: map.implicitHeight + 2 * panel.metrics.group
  radius: Style.cornerRadius
  color: Util.alpha(panel.foreground, 0.04)

  WorldMap {
    id: map
    anchors.fill: parent
    anchors.margins: panel.metrics.group
    foreground: panel.foreground
    accent: panel.vpn.blocked ? panel.urgent : panel.accent
    fontFamily: panel.fontFamily
    home: Geo.homeFromZone(panel.vpn.zonePath, panel.vpn.catalog)
    server: Geo.serverPlace(panel.vpn, panel.pendingTarget)
    markers: Geo.favoritePlaces(panel.vpn.catalog, panel.favTiles)
    mode: Geo.mapMode(panel.vpn)
    live: panel.opened
  }
}
