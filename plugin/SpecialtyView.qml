import QtQuick
import QtQuick.Layouts
import qs.Commons
import qs.Ui

// The Specialty tab: the server groups the protocol offers, one card each.
// A card connects through its group, or disconnects when it is the
// connection, like a favorite tile. They are not switches: only one
// connection is up at a time, so turning one on would turn the others off.
ColumnLayout {
  id: view
  required property var panel
  readonly property Item list: groupList
  spacing: panel.metrics.group

  Text {
    Layout.fillWidth: true
    textFormat: Text.PlainText
    horizontalAlignment: Text.AlignLeft
    text: panel.strings.t("specialty.help")
    color: panel.dim
    font.family: panel.fontFamily
    font.pixelSize: Style.font.caption
    wrapMode: Text.WordWrap
  }

  ScrollBox {
    panel: view.panel
    id: groupList
    Layout.fillWidth: true
    Layout.fillHeight: true
    contentHeight: groupColumn.implicitHeight

    function rowAt(index) { return groupCards.itemAt(index) }

    ColumnLayout {
      id: groupColumn
      width: parent.width
      spacing: panel.metrics.row

      Repeater {
        id: groupCards
        model: panel.vpn.groups
        Card {
          panel: view.panel
          id: groupCard
          required property var modelData
          required property int index
          readonly property var row: panel.groupRows[index]
          Layout.fillWidth: true
          glyph: row.icon
          title: row.title
          description: panel.strings.t("group." + modelData, "")
          current: panel.rowIsCurrent(row)
          pulsing: current && panel.vpn.connecting
          hasCursor: panel.hot("content") && panel.view === "specialty" && panel.groupIndex === index
          onHovered: panel.pointAt("content", { groupIndex: index })
          onClicked: panel.chooseRow(row)
          // A starred group keeps its star; the others show it under the cursor.
          trailing: Component {
            PanelActionButton {
              opacity: groupCard.row.favorite || groupCard.hasCursor ? 1.0 : 0.0
              enabled: opacity > 0
              Behavior on opacity { NumberAnimation { duration: Style.duration(120) } }
              iconText: groupCard.row.favorite ? "\u{F04CE}" : "\u{F04D2}"
              tooltipText: groupCard.row.favorite ? panel.strings.t("favorite.remove") : panel.strings.t("favorite.add")
              foreground: groupCard.row.favorite ? panel.accent : panel.foreground
              fontFamily: panel.fontFamily
              onClicked: panel.toggleFavorite(groupCard.row.key)
            }
          }
        }
      }
    }
  }
}
