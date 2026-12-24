import QtQuick
import "../logic/Cli.js" as Cli

// One more DNS server: Add sends it with the ones that NordVPN has. The text
// goes only when the server is on the list, so a refused one can be corrected.
ActionField {
  id: dns
  name: "dns"
  longest: "255.255.255.255"
  placeholder: "0.0.0.0"
  button: panel.strings.t("setting.dns-add.add")
  busy: panel.vpn.saving("dns")
  off: !busy && panel.settingOff("dns-add")
  stays: true
  read: function(text) { return Cli.newDnsServer(text, panel.vpn.vpnSettings.dns) }

  property string sent: ""
  readonly property string servers: panel.vpn.vpnSettings.dns.join(" ")
  onSubmitted: function(value) { if (panel.vpn.changeDns({ add: value })) sent = value }
  onServersChanged: {
    if (sent === "" || servers.split(" ").indexOf(sent) === -1) return
    if (text.trim() === sent) text = ""
    sent = ""
  }
  readonly property bool on: panel.customDns
  onOnChanged: if (!on) text = ""
}
