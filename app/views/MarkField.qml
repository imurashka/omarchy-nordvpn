import QtQuick
import "../logic/Cli.js" as Cli

// The firewall mark: a field with the one NordVPN has saved, and Save, as in
// NordVPN's app.
ActionField {
  name: "mark"
  row: "fwmark"
  longest: "0xffffffff"
  saved: panel.vpn.vpnSettings.firewallMark
  button: panel.strings.t("setting.fwmark.save")
  busy: panel.vpn.saving("fwmark")
  off: !busy && panel.settingOff(row)
  read: function(text) {
    var mark = Cli.firewallMark(text)
    return mark !== "" ? { value: mark } : { error: "setting.fwmark.invalid" }
  }
  onSubmitted: function(value) { panel.vpn.setFirewallMark(value) }
}
