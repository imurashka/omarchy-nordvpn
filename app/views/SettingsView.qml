import QtQuick
import qs.Commons
import qs.Commons as Commons
import qs.Ui
import "../logic/Labels.js" as Labels
import "../logic/Settings.js" as Settings

// The Settings tab and its pages: the rows of the panel's settingIds, each with
// what its kind has at the end (Settings.js).
ScrollBox {
  id: settingsBox
  contentHeight: settingsColumn.implicitHeight

  // The rows of a page that has just opened may not have their places yet.
  function rowAt(index) {
    settingsColumn.forceLayout()
    return index < settingRows.count ? settingRows.itemAt(index) : entryRows.itemAt(index - settingRows.count)
  }
  // Scrolls just enough to show a whole row. Later, since the rows of a page that
  // opens now are still those of the page before.
  function show(index) {
    Qt.callLater(function() {
      var row = rowAt(index)
      // Before it has a height the list starts at its top.
      if (!row || height <= 0) return
      var y = row.mapToItem(contentItem, 0, 0).y
      contentY = Math.min(y, Math.max(contentY, y + row.height - height))
    })
  }
  // The row a page down (1) or up (-1) from this one. They are not all as high.
  function pageFrom(index, dy) {
    var from = rowAt(index), next
    while ((next = rowAt(index + dy)) && Math.abs(next.y - from.y) <= height + panel.metrics.row) index += dy
    return index
  }
  // An entry was added with the field of this row: the entries come into sight, and the
  // row stays, unless the cursor has left it. The Add button moves away under a double click.
  function showEntries(row) {
    Qt.callLater(function() {
      if (!row.hasCursor) return
      settingsColumn.forceLayout()
      contentY = Math.max(contentY, Math.min(row.y, contentHeight - height))
      panel.gate.swap()
    })
  }
  // Puts the keyboard into the field of a row.
  function edit(index) {
    var row = rowAt(index)
    if (row && row.controlItem) row.controlItem.edit()
  }
  // The id of the row whose field is typed in, or "".
  function typedIn() {
    for (var i = 0; i < settingRows.count; i++) {
      var row = settingRows.itemAt(i)
      if (row && row.kind === "field" && row.controlItem && row.controlItem.typing) return row.modelData
    }
    return ""
  }
  // The kit darkens the glyph of a button that is off. On a light theme that is
  // no dimming.
  readonly property real offGlyphOpacity: Util.luminance(panel.foreground) > Util.luminance(Commons.Color.background) ? 1 : panel.metrics.offOpacity
  function click(id) {
    var page = panel.settingsPage
    panel.activateSetting(id)
    if (panel.settingsPage !== page || Settings.entry(id)) panel.gate.swap()
  }
  // Beside the protocol buttons the cursor is on the protocol in use, as by keys.
  function pointAt(id, protocol) {
    var at = { settingIndex: panel.settingIds.indexOf(id) }
    if (id === "protocol") at.protocolIndex = protocol === undefined ? Labels.protocolIndex(panel.vpn.vpnSettings.protocol) : protocol
    panel.gate.hover("content", at)
  }

  // Takes the second click of a double click that has opened or closed a page, or
  // deleted a row: it is meant for nothing that has come under the pointer. Any other
  // press goes to the row under it.
  MouseArea {
    z: 1
    width: settingsBox.contentWidth
    height: settingsColumn.height
    onPressed: function(mouse) { mouse.accepted = panel.gate.second() }
  }

  Column {
    id: settingsColumn
    width: settingsBox.contentWidth
    spacing: panel.metrics.row

    Repeater { id: settingRows; model: panel.settingRowIds; delegate: settingRow }
    Repeater { id: entryRows; model: panel.entryIds; delegate: settingRow }

    Component {
      id: settingRow
      SettingRow {
        id: setting
        panel: settingsBox.panel
        required property string modelData
        readonly property int position: panel.settingIds.indexOf(modelData)
        readonly property string kind: Settings.kind(modelData)
        readonly property var says: Settings.row(modelData, panel.vpn, panel.settingsUi, panel.tr)
        readonly property bool checked: says.checked
        // The switches and the rows that open something are pressed whole.
        clickable: kind === "switch" || kind === "opens"
        usable: !says.off
        off: kind === "opens" && !usable
        below: kind === "field"
        readonly property bool invalid: kind === "field" && controlItem !== null && controlItem.invalid
        wrong: invalid || says.wrong
        readonly property bool unknown: says.unknown
        width: settingsColumn.width
        glyph: says.glyph
        title: says.title
        description: invalid ? panel.strings.t(controlItem.error) : says.lines[0]
        shorter: says.lines.slice(1)
        note: says.note
        hasCursor: panel.hot("content") && panel.view === "settings" && panel.settingIndex === position
        onHovered: settingsBox.pointAt(modelData)
        onClicked: settingsBox.click(modelData)
        trailing: unknown ? noValue : ({ "switch": switches, opens: sign, protocol: protocols, field: { fwmark: mark, "dns-add": dnsServer, "allowlist-port": port, "allowlist-subnet": subnet }[modelData], entry: sign, button: action, info: null })[kind]

        Component {
          id: switches
          ToggleSwitch {
            checked: setting.checked
            opacity: setting.usable ? 1 : panel.metrics.offOpacity
            foreground: panel.foreground
            interactive: false
          }
        }
        Component {
          id: noValue
          PlainText {
            panel: settingsBox.panel
            text: "—"
            width: Math.ceil(implicitWidth)
            opacity: panel.metrics.offOpacity
            font.pixelSize: Style.font.body
          }
        }
        Component { id: mark; MarkField { panel: settingsBox.panel; onPointed: setting.hovered() } }
        Component { id: dnsServer; DnsField { panel: settingsBox.panel; onPointed: setting.hovered(); onAdded: settingsBox.showEntries(setting) } }
        Component { id: port; PortField { panel: settingsBox.panel; onPointed: setting.hovered(); onAdded: settingsBox.showEntries(setting) } }
        Component { id: subnet; SubnetField { panel: settingsBox.panel; onPointed: setting.hovered(); onAdded: settingsBox.showEntries(setting) } }
        // The bin of an entry, or the chevron of a row that opens a page.
        Component {
          id: sign
          PanelActionButton {
            readonly property bool deletes: setting.kind === "entry"
            objectName: deletes ? "entryDelete" : ""
            iconText: deletes ? "\u{F0A7A}" : I18n.rightToLeft ? "\u{F0141}" : "\u{F0142}"
            enabled: setting.usable
            opacity: setting.usable ? 1 : settingsBox.offGlyphOpacity
            foreground: panel.foreground
            hoverColor: deletes ? panel.urgent : panel.foreground
            fontFamily: panel.fontFamily
            onHovered: function(on) { if (on) settingsBox.pointAt(setting.modelData) }
            onClicked: settingsBox.click(setting.modelData)
          }
        }
        Component {
          id: protocols
          ButtonGroup {
            options: panel.protocols
            enabled: setting.usable
            opacity: setting.usable ? 1 : panel.metrics.offOpacity
            value: panel.vpn.settingsOld ? "" : panel.vpn.vpnSettings.protocol
            focusable: false
            foreground: panel.foreground
            fontFamily: panel.fontFamily
            fontSize: Style.font.bodySmall
            cursorIndex: setting.hasCursor ? panel.protocolIndex : -1
            onHovered: function(index, on) { if (on) settingsBox.pointAt("protocol", index) }
            onChanged: function(value) { panel.pickProtocol(value) }
          }
        }
        Component {
          id: action
          Button {
            text: setting.says.button || I18n.t("common.open")
            iconText: setting.says.icon
            // As high as the protocol buttons, which have no icon.
            iconSize: Style.font.bodySmall
            // A side between two pixels is blurred with rounded corners.
            width: Math.ceil(implicitWidth)
            enabled: setting.usable
            opacity: setting.usable ? 1 : panel.metrics.offOpacity
            foreground: panel.foreground
            fontFamily: panel.fontFamily
            fontSize: Style.font.bodySmall
            bordered: true
            onHovered: function(on) { if (on) settingsBox.pointAt(setting.modelData) }
            onClicked: panel.activateSetting(setting.modelData)
          }
        }
      }
    }
  }
}
