import QtQuick
import "../logic/Cli.js" as Cli
import "../logic/Press.js" as Press

// One more subnet for the allowlist. The panel asks before one that deletes
// others or that NordVPN would refuse (Press.subnet).
ListField {
  name: "subnet"
  row: "allowlist-subnet"
  longest: "255.255.255.255/32"
  placeholder: "192.168.1.0/24"
  busy: panel.vpn.saving("allowlist") || panel.vpn.saving("lan-discovery")
  entries: panel.vpn.vpnSettings.allowedSubnets.join(" ")
  read: function(text) { return Cli.newSubnet(text, panel.vpn.vpnSettings.allowedSubnets) }
  onSubmitted: function(value) { panel.take(Press.subnet(value, panel.vpn, panel.tr)) }
}
