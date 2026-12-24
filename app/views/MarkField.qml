import QtQuick
import "../logic/Cli.js" as Cli

// The firewall mark: a field with the one NordVPN has saved, and Save, as in
// NordVPN's app.
ActionField {
  name: "mark"
  longest: "0xffffffff"
  saved: panel.vpn.vpnSettings.firewallMark
  button: panel.strings.t("setting.fwmark.save")
  off: panel.settingOff("fwmark")
  read: function(text) {
    var mark = Cli.firewallMark(text)
    return mark !== "" ? { value: mark } : { error: "setting.fwmark.invalid" }
  }
  onSubmitted: function(value) { panel.vpn.setFirewallMark(value) }
}
