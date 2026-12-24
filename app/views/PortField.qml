import QtQuick
import qs.Commons
import qs.Ui
import "../logic/Cli.js" as Cli
import "../logic/Labels.js" as Labels

// One more port or range of ports for the allowlist, with TCP, UDP or both.
ListField {
  id: port
  name: "port"
  longest: "65535-65535"
  placeholder: "3000-3010"
  busy: panel.vpn.saving("allowlist")
  off: !busy && panel.settingOff("allowlist-port")
  on: panel.allowlistOn
  entries: panel.vpn.vpnSettings.allowedPorts.map(Cli.portsValue).join(" ")
  read: function(text) { return Cli.newPorts(text, panel.portProtocols, panel.vpn.vpnSettings.allowedPorts) }
  onSubmitted: function(value) { panel.vpn.changeList("allowlist", { kind: "port", add: value }) }
  // As in NordVPN's app, the next one starts with both.
  onAdded: panel.portProtocols = Cli.PORT_PROTOCOLS[0]

  middle: Component {
    ButtonGroup {
      objectName: "portProtocols"
      options: Cli.PORT_PROTOCOLS.map(function(p) { return { value: p, label: Labels.portProtocols(p) } })
      enabled: !port.off && !port.busy
      value: port.panel.portProtocols
      focusable: false
      foreground: port.panel.foreground
      fontFamily: port.panel.fontFamily
      fontSize: Style.font.bodySmall
      spacing: Style.space(2)
      onHovered: function(index, on) { if (on) port.pointed() }
      onChanged: function(value) { port.panel.portProtocols = value }
    }
  }
}
