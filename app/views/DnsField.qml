import QtQuick
import "../logic/Cli.js" as Cli

// One more DNS server, sent with the ones that NordVPN has.
ListField {
  name: "dns"
  longest: "255.255.255.255"
  placeholder: "0.0.0.0"
  busy: panel.vpn.saving("dns")
  off: !busy && panel.settingOff("dns-add")
  on: panel.customDns
  entries: panel.vpn.vpnSettings.dns.join(" ")
  read: function(text) { return Cli.newDnsServer(text, panel.vpn.vpnSettings.dns) }
  onSubmitted: function(value) { panel.vpn.changeList("dns", { add: value }) }
}
