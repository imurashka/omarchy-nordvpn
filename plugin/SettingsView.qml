import QtQuick
import qs.Commons
import qs.Ui
import "Labels.js" as Labels
import "Cli.js" as Cli

// The Settings tab: the client's switches, the protocol
// and the account, in the order of the panel's settingIds.
ScrollBox {
  id: settingsBox
  contentHeight: settingsColumn.implicitHeight
  readonly property int slots: 5
  readonly property real cardHeight: (panel.metrics.tabHeight - (slots - 1) * settingsColumn.spacing) / slots

  function rowAt(index) {
    if (index < panel.toggleIds.length) return toggles.itemAt(index)
    return panel.settingIds[index] === "protocol" ? protocolCard : (panel.settingIds[index] === "account" ? accountCard : null)
  }
  function cursorOn(id) { return panel.hot("content") && panel.view === "settings" && panel.settingIds[panel.settingIndex] === id }
  function pointAt(id) { panel.pointAt("content", { settingIndex: panel.settingIds.indexOf(id) }) }

  Column {
    id: settingsColumn
    width: parent.width
    spacing: panel.metrics.row

    Repeater {
      id: toggles
      model: panel.toggleIds
      Card {
        id: toggle
        panel: settingsBox.panel
        required property string modelData
        readonly property bool checked: Cli.optionOn(panel.vpn.vpnSettings, modelData)
        width: settingsColumn.width
        slotHeight: settingsBox.cardHeight
        title: panel.strings.t("setting." + modelData)
        description: modelData === "autoconnect" ? Labels.autoConnectText(panel.vpn.vpnSettings, panel.lastTarget, panel.tr, panel.autoConnectTarget) : panel.strings.t("setting." + modelData + ".help")
        hasCursor: settingsBox.cursorOn(modelData)
        onHovered: settingsBox.pointAt(modelData)
        onClicked: panel.activateSetting(modelData)
        trailing: Component {
          ToggleSwitch {
            checked: toggle.checked
            foreground: panel.foreground
            interactive: false
          }
        }
      }
    }

    Card {
      panel: settingsBox.panel
      id: protocolCard
      width: settingsColumn.width
      slotHeight: settingsBox.cardHeight
      allowStacking: true
      title: panel.strings.t("setting.protocol")
      clickable: false
      hasCursor: settingsBox.cursorOn("protocol")
      onHovered: settingsBox.pointAt("protocol")
      trailing: Component {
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
      width: settingsColumn.width
      slotHeight: settingsBox.cardHeight
      allowStacking: true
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
