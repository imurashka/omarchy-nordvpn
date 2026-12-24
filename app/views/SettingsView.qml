import QtQuick
import QtQuick.Controls as Controls
import QtQuick.Layouts
import qs.Commons
import qs.Ui
import "../logic/Cli.js" as Cli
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

  readonly property var glyphs: ({
    killswitch: "󰦜",
    autoconnect: "󱘖",
    "autoconnect-place": "\u{F034E}",
    "lan-discovery": "󰌗",
    protection: "󰳈",
    "post-quantum": "󰍁",
    notify: "󰂜",
    tray: "󱂬",
    analytics: "\u{F0128}",
    firewall: "\u{F1A11}",
    fwmark: "\u{F04F9}",
    routing: "\u{F0461}",
    "arp-ignore": "\u{F0209}",
    ech: "\u{F0306}",
    dns: "\u{F01D6}",
    "dns-use": "\u{F01D6}",
    "dns-add": "\u{F0419}",
    security: "\u{F0483}",
    general: "\u{F062E}",
    protocol: "\u{F04E1}",
    defaults: "\u{F099B}",
    account: "\u{F0013}",
    plan: "\u{F019B}"
  })

  // The rows with a button of their own: its text and its glyph.
  readonly property var buttons: ({
    defaults: { text: panel.strings.t("defaults.restore"), icon: "" },
    account: { text: panel.strings.t("account.signOut"), icon: "\u{F0343}" },
    plan: { text: panel.strings.t("plan.manage"), icon: "\u{F03CC}" }
  })

  function glyphOf(id) { return Settings.entry(id) ? "\u{F048B}" : glyphs[id] }
  function titleOf(id) {
    var entry = Settings.entry(id)
    if (entry) return entry.value
    return panel.strings.t(Settings.kind(id) === "button" ? id + ".title" : "setting." + id)
  }
  function descriptionOf(id) {
    if (id === "protocol" || Settings.entry(id)) return ""
    if (id === "defaults") return panel.strings.t("defaults.help")
    if (id === "account") return panel.vpn.email !== "" ? panel.vpn.email : panel.strings.t("account.unknown")
    if (id === "plan") return panel.vpn.subscription !== "" ? panel.vpn.subscription : panel.strings.t("plan.unknown")
    if (id === "autoconnect-place" && panel.autoConnectName !== "") return panel.tr.t("setting.autoconnect-place.set", panel.autoConnectName)
    var set = panel.vpn.vpnSettings
    if (id === "dns") return set.dns.length > 0 ? Cli.distinct(set.dns).join(", ") : panel.strings.t("setting.dns-use.help")
    if (id === "killswitch" && !set.firewall) return panel.strings.t("setting.killswitch.turnOnFirewall")
    if (id === "fwmark" && !set.firewall) return panel.strings.t("setting.killswitch.needsFirewall")
    // What off means, also before it is off; NordVPN does not say it.
    if (id === "routing" && !set.firewall) return panel.strings.t("setting.routing.helpNoFirewall")
    // The command warns when it goes off.
    if (id === "arp-ignore" && !set.arpIgnore) return panel.strings.t("setting.arp-ignore.off")
    if (id === "ech" && set.ech === null) return panel.strings.t("setting.ech.needsWhisper")
    return panel.strings.t("setting." + id + ".help")
  }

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
  function controlOpacity(id) { return panel.settingOff(id) ? panel.metrics.offOpacity : 1 }
  function click(id) {
    var page = panel.settingsPage
    panel.activateSetting(id)
    if (panel.picking || panel.settingsPage !== page || Settings.entry(id)) panel.clickSwapped()
  }
  function pointAt(id) { panel.pointAt("content", { settingIndex: panel.settingIds.indexOf(id) }) }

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
        readonly property bool checked: modelData === "dns-use" ? panel.customDns : Cli.optionOn(panel.vpn.vpnSettings, modelData)
        // The switches and the rows that open something are pressed whole.
        clickable: kind === "switch" || kind === "opens"
        off: kind === "opens" && panel.settingOff(modelData)
        below: kind === "field"
        // A field with a text that cannot be saved.
        wrong: kind === "field" && controlItem !== null && controlItem.invalid
        // NordVPN does not say whether it is on.
        readonly property bool unknown: modelData === "ech" && panel.vpn.vpnSettings.ech === null
        width: settingsColumn.width
        glyph: settingsBox.glyphOf(modelData)
        title: settingsBox.titleOf(modelData)
        description: wrong ? panel.strings.t(controlItem.error) : settingsBox.descriptionOf(modelData)
        note: modelData === "dns-add" ? panel.strings.t("setting.dns-add.note") : ""
        hasCursor: panel.hot("content") && panel.view === "settings" && panel.settingIndex === position
        onHovered: settingsBox.pointAt(modelData)
        onClicked: settingsBox.click(modelData)
        trailing: unknown ? noValue : ({ "switch": switches, opens: opens, protocol: protocols, field: modelData === "fwmark" ? mark : dnsServer, entry: bin, button: action })[kind]

        Component {
          id: switches
          ToggleSwitch {
            checked: setting.checked
            opacity: settingsBox.controlOpacity(setting.modelData)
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
          MarkField { panel: settingsBox.panel; hasCursor: setting.hasCursor; onPointed: settingsBox.pointAt(setting.modelData) }
        }
        Component {
          id: dnsServer
          DnsField { panel: settingsBox.panel; hasCursor: setting.hasCursor; onPointed: settingsBox.pointAt(setting.modelData) }
        }
        Component {
          id: bin
          PanelActionButton {
            objectName: "entryDelete"
            iconText: "\u{F0A7A}"
            opacity: settingsBox.controlOpacity(setting.modelData)
            foreground: panel.foreground
            hoverColor: panel.urgent
            fontFamily: panel.fontFamily
            onClicked: settingsBox.click(setting.modelData)
          }
        }
        Component {
          id: opens
          PanelActionButton {
            iconText: I18n.rightToLeft ? "\u{F0141}" : "\u{F0142}"
            opacity: settingsBox.controlOpacity(setting.modelData)
            foreground: panel.foreground
            fontFamily: panel.fontFamily
            onClicked: settingsBox.click(setting.modelData)
          }
        }
        Component {
          id: protocols
          ButtonGroup {
            options: panel.protocols
            enabled: !panel.settingOff("protocol")
            opacity: settingsBox.controlOpacity("protocol")
            value: panel.vpn.vpnSettings.protocol
            focusable: false
            foreground: panel.foreground
            fontFamily: panel.fontFamily
            fontSize: Style.font.bodySmall
            cursorIndex: setting.hasCursor ? panel.protocolIndex : -1
            onHovered: function(index, on) { if (on) { settingsBox.pointAt("protocol"); panel.protocolIndex = index } }
            onChanged: function(value) { panel.pickProtocol(value) }
          }
        }
        Component {
          id: action
          Button {
            readonly property var face: settingsBox.buttons[setting.modelData]
            text: face.text
            iconText: face.icon
            opacity: settingsBox.controlOpacity(setting.modelData)
            foreground: panel.foreground
            fontFamily: panel.fontFamily
            fontSize: Style.font.bodySmall
            bordered: true
            onClicked: panel.activateSetting(setting.modelData)
          }
        }
      }
    }
  }
}
