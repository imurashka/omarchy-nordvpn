import QtQuick
import QtQuick.Controls as Controls
import QtQuick.Layouts
import qs.Commons
import qs.Commons as Commons
import qs.Ui
import "../logic/Labels.js" as Labels
import "../logic/Settings.js" as Settings

// The Settings tab and its pages: the rows of the panel's settingIds, each with
// what its kind has at the end (Settings.js).
ScrollBox {
  id: settingsBox
  Layout.leftMargin: -panel.metrics.gutter - (LayoutMirroring.enabled ? panel.metrics.listScrollReach : 0)
  Layout.rightMargin: -panel.metrics.gutter - (LayoutMirroring.enabled ? 0 : panel.metrics.listScrollReach)
  rightMargin: leftMargin + panel.metrics.listScrollGutter
  contentHeight: settingsColumn.implicitHeight
  Controls.ScrollBar.vertical: ListScrollBar { list: settingsBox; panel: settingsBox.panel }

  // The rows of a page that has just opened may not have their places yet.
  function rowAt(index) {
    settingsColumn.forceLayout()
    return index < settingRows.count ? settingRows.itemAt(index) : entryRows.itemAt(index - settingRows.count)
  }
  // Puts the keyboard into the field of a row.
  function edit(index) {
    var row = rowAt(index)
    if (row && row.controlItem) row.controlItem.edit()
  }
  // The fields of the page. One that is typed in is a row's id, or "".
  function fields() {
    var out = []
    for (var i = 0; i < settingRows.count; i++) {
      var row = settingRows.itemAt(i)
      if (row && row.kind === "field" && row.controlItem) out.push(row.controlItem)
    }
    return out
  }
  function typedIn() {
    var field = fields().filter(function(f) { return f.typing })[0]
    return field ? field.row : ""
  }
  // The kit darkens the glyph of a button that is off. On a light theme that is
  // no dimming.
  readonly property real offGlyphOpacity: Util.luminance(panel.foreground) > Util.luminance(Commons.Color.background) ? 1 : panel.metrics.offOpacity
  function click(id) {
    var page = panel.settingsPage
    panel.activateSetting(id)
    if (panel.settingsPage !== page || Settings.entry(id)) panel.clickSwapped()
  }
  // Beside the protocol buttons the cursor is on the protocol in use, as by keys.
  function pointAt(id, protocol) {
    var at = { settingIndex: panel.settingIds.indexOf(id) }
    if (id === "protocol") at.protocolIndex = protocol === undefined ? Labels.protocolIndex(panel.vpn.vpnSettings.protocol) : protocol
    panel.pointAt("content", at)
  }

  // Takes the second click of a double click that has opened or closed a page, or
  // deleted a row:
  // it is meant for nothing that has come under the pointer. Any other press
  // goes to the row under it.
  MouseArea {
    z: 1
    width: settingsBox.contentWidth
    height: settingsColumn.height
    onPressed: function(mouse) { mouse.accepted = panel.secondClick() }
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
        // A field with a text that cannot be saved.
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
        trailing: unknown ? noValue : ({ "switch": switches, opens: opens, protocol: protocols, field: { fwmark: mark, "dns-add": dnsServer, "allowlist-port": port, "allowlist-subnet": subnet }[modelData], entry: bin, button: action, info: null })[kind]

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
          Text {
            textFormat: Text.PlainText
            text: "—"
            width: Math.ceil(implicitWidth)
            opacity: panel.metrics.offOpacity
            color: panel.foreground
            font.family: panel.fontFamily
            font.pixelSize: Style.font.body
          }
        }
        Component {
          id: mark
          MarkField { panel: settingsBox.panel; onPointed: settingsBox.pointAt(setting.modelData) }
        }
        Component {
          id: dnsServer
          DnsField { panel: settingsBox.panel; onPointed: settingsBox.pointAt(setting.modelData) }
        }
        Component {
          id: port
          PortField { panel: settingsBox.panel; onPointed: settingsBox.pointAt(setting.modelData) }
        }
        Component {
          id: subnet
          SubnetField { panel: settingsBox.panel; onPointed: settingsBox.pointAt(setting.modelData) }
        }
        Component {
          id: bin
          PanelActionButton {
            objectName: "entryDelete"
            iconText: "\u{F0A7A}"
            enabled: setting.usable
            opacity: setting.usable ? 1 : settingsBox.offGlyphOpacity
            foreground: panel.foreground
            hoverColor: panel.urgent
            fontFamily: panel.fontFamily
            onHovered: function(on) { if (on) settingsBox.pointAt(setting.modelData) }
            onClicked: settingsBox.click(setting.modelData)
          }
        }
        Component {
          id: opens
          PanelActionButton {
            iconText: I18n.rightToLeft ? "\u{F0141}" : "\u{F0142}"
            enabled: setting.usable
            opacity: setting.usable ? 1 : settingsBox.offGlyphOpacity
            foreground: panel.foreground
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
