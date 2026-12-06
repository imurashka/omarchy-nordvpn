import QtQuick
import QtQuick.Controls
import QtQuick.Layouts
import qs.Commons
import qs.Ui

// The numbers: uptime, traffic and load while connected; the switches that
// matter while not. The columns are the favorites' columns, so each number
// sits over a tile.
GridLayout {
  required property var panel
  columns: Math.max(1, panel.stats.length)
  uniformCellWidths: true
  columnSpacing: panel.metrics.group

  // The model is the count, not the array: `nordvpn status` rebuilds the
  // array every second, and a new array would rebuild every column, so
  // the load's meter would grow from zero each time.
  Repeater {
    model: panel.stats.length
    ColumnLayout {
      required property int index
      readonly property var modelData: panel.stats[index] || ({})
      Layout.fillWidth: true
      // The load's meter makes its column taller; the labels stay on one line.
      Layout.alignment: Qt.AlignTop
      spacing: panel.metrics.line

      // fillWidth on the texts lets the column fill its cell: a layout is
      // never wider than its children allow.
      Text {
        Layout.fillWidth: true
        horizontalAlignment: Text.AlignHCenter
        textFormat: Text.PlainText
        text: String(modelData.label).toUpperCase()
        color: panel.label
        font.family: panel.fontFamily
        font.pixelSize: Style.font.caption
        font.letterSpacing: 1
      }
      Text {
        Layout.fillWidth: true
        horizontalAlignment: Text.AlignHCenter
        textFormat: Text.PlainText
        text: String(modelData.value)
        color: modelData.hot === true ? panel.accent : panel.foreground
        font.family: panel.fontFamily
        font.pixelSize: Style.font.title
        font.bold: modelData.hot === true
      }
      // The server's load as a meter under its number.
      Item {
        visible: modelData.meter !== undefined && modelData.meter >= 0
        Layout.fillWidth: true
        Layout.leftMargin: panel.metrics.group
        Layout.rightMargin: panel.metrics.group
        implicitHeight: Style.space(4)
        Rectangle {
          anchors.fill: parent
          radius: height / 2
          color: Util.alpha(panel.foreground, 0.12)
        }
        Rectangle {
          height: parent.height
          radius: height / 2
          width: parent.width * Math.max(0, Math.min(1, Number(modelData.meter)))
          color: Number(modelData.meter) > 0.8 ? panel.urgent : panel.foreground
          Behavior on width { NumberAnimation { duration: Style.duration(200); easing.type: Easing.OutCubic } }
        }
      }
    }
  }
}
