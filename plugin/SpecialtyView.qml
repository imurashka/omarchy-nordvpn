import QtQuick
import "Labels.js" as Labels

// The groups in the current protocol, with a header above them.
ScrollList {
  id: groupList
  spacing: panel.metrics.row
  model: [{ type: "header", label: "groups", protocol: Labels.protocolName(panel.vpn.vpnSettings.protocol, true) }].concat(panel.groupRows)

  delegate: LocationRow {
    required property var modelData
    required property int index
    panel: groupList.panel
    width: ListView.view.contentWidth
    row: modelData
    rowIndex: index
    specialty: true
  }
}
