import QtQuick
import QtQuick.Layouts
import qs.Commons
import qs.Ui
import "../logic/Rows.js" as Rows

// One list row, of any type of Rows.js.
CursorSurface {
  required property var panel
  id: locRow
  property var row: null
  property int rowIndex: 0
  property real lowered: 0 // a title: 1 with no room over it, 0 as high as every row
  readonly property bool isHeader: row && row.type === "header"
  readonly property bool isCurrent: panel.rowIsCurrent(row)
  // While no place can be pressed; its star and its chevron can.
  readonly property real placeOpacity: panel.placesOff ? panel.metrics.offOpacity : 1
  readonly property string leadText: Rows.lead(row)
  readonly property bool leadIsFlag: Rows.leadIsFlag(row)
  readonly property string line: Rows.subtitle(row, panel.tr) || (row && row.type === "group" ? panel.strings.t("group." + row.target.group, "") : "")
  // It can start with the name of a server group, which is read from the left, and
  // so would be the number after it.
  readonly property string subtitle: I18n.rightToLeft && line !== "" ? "\u200F" + line.replace(/ · /g, " · \u200F") : line

  hasCursor: !isHeader && panel.hot("content") && panel.listView && panel.locIndex === rowIndex
  current: !isHeader && isCurrent
  foreground: panel.foreground
  implicitHeight: panel.metrics.rowHeight - lowered * (panel.metrics.rowHeight - panel.metrics.lowTitleHeight)
  // A scroll changes which row the kept one is (LocationsView.qml), with no hover
  // for a pointer that is on it already.
  onRowIndexChanged: point()
  function point() { if (rowHover.hovered && rowIndex >= 0) panel.gate.hover("content", { locIndex: rowIndex }, rowHover.point.scenePosition) }

  // Not the MouseArea: it lies under the star and the chevron, and hears of no
  // pointer that is on one of them.
  HoverHandler {
    id: rowHover
    enabled: !locRow.isHeader
    onPointChanged: locRow.point()
  }

  Rectangle {
    objectName: "currentFillUnderCursor"
    anchors.fill: parent
    z: -1
    visible: locRow.current && locRow.hasCursor
    radius: locRow.radius
    color: locRow.currentFill
  }

  PanelSectionHeader {
    id: headerText
    objectName: "rowHeader"
    visible: locRow.isHeader
    anchors.left: parent.left
    anchors.right: parent.right
    anchors.bottom: parent.bottom
    anchors.leftMargin: panel.metrics.listRowInset
    anchors.rightMargin: panel.metrics.listRowInset
    // Nearer to its rows than to the one over it.
    anchors.bottomMargin: Style.spacing.xxs * (1 - 2 * locRow.lowered)
    horizontalAlignment: Text.AlignLeft
    text: locRow.isHeader ? Rows.title(locRow.row, panel.tr) : ""
    foreground: panel.foreground
    fontFamily: panel.fontFamily
    elide: Text.ElideRight
  }

  PressArea {
    panel: locRow.panel
    anchors.fill: parent
    enabled: !locRow.isHeader
    cursorShape: panel.placesOff ? Qt.ArrowCursor : Qt.PointingHandCursor
    onFirstClicked: panel.chooseRow(locRow.row)
  }

  RowLayout {
    id: rowContent
    visible: !locRow.isHeader
    anchors.left: parent.left
    anchors.right: parent.right
    anchors.verticalCenter: parent.verticalCenter
    anchors.leftMargin: panel.metrics.listRowInset
    anchors.rightMargin: panel.metrics.listRowInset
    spacing: panel.metrics.row

    ListRowGlyph {
      id: lead
      panel: locRow.panel
      text: locRow.leadText
      opacity: locRow.placeOpacity
      Behavior on opacity { NumberAnimation { duration: Style.duration(120) } }
      color: locRow.isCurrent ? panel.accent : panel.dim
      // Flags are pictures and need the room; glyphs stay on the type scale.
      pixelSize: locRow.leadIsFlag ? Math.round(Style.font.display * 0.9) : Style.font.heading
      Pulse { target: lead.glyphItem; pulsing: panel.opened && locRow.isCurrent && !panel.picking && panel.vpn.connecting }
    }

    RowText {
      objectName: "rowPlace"
      panel: locRow.panel
      Layout.fillWidth: true
      Layout.leftMargin: locRow.row && locRow.row.depth > 0 ? locRow.row.depth * panel.metrics.nest : 0
      opacity: locRow.placeOpacity
      Behavior on opacity { NumberAnimation { duration: Style.duration(120) } }
      title: Rows.title(locRow.row, panel.tr)
      lines: [locRow.subtitle]
      current: locRow.isCurrent
      named: !!locRow.row && (locRow.row.type === "server" || locRow.row.type === "pair" || Rows.namesGroup(locRow.row))
    }

    PanelActionButton {
      objectName: "rowStar"
      Layout.alignment: Qt.AlignVCenter
      // A starred row keeps its star; the others show it on hover. The places
      // for auto-connect have none: a press there does one thing only.
      visible: locRow.row && locRow.row.type !== "quick" && !panel.picking
      opacity: locRow.row && (locRow.row.favorite || locRow.hasCursor) ? 1.0 : 0.0
      enabled: opacity > 0
      Behavior on opacity { NumberAnimation { duration: Style.duration(120) } }
      iconText: locRow.row && locRow.row.favorite ? "\u{F04CE}" : "\u{F04D2}"
      tooltipText: locRow.row && locRow.row.favorite ? panel.strings.t("favorite.remove") : panel.strings.t("favorite.add")
      foreground: locRow.row && locRow.row.favorite ? panel.accent : panel.foreground
      fontFamily: panel.fontFamily
      // On Favorites the next row comes under the pointer, and a double click would take out both.
      onClicked: {
        if (panel.gate.second()) return
        if (panel.view === "favorites") panel.gate.swap()
        panel.toggleFavorite(locRow.row.key)
      }
    }

    // Keep this slot even when empty, so every star uses the same column.
    PanelActionButton {
      objectName: "rowChevronSlot"
      Layout.alignment: Qt.AlignVCenter
      enabled: locRow.row && locRow.row.expandable === true
      iconText: !enabled ? "" : (locRow.row.expanded ? "\u{F0140}" : (I18n.rightToLeft ? "\u{F0141}" : "\u{F0142}"))
      tooltipText: enabled ? panel.strings.t((locRow.row.type === "group" ? "countries" : locRow.row.opens) + (locRow.row.expanded ? ".hide" : ".show")) : ""
      foreground: panel.foreground
      fontFamily: panel.fontFamily
      // Another row can be under the pointer then.
      onClicked: {
        panel.gate.swap()
        panel.toggleExpand(locRow.row)
      }
    }
  }
}
