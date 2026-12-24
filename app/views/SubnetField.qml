import QtQuick
import "../logic/Cli.js" as Cli

// One more subnet for the allowlist. The panel asks before one that deletes
// others or that NordVPN would refuse (Panel.addSubnet).
ListField {
  name: "subnet"
  row: "allowlist-subnet"
  longest: "255.255.255.255/32"
  placeholder: "192.168.1.0/24"
  busy: panel.vpn.saving("allowlist") || panel.vpn.saving("lan-discovery")
  off: !busy && panel.settingOff(row)
  entries: panel.vpn.vpnSettings.allowedSubnets.join(" ")
  read: function(text) { return Cli.newSubnet(text, panel.vpn.vpnSettings.allowedSubnets) }
  onSubmitted: function(value) { panel.addSubnet(value) }
}
