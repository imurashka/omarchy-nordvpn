import QtQuick
import QtQuick.Controls
import QtQuick.Layouts
import qs.Commons
import qs.Ui

// The tabs share the row equally.
GridLayout {
  required property var panel
  columns: panel.tabOptions.length
  uniformCellWidths: true
  columnSpacing: panel.metrics.group

  Repeater {
    model: panel.tabOptions
    Button {
      required property var modelData
      Layout.fillWidth: true
      text: modelData.label
      iconText: modelData.icon
      selected: modelData.value === panel.view
      hasCursor: panel.hot("tabs") && selected
      bordered: true
      foreground: panel.foreground
      fontFamily: panel.fontFamily
      fontSize: Style.font.bodySmall
      onHovered: function(on) { if (on) panel.pointAt("tabs") }
      onClicked: panel.setView(modelData.value)
    }
  }
}
