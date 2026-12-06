import QtQuick
import QtQuick.Controls
import QtQuick.Layouts
import qs.Commons
import qs.Ui
import "Labels.js" as Labels
import "Cli.js" as Cli

// The Settings tab: the client's switches, the protocol and the account,
// one card each, in the order of the panel's settingIds.
ScrollBox {
  id: settingsBox
  contentHeight: settingsColumn.implicitHeight

  function rowAt(index) {
    if (index < panel.toggleIds.length) return toggles.itemAt(index)
    return panel.settingIds[index] === "protocol" ? protocolCard : (panel.settingIds[index] === "account" ? accountCard : null)
  }
  function cursorOn(id) { return panel.hot("content") && panel.view === "settings" && panel.settingIds[panel.settingIndex] === id }
  function pointAt(id) { panel.pointAt("content", { settingIndex: panel.settingIds.indexOf(id) }) }

  ColumnLayout {
    id: settingsColumn
    width: parent.width
    spacing: panel.metrics.row

    Repeater {
      id: toggles
      model: panel.toggleIds
      Card {
        panel: settingsBox.panel
        id: toggleCard
        required property string modelData
        Layout.fillWidth: true
        title: panel.strings.t("setting." + modelData)
        description: modelData === "autoconnect" ? Labels.autoConnectText(panel.vpn.vpnSettings, panel.lastTarget, panel.tr) : panel.strings.t("setting." + modelData + ".help")
        hasCursor: settingsBox.cursorOn(modelData)
        onHovered: settingsBox.pointAt(modelData)
        onClicked: panel.activateSetting(modelData)
        // The card owns the click; the switch only shows the state.
        trailing: Component {
          ToggleSwitch {
            checked: Cli.optionOn(panel.vpn.vpnSettings, toggleCard.modelData)
            interactive: false
            foreground: panel.foreground
          }
        }
      }
    }

    Card {
      panel: settingsBox.panel
      id: protocolCard
      Layout.fillWidth: true
      title: panel.strings.t("setting.protocol")
      clickable: false
      hasCursor: settingsBox.cursorOn("protocol")
      onHovered: settingsBox.pointAt("protocol")
      below: Component {
        ButtonGroup {
          options: panel.protocols
          value: panel.vpn.vpnSettings.protocol
          focusable: false
          foreground: panel.foreground
          fontFamily: panel.fontFamily
          fontSize: Style.font.bodySmall
          cursorIndex: protocolCard.hasCursor ? panel.protocolIndex : -1
          onHovered: function(index, on) { if (on) { settingsBox.pointAt("protocol"); panel.protocolIndex = index } }
          onChanged: function(value) { panel.vpn.setProtocol(value) }
        }
      }
    }

    Card {
      panel: settingsBox.panel
      id: accountCard
      Layout.fillWidth: true
      title: panel.strings.t("account.title")
      description: panel.vpn.subscription !== "" ? panel.strings.t("account.subscription").arg(panel.vpn.subscription) : panel.strings.t("account.unknown")
      clickable: false
      hasCursor: settingsBox.cursorOn("account")
      onHovered: settingsBox.pointAt("account")
      trailing: Component {
        Button {
          text: panel.strings.t("account.signOut")
          iconText: "\u{F0343}"
          foreground: panel.foreground
          fontFamily: panel.fontFamily
          fontSize: Style.font.bodySmall
          bordered: true
          onClicked: panel.confirmingSignOut = true
        }
      }
    }
  }
}
