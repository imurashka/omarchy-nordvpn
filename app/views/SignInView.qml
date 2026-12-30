import QtQuick
import QtQuick.Layouts
import qs.Commons
import qs.Ui
import "../logic/Labels.js" as Labels
import "../logic/Login.js" as Login

// Logged out, with NordVPN's analytics consent given: the ways to log in,
// none of them in a terminal. The card runs `nordvpn login` in the
// background and opens the page it prints in the browser; the panel closes
// to make room for it, and the card pulses while the panel waits for the
// nordvpn:// handler of NordVPN to sign the client in. The items, top to
// bottom, are `panel.signinItems` (what Enter does on each).
//
//   Kill Switch is blocking ...       with Kill Switch on, or
//   Turn off Kill Switch
//   Kill Switch is off, and stays ... after it was turned off here
//   Turn on Kill Switch
//   [glyph] Log in to NordVPN         the browser card, off with Kill Switch on or while a login runs
//   [●●●●●●●●●●●●] [Log in]           an access token
//   Get an access token               Nord Account's token page, off with Kill Switch on
//   not a token, or "Logging in…"
//   the error of the last try, if any
//   You are logged out. Your access ... after a logout by token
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
  function point(id) { panel.gate.hover("signin", { signinIndex: panel.signinItems.indexOf(id) }) }

  // Kill Switch blocks the browser while the VPN is down, and signed out
  // the VPN cannot come up; the panel has no Settings tab here. The token
  // still works: the daemon's own calls to Nord pass Kill Switch
  // (docs/nordvpn-cli.md). Turned off here, it stays off, and the same
  // button turns it on again, as the checkbox of NordVPN's app does.
  readonly property bool blocked: panel.vpn.killSwitch
  readonly property string killSwitchItem: blocked ? "killSwitchOff" : "killSwitchOn"
  PlainText {
    Layout.fillWidth: true
    visible: signin.blocked || panel.vpn.killSwitchOffHere
    text: panel.strings.t(signin.blocked ? "signin.killSwitch" : "signin.killSwitchStaysOff")
    color: panel.label
    font.pixelSize: Style.font.caption
    wrapMode: Text.WordWrap
  }
  TextButton {
    visible: signin.blocked || panel.vpn.killSwitchOffHere
    text: panel.strings.t(signin.blocked ? "signin.killSwitchOff" : "signin.killSwitchOn")
    iconText: "\u{F099C}"
    opacity: panel.vpn.saving("killswitch") ? panel.metrics.offOpacity : 1
    hasCursor: signin.hasCursor(signin.killSwitchItem)
    onHovered: function(on) { if (on) signin.point(signin.killSwitchItem) }
    // The other button comes under the pointer.
    onClicked: {
      if (panel.gate.second()) return
      panel.vpn.setKillSwitchAtSignIn(!signin.blocked)
      panel.gate.swap()
    }
  }

  Card {
    panel: signin.panel
    Layout.fillWidth: true
    enabled: !signin.blocked && !panel.vpn.signingIn
    opacity: enabled ? 1 : panel.metrics.offOpacity
    glyph: "\u{F0009}"
    title: panel.strings.t("signin.title")
    description: panel.strings.t(panel.vpn.waitingForBrowser ? "signin.waiting" : "signin.help")
    pulsing: panel.vpn.waitingForBrowser
    hasCursor: signin.hasCursor("login")
    onHovered: signin.point("login")
    onClicked: panel.vpn.signInBrowser()
  }

  // An access token, masked. It has the keyboard on this screen, so Ctrl+V
  // works at once; the keys it does not need for its text work as in the
  // search field. Log in is for the mouse: Enter does what the cursor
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
      placeholderText: signin.panel.strings.t("signin.pasteToken")
      // As in the search field (SearchBox.qml).
      horizontalAlignment: TextInput.AlignLeft
      onTextChanged: signin.panel.pasteChanged(text !== "")
      // Empty, the row has nothing to press: Log in shows only with text.
      onHoveredChanged: if (hovered && text !== "") signin.point("paste")
      Keys.onPressed: function(event) {
        if (event.key === Qt.Key_Down || event.key === Qt.Key_Up) {
          signin.panel.moveCursor(0, event.key === Qt.Key_Down ? 1 : -1)
          event.accepted = true
        } else if (event.key === Qt.Key_Return || event.key === Qt.Key_Enter) {
          if (!event.isAutoRepeat) signin.panel.activateCursor()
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

  TextButton {
    enabled: !signin.blocked
    opacity: enabled ? 1 : panel.metrics.offOpacity
    text: panel.strings.t("signin.tokens")
    iconText: "\u{F0306}"
    hasCursor: signin.hasCursor("tokens")
    onHovered: function(on) { if (on) signin.point("tokens") }
    onClicked: panel.openPage(panel.vpn.tokensUrl)
  }

  // The lines that come and go are last, so none of them moves a control.
  // A text that is not a token; else the token login that runs.
  PlainText {
    objectName: "signinCaption"
    readonly property var pasted: field.text !== "" ? Login.accessToken(field.text) : null
    Layout.fillWidth: true
    visible: text !== ""
    text: pasted && pasted.error ? panel.strings.t(pasted.error)
      : panel.vpn.tokenSigningIn ? panel.strings.t("signin.working") : ""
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
