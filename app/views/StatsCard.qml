import QtQuick
import QtQuick.Layouts
import qs.Commons

// The numbers: uptime, traffic and load (Labels.stats), "—" while there is no
// connection. They have a card of their own under the map's, a rule between the columns:
// on the map's card no column could stand under the place's left edge.
Rectangle {
  id: card
  required property var panel
  readonly property real gap: panel.metrics.group
  implicitHeight: grid.implicitHeight + 2 * gap
  radius: Style.cornerRadius
  color: Style.normalFillFor(panel.foreground, panel.accent)

  GridLayout {
    id: grid
    anchors.fill: parent
    anchors.margins: card.gap
    columns: panel.stats.length
    uniformCellWidths: true
    columnSpacing: card.gap

    // Formatted digits can use a taller font than the dash shown when off, and
    // digits and Latin letters in one line are taller than each alone.
    Text {
      id: valueSample
      visible: false
      textFormat: Text.PlainText
      font.family: panel.fontFamily
      font.pixelSize: Style.font.title
      font.bold: true
      text: "— GiB " + panel.tr.num(1234567890)
    }

    // The model is the count, not the array: `nordvpn status` rebuilds the
    // array every second, and a new array would rebuild every column, so
    // the load's meter would grow from zero each time.
    Repeater {
      model: panel.stats.length
      ColumnLayout {
        required property int index
        readonly property var modelData: panel.stats[index]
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
          font.letterSpacing: panel.metrics.tracking
        }
        Text {
          Layout.fillWidth: true
          Layout.preferredHeight: valueSample.implicitHeight
          horizontalAlignment: Text.AlignHCenter
          verticalAlignment: Text.AlignVCenter
          textFormat: Text.PlainText
          text: String(modelData.value)
          color: panel.foreground
          font.family: panel.fontFamily
          font.pixelSize: Style.font.title
        }
        // The server's load as a meter under its number.
        Item {
          visible: modelData.meter !== undefined
          Layout.fillWidth: true
          Layout.leftMargin: card.gap
          Layout.rightMargin: card.gap
          implicitHeight: Style.space(4)
          Rectangle {
            anchors.fill: parent
            radius: Math.min(Style.cornerRadius, height / 2)
            color: Util.alpha(panel.foreground, 0.12)
          }
          Rectangle {
            height: parent.height
            radius: Math.min(Style.cornerRadius, height / 2)
            width: parent.width * Math.max(0, Math.min(1, Number(modelData.meter)))
            color: Number(modelData.meter) > 0.8 ? panel.urgent : panel.foreground
            Behavior on width { NumberAnimation { duration: Style.duration(200); easing.type: Easing.OutCubic } }
          }
        }
      }
    }
  }

  Repeater {
    model: panel.stats.length - 1
    Rectangle {
      required property int index
      x: card.gap / 2 + (index + 1) * (card.width - card.gap) / panel.stats.length
      y: card.gap
      width: panel.metrics.rule
      height: grid.height
      color: Util.alpha(panel.foreground, 0.12)
    }
  }
}
