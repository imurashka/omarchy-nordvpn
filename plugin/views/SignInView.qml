import QtQuick
import QtQuick.Layouts
import qs.Commons
import qs.Ui
import "../logic/Labels.js" as Labels

// Signed out, with NordVPN's analytics consent given: the ways to sign in,
// none of them in a terminal. The card runs `nordvpn login` in the
// background and opens the page it prints in the browser; the panel closes
// to make room for it, and the card pulses while the panel waits for the
// browser's nordvpn:// link to sign the client in. The items, top to
// bottom, are `panel.signinItems` (what Enter does on each).
//
//   [glyph] Sign in to NordVPN        the browser card
//   Kill Switch is on, so ...         only with Kill Switch on
//   Turn off Kill Switch
//   the error of the last try, if any
//   Create an account                 `nordvpn register`, handled as the card
ColumnLayout {
  id: signin
  required property var panel
  spacing: panel.metrics.row

  readonly property bool hot: panel.hot("signin")
  function hasCursor(id) { return hot && panel.signinItems[panel.signinIndex] === id }
  function point(id) { panel.pointAt("signin", { signinIndex: panel.signinItems.indexOf(id) }) }

  Card {
    panel: signin.panel
    Layout.fillWidth: true
    glyph: "\u{F0009}"
    title: panel.strings.t("signin.title")
    description: panel.strings.t(panel.vpn.waitingForBrowser ? "signin.waiting" : "signin.help")
    pulsing: panel.vpn.waitingForBrowser
    hasCursor: signin.hasCursor("login")
    onHovered: signin.point("login")
    onClicked: panel.vpn.signInBrowser(false)
  }

  // Kill Switch blocks the browser while the VPN is down, and signed out
  // the VPN cannot come up; the panel has no Settings tab here.
  PlainText {
    Layout.fillWidth: true
    Layout.topMargin: panel.metrics.row
    visible: panel.vpn.vpnSettings.killSwitch
    text: panel.strings.t("signin.killSwitch")
    color: panel.label
    font.pixelSize: Style.font.caption
    wrapMode: Text.WordWrap
  }
  TextButton {
    visible: panel.vpn.vpnSettings.killSwitch
    text: panel.strings.t("signin.killSwitchOff")
    iconText: "\u{F099C}"
    hasCursor: signin.hasCursor("killSwitchOff")
    onHovered: function(on) { if (on) signin.point("killSwitchOff") }
    onClicked: panel.vpn.setOption("killswitch", false)
  }

  // The last try failed: a `signin.*` key or the client's words, never markup.
  PlainText {
    objectName: "signinError"
    Layout.fillWidth: true
    visible: text !== ""
    text: Labels.errorText(panel.vpn.lastError, panel.tr)
    color: panel.urgent
    font.pixelSize: Style.font.caption
    wrapMode: Text.WordWrap
    maximumLineCount: 3
    elide: Text.ElideRight
  }

  TextButton {
    text: panel.strings.t("signin.register")
    iconText: "\u{F0014}"
    hasCursor: signin.hasCursor("register")
    onHovered: function(on) { if (on) signin.point("register") }
    onClicked: panel.vpn.signInBrowser(true)
  }

  component TextButton: Button {
    Layout.alignment: Qt.AlignLeft
    foreground: signin.panel.foreground
    fontFamily: signin.panel.fontFamily
    fontSize: Style.font.bodySmall
  }

  component PlainText: Text {
    textFormat: Text.PlainText
    horizontalAlignment: Text.AlignLeft
    color: signin.panel.foreground
    font.family: signin.panel.fontFamily
  }
}
