import QtQuick
import qs.Commons
import qs.Ui
import "../logic/Cli.js" as Cli

// The firewall mark: a field with the one NordVPN has saved, and Save, as in
// NordVPN's app. Enter on the row puts the keyboard in the field, and there it
// saves; Esc puts the saved mark back and leaves the field, the arrows leave it.
Row {
  id: mark
  required property var panel
  property bool hasCursor: false
  signal pointed()

  readonly property string saved: panel.vpn.vpnSettings.firewallMark
  // The mark that the field was given, not typed.
  property string given: ""
  readonly property string typed: Cli.firewallMark(input.text)
  readonly property bool off: panel.settingOff("fwmark")
  readonly property bool invalid: !off && input.text !== "" && input.text !== given && typed === ""
  readonly property bool savable: !off && typed !== "" && typed !== saved

  spacing: Style.spacing.md
  opacity: off ? panel.metrics.offOpacity : 1

  // Another mark from NordVPN replaces the old one and the one just saved, not
  // one that is being typed.
  onSavedChanged: if (input.text === given || typed === saved) reset()
  Component.onCompleted: reset()

  function reset() {
    given = saved
    input.text = saved
  }
  function edit() {
    input.forceActiveFocus()
    input.selectAll()
  }
  function leave() { panel.keyCatcher.forceActiveFocus() }
  function save() {
    if (invalid || off) return
    if (savable) panel.vpn.setFirewallMark(typed)
    else reset()
    leave()
  }

  TextField {
    id: input
    objectName: "markField"
    // Room for the longest mark.
    width: Math.ceil(longest.advanceWidth) + leftPadding + rightPadding + Style.space(8)
    foreground: mark.panel.foreground
    font.family: mark.panel.fontFamily
    font.pixelSize: Style.font.bodySmall
    enabled: !mark.panel.settingOff("fwmark")
    maximumLength: 40
    inputMethodHints: Qt.ImhNoPredictiveText | Qt.ImhNoAutoUppercase
    // A number reads from the left in every language.
    horizontalAlignment: TextInput.AlignLeft
    LayoutMirroring.enabled: false
    onHoveredChanged: if (hovered) mark.pointed()
    onActiveFocusChanged: if (!activeFocus && text === "") mark.reset()
    TextMetrics { id: longest; font: input.font; text: "0xffffffff" }
    Keys.onPressed: function(event) {
      if (event.key === Qt.Key_Return || event.key === Qt.Key_Enter) mark.save()
      else if (event.key === Qt.Key_Escape) {
        mark.reset()
        mark.leave()
      } else if (event.key === Qt.Key_Down || event.key === Qt.Key_Up) {
        mark.leave()
        mark.panel.moveCursor(0, event.key === Qt.Key_Down ? 1 : -1)
      } else if (event.key === Qt.Key_Tab || event.key === Qt.Key_Backtab) mark.panel.switchPanel(event.key === Qt.Key_Backtab ? -1 : 1)
      else return
      event.accepted = true
    }
  }
  Button {
    objectName: "markSave"
    height: input.height
    text: mark.panel.strings.t("setting.fwmark.save")
    enabled: mark.savable
    // The row is dimmed whole while the field is off.
    opacity: mark.savable || mark.off ? 1 : mark.panel.metrics.offOpacity
    bordered: true
    foreground: mark.panel.foreground
    fontFamily: mark.panel.fontFamily
    fontSize: Style.font.bodySmall
    onHovered: function(on) { if (on) mark.pointed() }
    onClicked: mark.save()
  }
}
