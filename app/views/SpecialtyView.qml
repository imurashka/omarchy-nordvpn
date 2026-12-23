import QtQuick

// The groups in the current protocol.
ScrollList {
  id: groupList
  spacing: panel.metrics.row
  model: panel.groupRows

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
