import QtQuick
import qs.Commons
import qs.Ui
import "../logic/Cli.js" as Cli
import "../logic/Labels.js" as Labels

// One more port or range of ports for the allowlist, with TCP, UDP or both.
ListField {
  id: port
  name: "port"
  row: "allowlist-port"
  longest: "65535-65535"
  placeholder: "3000-3010"
  busy: panel.vpn.saving("allowlist") || panel.vpn.saving("lan-discovery")
  entries: panel.vpn.vpnSettings.allowedPorts.map(Cli.portsValue).join(" ")
  read: function(text) { return Cli.newPorts(text, panel.portProtocols, panel.vpn.vpnSettings.allowedPorts) }
  onSubmitted: function(value) { panel.vpn.changeList("allowlist", { kind: "port", add: value }) }
  // As in NordVPN's app, the next one starts with both.
  onAdded: panel.portProtocols = Cli.PORT_PROTOCOLS[0]

  middle: Component {
    // Not the kit's ButtonGroup: its buttons are lower than the field.
    Row {
      id: protocols
      objectName: "portProtocols"
      enabled: !port.off && !port.busy
      spacing: Style.space(2)
      Repeater {
        model: Cli.PORT_PROTOCOLS
        Button {
          required property string modelData
          // A side between two pixels is blurred with rounded corners.
          width: Math.ceil(implicitWidth)
          height: protocols.height
          text: Labels.portProtocols(modelData)
          selected: modelData === port.panel.portProtocols
          bordered: true
          foreground: port.panel.foreground
          fontFamily: port.panel.fontFamily
          fontSize: Style.font.bodySmall
          onHovered: function(on) { if (on) port.pointed() }
          onClicked: port.panel.portProtocols = modelData
        }
      }
    }
  }
}
