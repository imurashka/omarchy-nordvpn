import QtQuick
import QtQuick.Controls
import QtQuick.Layouts
import qs.Commons
import qs.Ui
import "Rows.js" as Rows

// One row of the Locations list: a header, the recommended server, a
// country, a city, or a recent server group. The header's text starts
// where the rows' glyphs do.
CursorSurface {
  required property var panel
  id: locRow
  property var row: null
  property int rowIndex: 0
  readonly property bool isHeader: row && row.type === "header"
  readonly property bool isCurrent: panel.rowIsCurrent(row)
  readonly property bool rowHot: locMouse.containsMouse || hasCursor
  readonly property string leadText: Rows.lead(row)
  readonly property bool leadIsFlag: Rows.leadIsFlag(row)
  readonly property string subtitle: Rows.subtitle(row, panel.tr)

  hasCursor: !isHeader && panel.hot("content") && panel.view === "locations" && panel.locIndex === rowIndex
  current: !isHeader && isCurrent
  foreground: panel.foreground
  fill: isHeader ? "transparent" : panel.hoverFill
  currentFill: panel.selectedFill
  implicitHeight: isHeader ? headerText.implicitHeight + 3 * panel.metrics.row : Math.max(Style.space(40), rowContent.implicitHeight + 3 * panel.metrics.row)

  Text {
    id: headerText
    visible: locRow.isHeader
    anchors.left: parent.left
    anchors.bottom: parent.bottom
    anchors.leftMargin: panel.metrics.inset
    anchors.bottomMargin: Style.spacing.xxs
    textFormat: Text.PlainText
    text: locRow.isHeader ? Rows.title(locRow.row, panel.tr).toUpperCase() : ""
    color: panel.label
    font.family: panel.fontFamily
    font.pixelSize: Style.font.caption
    font.letterSpacing: 1
  }

  MouseArea {
    id: locMouse
    anchors.fill: parent
    enabled: !locRow.isHeader
    hoverEnabled: true
    cursorShape: Qt.PointingHandCursor
    onEntered: panel.pointAt("content", { locIndex: locRow.rowIndex })
    onClicked: panel.chooseRow(locRow.row)
  }

  RowLayout {
    id: rowContent
    visible: !locRow.isHeader
    anchors.left: parent.left
    anchors.right: parent.right
    anchors.verticalCenter: parent.verticalCenter
    anchors.leftMargin: panel.metrics.inset + (locRow.row && locRow.row.nested ? panel.metrics.nest : 0)
    anchors.rightMargin: panel.metrics.row
    spacing: Style.spacing.xl

    Text {
      id: lead
      Layout.preferredWidth: Style.space(28)
      Layout.alignment: Qt.AlignVCenter
      horizontalAlignment: Text.AlignHCenter
      textFormat: Text.PlainText
      text: locRow.leadText
      color: locRow.isCurrent ? panel.accent : panel.dim
      font.family: panel.fontFamily
      // Flags are pictures and need the room; glyphs stay on the type scale.
      font.pixelSize: locRow.leadIsFlag ? Math.round(Style.font.display * 0.9) : Style.font.heading
      SequentialAnimation on opacity {
        running: locRow.isCurrent && panel.vpn.connecting && !Style.reduceMotion
        loops: Animation.Infinite
        NumberAnimation { to: 0.3; duration: Style.duration(520); easing.type: Easing.InOutQuad }
        NumberAnimation { to: 1.0; duration: Style.duration(520); easing.type: Easing.InOutQuad }
        onRunningChanged: if (!running) lead.opacity = 1
      }
    }

    ColumnLayout {
      Layout.fillWidth: true
      spacing: Style.spacing.hairline
      Text {
        Layout.fillWidth: true
        textFormat: Text.PlainText
        text: Rows.title(locRow.row, panel.tr)
        color: locRow.isCurrent ? panel.accent : panel.foreground
        font.family: panel.fontFamily
        font.pixelSize: Style.font.body
        font.bold: locRow.isCurrent
        elide: Text.ElideRight
      }
      Text {
        Layout.fillWidth: true
        visible: text !== ""
        textFormat: Text.PlainText
        text: locRow.subtitle
        color: panel.dim
        font.family: panel.fontFamily
        font.pixelSize: Style.font.caption
        elide: Text.ElideRight
      }
    }

    PanelActionButton {
      // A starred row keeps its star; the others show it on hover.
      visible: locRow.row && locRow.row.type !== "quick"
      opacity: locRow.row && (locRow.row.favorite || locRow.rowHot) ? 1.0 : 0.0
      enabled: opacity > 0
      Behavior on opacity { NumberAnimation { duration: Style.duration(120) } }
      Layout.alignment: Qt.AlignVCenter
      iconText: locRow.row && locRow.row.favorite ? "\u{F04CE}" : "\u{F04D2}"
      tooltipText: locRow.row && locRow.row.favorite ? panel.strings.t("favorite.remove") : panel.strings.t("favorite.add")
      foreground: locRow.row && locRow.row.favorite ? panel.accent : panel.foreground
      fontFamily: panel.fontFamily
      onClicked: panel.toggleFavorite(locRow.row.key)
    }

    PanelActionButton {
      visible: locRow.row && locRow.row.type === "country" && locRow.row.expandable === true
      Layout.alignment: Qt.AlignVCenter
      iconText: locRow.row && locRow.row.expanded ? "\u{F0140}" : (I18n.rightToLeft ? "\u{F0141}" : "\u{F0142}")
      tooltipText: locRow.row && locRow.row.expanded ? panel.strings.t("cities.hide") : panel.strings.t("cities.show")
      foreground: panel.foreground
      fontFamily: panel.fontFamily
      onClicked: panel.toggleExpand(locRow.row.target.code)
    }

    // A Recent row can be dropped from Recent. The cross shows with the
    // star, on hover or under the cursor, at the far end like a dismiss.
    PanelActionButton {
      visible: locRow.row && locRow.row.recent === true
      opacity: locRow.rowHot ? 1.0 : 0.0
      enabled: opacity > 0
      Behavior on opacity { NumberAnimation { duration: Style.duration(120) } }
      Layout.alignment: Qt.AlignVCenter
      iconText: "\u{F0156}"
      tooltipText: panel.strings.t("recent.remove")
      foreground: panel.foreground
      fontFamily: panel.fontFamily
      onClicked: panel.forgetRecent(locRow.row.key)
    }
  }
}
