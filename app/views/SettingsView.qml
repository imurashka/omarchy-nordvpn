import QtQuick
import QtQuick.Controls as Controls
import QtQuick.Layouts
import qs.Commons
import qs.Ui
import "../logic/Cli.js" as Cli

// The Settings tab: the client's switches, with the place of auto-connect
// under its switch, the protocol, Restore defaults, the account and its plan,
// in the order of the panel's settingIds.
ScrollBox {
  id: settingsBox
  Layout.leftMargin: -panel.metrics.gutter - (LayoutMirroring.enabled ? panel.metrics.listScrollReach : 0)
  Layout.rightMargin: -panel.metrics.gutter - (LayoutMirroring.enabled ? 0 : panel.metrics.listScrollReach)
  rightMargin: leftMargin + panel.metrics.listScrollGutter
  contentHeight: settingsColumn.implicitHeight
  Controls.ScrollBar.vertical: ListScrollBar { list: settingsBox; panel: settingsBox.panel }

  readonly property var toggleGlyphs: ({
    killswitch: "󰦜",
    autoconnect: "󱘖",
    "autoconnect-place": "\u{F034E}",
    "lan-discovery": "󰌗",
    protection: "󰳈",
    "post-quantum": "󰍁",
    notify: "󰂜",
    tray: "󱂬",
    analytics: "\u{F0128}"
  })

  // The rows that are pressed whole: the switches and the place.
  readonly property var pressIds: panel.settingIds.slice(0, panel.settingIds.indexOf("protocol"))

  function rowAt(index) {
    if (index < pressIds.length) return toggles.itemAt(index)
    return ({ protocol: protocolRow, defaults: defaultsRow, account: accountRow, plan: planRow })[panel.settingIds[index]] || null
  }
  function cursorOn(id) { return panel.hot("content") && panel.view === "settings" && panel.settingIds[panel.settingIndex] === id }
  function controlOpacity(id) { return panel.settingOff(id) ? panel.metrics.offOpacity : 1 }
  function click(id) {
    panel.activateSetting(id)
    if (id === "autoconnect-place" && panel.picking) panel.clickSwapped()
  }
  function pointAt(id) { panel.pointAt("content", { settingIndex: panel.settingIds.indexOf(id) }) }

  Column {
    id: settingsColumn
    width: settingsBox.contentWidth
    spacing: panel.metrics.row

    Repeater {
      id: toggles
      model: settingsBox.pressIds
      SettingRow {
        id: toggle
        panel: settingsBox.panel
        required property string modelData
        // It opens the list of places and switches nothing.
        readonly property bool isPlace: modelData === "autoconnect-place"
        readonly property bool checked: Cli.optionOn(panel.vpn.vpnSettings, modelData)
        off: isPlace && panel.settingOff(modelData)
        width: settingsColumn.width
        glyph: settingsBox.toggleGlyphs[modelData]
        clickable: true
        title: panel.strings.t("setting." + modelData)
        description: isPlace && panel.autoConnectName !== "" ? panel.tr.t("setting.autoconnect-place.set", panel.autoConnectName)
          : panel.strings.t(modelData === "killswitch" && !panel.vpn.vpnSettings.firewall ? "setting.killswitch.needsFirewall" : "setting." + modelData + ".help")
        hasCursor: settingsBox.cursorOn(modelData)
        onHovered: settingsBox.pointAt(modelData)
        onClicked: settingsBox.click(modelData)
        trailing: isPlace ? opens : switches
        Component {
          id: switches
          ToggleSwitch {
            checked: toggle.checked
            opacity: settingsBox.controlOpacity(toggle.modelData)
            foreground: panel.foreground
            interactive: false
          }
        }
        Component {
          id: opens
          PanelActionButton {
            iconText: I18n.rightToLeft ? "\u{F0141}" : "\u{F0142}"
            opacity: settingsBox.controlOpacity(toggle.modelData)
            foreground: panel.foreground
            fontFamily: panel.fontFamily
            onClicked: settingsBox.click(toggle.modelData)
          }
        }
      }
    }

    SettingRow {
      panel: settingsBox.panel
      id: protocolRow
      width: settingsColumn.width
      glyph: "󰓡"
      title: panel.strings.t("setting.protocol")
      hasCursor: settingsBox.cursorOn("protocol")
      onHovered: settingsBox.pointAt("protocol")
      trailing: Component {
        ButtonGroup {
          options: panel.protocols
          enabled: !panel.settingOff("protocol")
          opacity: settingsBox.controlOpacity("protocol")
          value: panel.vpn.vpnSettings.protocol
          focusable: false
          foreground: panel.foreground
          fontFamily: panel.fontFamily
          fontSize: Style.font.bodySmall
          cursorIndex: protocolRow.hasCursor ? panel.protocolIndex : -1
          onHovered: function(index, on) { if (on) { settingsBox.pointAt("protocol"); panel.protocolIndex = index } }
          onChanged: function(value) { panel.pickProtocol(value) }
        }
      }
    }

    SettingRow {
      panel: settingsBox.panel
      id: defaultsRow
      width: settingsColumn.width
      glyph: "\u{F099B}"
      title: panel.strings.t("defaults.title")
      description: panel.strings.t("defaults.help")
      hasCursor: settingsBox.cursorOn("defaults")
      onHovered: settingsBox.pointAt("defaults")
      trailing: Component {
        Button {
          text: panel.strings.t("defaults.restore")
          opacity: settingsBox.controlOpacity("defaults")
          foreground: panel.foreground
          fontFamily: panel.fontFamily
          fontSize: Style.font.bodySmall
          bordered: true
          onClicked: panel.activateSetting("defaults")
        }
      }
    }

    SettingRow {
      panel: settingsBox.panel
      id: accountRow
      width: settingsColumn.width
      glyph: "󰀓"
      title: panel.strings.t("account.title")
      description: panel.vpn.email !== "" ? panel.vpn.email : panel.strings.t("account.unknown")
      hasCursor: settingsBox.cursorOn("account")
      onHovered: settingsBox.pointAt("account")
      trailing: Component {
        Button {
          text: panel.strings.t("account.signOut")
          opacity: settingsBox.controlOpacity("account")
          iconText: "\u{F0343}"
          foreground: panel.foreground
          fontFamily: panel.fontFamily
          fontSize: Style.font.bodySmall
          bordered: true
          onClicked: panel.activateSetting("account")
        }
      }
    }

    SettingRow {
      panel: settingsBox.panel
      id: planRow
      width: settingsColumn.width
      glyph: "\u{F019B}"
      title: panel.strings.t("plan.title")
      description: panel.vpn.subscription !== "" ? panel.vpn.subscription : panel.strings.t("plan.unknown")
      hasCursor: settingsBox.cursorOn("plan")
      onHovered: settingsBox.pointAt("plan")
      trailing: Component {
        Button {
          text: panel.strings.t("plan.manage")
          iconText: "\u{F03CC}"
          foreground: panel.foreground
          fontFamily: panel.fontFamily
          fontSize: Style.font.bodySmall
          bordered: true
          onClicked: panel.activateSetting("plan")
        }
      }
    }
  }
}
