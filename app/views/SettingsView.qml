import QtQuick
import QtQuick.Controls as Controls
import QtQuick.Layouts
import qs.Commons
import qs.Commons as Commons
import qs.Ui
import "../logic/Cli.js" as Cli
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
    allowlist: "\u{F05C7}",
    "allowlist-use": "\u{F05C7}",
    "allowlist-port": "\u{F0419}",
    "allowlist-subnet": "\u{F0419}",
    security: "\u{F0483}",
    general: "\u{F062E}",
    protocol: "\u{F04E1}",
    defaults: "\u{F099B}",
    account: "\u{F0013}",
    plan: "\u{F019B}",
    "account-details": "\u{F02FD}",
    "account-created": "\u{F00ED}",
    "dedicated-ip": "\u{F0A60}",
    "dedicated-server": "\u{F048B}",
    mfa: "\u{F033E}",
    terms: "\u{F0219}",
    renewal: "\u{F0219}",
    privacy: "\u{F0219}"
  })

  // The rows with a button of their own: its text and its glyph. Open is
  // Omarchy's own word.
  readonly property var openButton: ({ text: I18n.t("common.open"), icon: "\u{F03CC}" })
  readonly property var buttons: ({
    defaults: { text: panel.strings.t("defaults.restore"), icon: "" },
    account: { text: panel.strings.t("account.signOut"), icon: "\u{F0343}" },
    plan: { text: panel.strings.t("plan.manage"), icon: "\u{F03CC}" },
    terms: openButton,
    renewal: openButton,
    privacy: openButton
  })

  readonly property var entryGlyphs: ({ dns: "\u{F048B}", port: "\u{F0200}", subnet: "\u{F0317}" })

  function glyphOf(id) {
    var entry = Settings.entry(id)
    return entry ? entryGlyphs[entry.list] : glyphs[id]
  }
  // The titles that are no text of their own: names, the same in every
  // language, and the link of the consent step.
  readonly property var titles: ({ "dedicated-ip": "Dedicated IP", "dedicated-server": "Dedicated Server", privacy: panel.strings.t("consent.policy") })
  function titleOf(id) {
    var entry = Settings.entry(id)
    if (entry) return entry.list === "port" ? entry.value.split("/")[0] : entry.value
    return titles[id] || panel.strings.t(Settings.kind(id) === "button" ? id + ".title" : "setting." + id)
  }
  function dnsBlocked(id) {
    var entry = Settings.entry(id)
    return entry !== null && entry.list === "dns" && Cli.dnsBlocked(entry.value, panel.vpn.vpnSettings)
  }
  readonly property var placeSet: panel.autoConnectNames.map(function(name) { return panel.tr.t("setting.autoconnect-place.set", name) })
  // What is on the allowlist, and two shorter forms; empty while nothing is.
  readonly property var allowlistSaid: {
    var titles = panel.vpn.settingsOld ? [] : Settings.entries("allowlist", panel.vpn.vpnSettings).map(titleOf)
    return titles.length > 0 ? [10, 4, 2].map(function(n) { return Labels.some(titles, n) }) : []
  }
  function descriptionOf(id) {
    var entry = Settings.entry(id)
    if (entry && entry.list === "port") return Labels.portProtocols(entry.value.split("/")[1])
    if (dnsBlocked(id)) return panel.strings.t("setting.dns.blocked")
    if (id === "protocol" || entry) return ""
    if (id === "defaults") return panel.strings.t("defaults.help")
    // The range and the kind need no word of any language.
    if (id === "allowlist-port") return "1 - 65535"
    if (id === "allowlist-subnet") return "IPv4"
    if (id === "account") return panel.vpn.email !== "" ? panel.vpn.email : panel.strings.t("account.unknown")
    if (id === "plan") return panel.vpn.subscription !== "" ? panel.vpn.subscription : panel.strings.t("plan.unknown")
    if (Settings.kind(id) === "info") return panel.vpn.accountDetails[id] || "—"
    if (panel.vpn.legalUrls[id]) return "my.nordaccount.com"
    if (id === "autoconnect-place" && placeSet.length > 0) return placeSet[0]
    // With auto-connect off no place is saved, and there is nothing to say.
    if (id === "autoconnect-place") return panel.vpn.settingsOld || !panel.vpn.vpnSettings.autoConnect ? "" : panel.strings.t("setting.autoconnect-place.unsaid")
    // While the settings cannot be read, a line that hangs on no value.
    var set = panel.vpn.settingsOld ? { dns: [], allowedPorts: [], allowedSubnets: [], firewall: true, arpIgnore: true, ech: false, tray: true } : panel.vpn.vpnSettings
    if (id === "dns") return set.dns.length > 0 ? Cli.distinct(set.dns).join(", ") : panel.strings.t("setting.dns-use.help")
    if (id === "allowlist") return allowlistSaid[0] || panel.strings.t("setting.allowlist-use.help")
    if (id === "killswitch" && !set.firewall) return panel.strings.t("setting.killswitch.turnOnFirewall")
    if (id === "fwmark" && !set.firewall) return panel.strings.t("setting.killswitch.needsFirewall")
    // What off means, also before it is off; NordVPN does not say it.
    if (id === "routing" && !set.firewall) return panel.strings.t("setting.routing.helpNoFirewall")
    // The command warns when it goes off.
    if (id === "arp-ignore" && !set.arpIgnore) return panel.strings.t("setting.arp-ignore.off")
    if (id === "ech" && set.ech === null) return panel.strings.t("setting.ech.needsWhisper")
    // Only the client's tray icon sends the notifications.
    if (id === "notify" && !set.tray) return panel.strings.t("setting.notify.needsTray")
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
    if (panel.picking || panel.settingsPage !== page || Settings.entry(id)) panel.clickSwapped()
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
        readonly property bool checked: modelData === "dns-use" ? panel.customDns : modelData === "allowlist-use" ? panel.allowlistOn : Cli.optionOn(panel.vpn.vpnSettings, modelData)
        // The switches and the rows that open something are pressed whole.
        clickable: kind === "switch" || kind === "opens"
        usable: !panel.settingOff(modelData)
        off: kind === "opens" && !usable
        below: kind === "field"
        // A field with a text that cannot be saved.
        readonly property bool invalid: kind === "field" && controlItem !== null && controlItem.invalid
        wrong: invalid || settingsBox.dnsBlocked(modelData)
        // NordVPN does not say whether it is on, or its settings cannot be read.
        readonly property bool unknown: (kind === "switch" && panel.vpn.settingsOld) || (modelData === "ech" && panel.vpn.vpnSettings.ech === null)
        width: settingsColumn.width
        glyph: settingsBox.glyphOf(modelData)
        title: settingsBox.titleOf(modelData)
        description: invalid ? panel.strings.t(controlItem.error) : settingsBox.descriptionOf(modelData)
        shorter: ({ "autoconnect-place": settingsBox.placeSet, allowlist: settingsBox.allowlistSaid }[modelData] || []).slice(1)
        note: modelData === "dns-add" || modelData === "allowlist-port" ? panel.strings.t("setting." + modelData + ".note") : ""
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
            readonly property var face: settingsBox.buttons[setting.modelData]
            text: face.text
            iconText: face.icon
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
