import QtQuick
import QtQuick.Layouts
import qs.Commons
import qs.Ui
import "../logic/Rows.js" as Rows

// One list row: a header, server group, recommended server, country, city, pair or server.
// The header's text starts where the other rows' glyphs do.
CursorSurface {
  required property var panel
  id: locRow
  property var row: null
  property int rowIndex: 0
  readonly property bool isHeader: row && row.type === "header"
  readonly property bool isCurrent: panel.rowIsCurrent(row)
  readonly property bool rowHot: hasCursor
  // While no place can be pressed; its star and its chevron can.
  readonly property real placeOpacity: panel.placesOff ? panel.metrics.offOpacity : 1
  readonly property string leadText: Rows.lead(row)
  readonly property bool leadIsFlag: Rows.leadIsFlag(row)
  readonly property string line: Rows.subtitle(row, panel.tr) || (row && row.type === "group" ? panel.strings.t("group." + row.target.group, "") : "")
  // It can start with the name of a server group, which is read from the left, and
  // so would be the number after it.
  readonly property string subtitle: I18n.rightToLeft && line !== "" ? "\u200F" + line.replace(/ · /g, " · \u200F") : line
  readonly property real naturalHeight: rowContent.implicitHeight + 2 * Style.spacing.hairline

  hasCursor: !isHeader && panel.hot("content") && panel.listView && panel.locIndex === rowIndex
  current: !isHeader && isCurrent
  foreground: panel.foreground
  implicitHeight: panel.metrics.rowHeight
  // A scroll changes which row the kept one is (LocationsView.qml), with no hover
  // for a pointer that is on it already.
  onRowIndexChanged: if (rowHover.hovered && rowIndex >= 0) panel.pointAt("content", { locIndex: rowIndex })

  // Not the MouseArea: it lies under the star and the chevron, and hears of no
  // pointer that is on one of them.
  HoverHandler {
    id: rowHover
    enabled: !locRow.isHeader
    onHoveredChanged: if (hovered) panel.pointAt("content", { locIndex: locRow.rowIndex })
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
    anchors.bottomMargin: Style.spacing.xxs
    horizontalAlignment: Text.AlignLeft
    text: locRow.isHeader ? Rows.title(locRow.row, panel.tr) : ""
    foreground: panel.foreground
    fontFamily: panel.fontFamily
    elide: Text.ElideRight
  }

  MouseArea {
    anchors.fill: parent
    enabled: !locRow.isHeader
    cursorShape: panel.placesOff ? Qt.ArrowCursor : Qt.PointingHandCursor
    property bool secondClick: false
    onPressed: secondClick = panel.secondClick()
    onClicked: if (!secondClick) panel.chooseRow(locRow.row)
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

    ColumnLayout {
      Layout.fillWidth: true
      Layout.leftMargin: locRow.row && locRow.row.depth > 0 ? locRow.row.depth * panel.metrics.nest : 0
      objectName: "rowPlace"
      opacity: locRow.placeOpacity
      Behavior on opacity { NumberAnimation { duration: Style.duration(120) } }
      spacing: Style.spacing.hairline
      Text {
        objectName: "rowTitle"
        Layout.fillWidth: true
        textFormat: Text.PlainText
        horizontalAlignment: Text.AlignLeft
        text: I18n.rightToLeft ? title : title.replace(/[\u2066\u2069]/g, "")
        // Not the accent: in most themes it is hard to read on the fill of the current row.
        color: panel.foreground
        font.family: panel.fontFamily
        font.pixelSize: Style.font.body
        font.bold: locRow.isCurrent
        // A long name of a country after another name gets smaller letters before
        // it is cut. A server keeps its number, at the end, and a pair its exit.
        elide: named ? Text.ElideMiddle : Text.ElideRight
        fontSizeMode: named ? Text.HorizontalFit : Text.FixedSize
        minimumPixelSize: Style.font.caption
        readonly property bool named: !!locRow.row && (locRow.row.type === "server" || locRow.row.type === "pair" || Rows.namesGroup(locRow.row))
        // Only right to left "#318" needs its marks, and they make the line 1 px higher.
        readonly property string title: Rows.title(locRow.row, panel.tr)
      }
      Text {
        objectName: "rowDescription"
        Layout.fillWidth: true
        visible: text !== ""
        textFormat: Text.PlainText
        horizontalAlignment: Text.AlignLeft
        text: locRow.subtitle
        color: panel.dim
        font.family: panel.fontFamily
        font.pixelSize: Style.font.caption
        elide: Text.ElideRight
      }
    }

    PanelActionButton {
      objectName: "rowStar"
      Layout.alignment: Qt.AlignVCenter
      // A starred row keeps its star; the others show it on hover. The places
      // for auto-connect have none: a press there does one thing only.
      visible: locRow.row && locRow.row.type !== "quick" && !panel.picking
      opacity: locRow.row && (locRow.row.favorite || locRow.rowHot) ? 1.0 : 0.0
      enabled: opacity > 0
      Behavior on opacity { NumberAnimation { duration: Style.duration(120) } }
      iconText: locRow.row && locRow.row.favorite ? "\u{F04CE}" : "\u{F04D2}"
      tooltipText: locRow.row && locRow.row.favorite ? panel.strings.t("favorite.remove") : panel.strings.t("favorite.add")
      foreground: locRow.row && locRow.row.favorite ? panel.accent : panel.foreground
      fontFamily: panel.fontFamily
      // On Favorites the next row comes under the pointer, and a double click would take out both.
      onClicked: {
        if (panel.secondClick()) return
        if (panel.view === "favorites") panel.clickSwapped()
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
        panel.clickSwapped()
        panel.toggleExpand(locRow.row)
      }
    }
  }
}
