import QtQuick
import QtQuick.Layouts
import qs.Commons
import qs.Ui
import "../logic/Cli.js" as Cli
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
//   [●●●●●●●●●●●●] [Sign in]          a Continue link or an access token
//   Access token                      the shape of the text, or "Signing in…"
//   the error of the last try, if any
//   Signed out. Your access token ... after a sign-out by token
//   Get an access token               Nord Account's token page
//   Create an account                 `nordvpn register`, handled as the card
ColumnLayout {
  id: signin
  required property var panel
  readonly property Item pasteField: field
  spacing: panel.metrics.row
  // Signed in from outside (the portal's terminal) while it had text: the
  // text must not wait in a hidden field.
  onVisibleChanged: if (!visible) field.text = ""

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

  // A Continue link (the browser's, when NordVPN did not open from it) or
  // an access token, masked. It has the keyboard on this screen, so Ctrl+V
  // works at once; the keys it does not need for its text work as in the
  // search field. Sign in is for the mouse: Enter does what the cursor
  // shows, and the cursor is on this row while the field has text.
  RowLayout {
    Layout.fillWidth: true
    spacing: Style.spacing.md

    TextField {
      id: field
      Layout.fillWidth: true
      foreground: signin.panel.foreground
      password: true
      // The kit's own spacing of the dots reads font.pixelSize inside the
      // font it sets, which Qt reports as a binding loop.
      font.letterSpacing: text.length > 0 ? Math.round(Style.font.body * 0.25) : 0
      inputMethodHints: Qt.ImhSensitiveData | Qt.ImhNoPredictiveText | Qt.ImhNoAutoUppercase
      placeholderText: signin.panel.strings.t(signin.panel.vpn.waitingForBrowser ? "signin.pasteLink" : "signin.pasteToken")
      onTextChanged: signin.panel.pasteChanged(text !== "")
      // Empty, the row has nothing to press: Sign in shows only with text.
      onHoveredChanged: if (hovered && text !== "") signin.point("paste")
      Keys.onPressed: function(event) {
        if (event.key === Qt.Key_Down || event.key === Qt.Key_Up) {
          signin.panel.moveCursor(0, event.key === Qt.Key_Down ? 1 : -1)
          event.accepted = true
        } else if (event.key === Qt.Key_Return || event.key === Qt.Key_Enter) {
          signin.panel.activateCursor()
          event.accepted = true
        } else if (event.key === Qt.Key_Escape) {
          if (text !== "") text = ""
          else signin.panel.close()
          event.accepted = true
        } else if (event.key === Qt.Key_Tab || event.key === Qt.Key_Backtab) {
          signin.panel.switchPanel(event.key === Qt.Key_Backtab ? -1 : 1)
          event.accepted = true
        }
      }
    }
    Button {
      objectName: "signinSubmit"
      visible: field.text !== ""
      Layout.fillHeight: true
      text: signin.panel.strings.t("signin.submit")
      bordered: true
      foreground: signin.panel.foreground
      fontFamily: signin.panel.fontFamily
      fontSize: Style.font.bodySmall
      hasCursor: signin.hasCursor("paste")
      onHovered: function(on) { if (on) signin.point("paste") }
      onClicked: signin.panel.submitPaste()
    }
  }

  // What the field holds, by its shape and never its text; else the
  // sign-in that runs; else, while the browser is out, how to get the link.
  PlainText {
    objectName: "signinCaption"
    readonly property var pasted: field.text !== "" ? Cli.signinArgs(field.text) : null
    Layout.fillWidth: true
    visible: text !== ""
    text: pasted ? panel.strings.t(pasted.error ? pasted.error : (pasted.shape === "link" ? "signin.link" : "signin.token"))
      : panel.vpn.signingIn ? panel.strings.t("signin.working")
      : (panel.vpn.waitingForBrowser && panel.vpn.lastError === "" ? panel.strings.t("signin.linkHelp") : "")
    color: panel.label
    font.pixelSize: Style.font.caption
    wrapMode: Text.WordWrap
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

  // After a sign-out by token: the token is not revoked (the panel never
  // revokes it unasked: it may serve other computers).
  PlainText {
    objectName: "tokenNote"
    Layout.fillWidth: true
    visible: panel.vpn.tokenNote
    text: panel.strings.t("account.tokenValid")
    color: panel.label
    font.pixelSize: Style.font.caption
    wrapMode: Text.WordWrap
  }

  TextButton {
    text: panel.strings.t("signin.tokens")
    iconText: "\u{F0306}"
    hasCursor: signin.hasCursor("tokens")
    onHovered: function(on) { if (on) signin.point("tokens") }
    onClicked: panel.openTokens()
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
