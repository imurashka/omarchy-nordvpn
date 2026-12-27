import QtQuick
import QtQuick.Layouts
import qs.Commons
import "../logic/Geo.js" as Geo

// The map and, under it, the buttons of the state, on the fill of the rest
// of the shell's cards.
Rectangle {
  id: mapCard
  required property var panel
  implicitHeight: body.implicitHeight + 2 * panel.metrics.group
  // What the buttons add to the card, also while they are hidden.
  readonly property real actionsHeight: actions.implicitHeight + panel.metrics.group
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
      accent: panel.vpn.blocked || panel.vpn.notRouted ? panel.urgent : panel.vpn.protectionUnknown ? panel.foreground : panel.accent
      fontFamily: panel.fontFamily
      home: Geo.homeFromZone(panel.vpn.zonePath, panel.vpn.catalog)
      server: Geo.serverPlace(panel.vpn, panel.pendingTarget)
      markers: Geo.favoritePlaces(panel.vpn.catalog, panel.favRows)
      mode: Geo.mapMode(panel.vpn)
      live: panel.opened
    }
    MainAction { panel: mapCard.panel; id: actions; Layout.fillWidth: true; visible: panel.ready }
  }
}
