import QtQuick
import QtQuick.Layouts
import qs.Commons
import qs.Ui

// The panel's head: the state's glyph; "NordVPN" with the protocol beside
// it, small and grey; under it a small flag and where you are, the state,
// or the last action's error in the urgent color. There is no power switch: the buttons under the map (MainAction)
// connect, pause and disconnect.
RowLayout {
  id: hero
  required property var panel
  spacing: Style.spacing.lg

  Text {
    id: glyph
    Layout.alignment: Qt.AlignVCenter
    textFormat: Text.PlainText
    text: panel.barGlyph
    color: panel.vpn.blocked || panel.vpn.problem !== "" ? panel.urgent : (panel.vpn.connected ? panel.accent : panel.foreground)
    opacity: panel.vpn.connected ? 1.0 : 0.6
    font.family: panel.fontFamily
    font.pixelSize: Style.font.display
    Pulse { target: glyph; pulsing: panel.vpn.connecting }
  }

  ColumnLayout {
    Layout.fillWidth: true
    Layout.alignment: Qt.AlignVCenter
    spacing: Style.space(2)

    Row {
      spacing: Style.spacing.md
      Text {
        id: title
        textFormat: Text.PlainText
        text: "NordVPN"
        color: panel.foreground
        font.family: panel.fontFamily
        font.pixelSize: Style.font.title
        font.bold: true
      }
      Text {
        anchors.baseline: title.baseline
        textFormat: Text.PlainText
        text: panel.ready && panel.vpn.vpnSettings.known ? panel.protocolName.toUpperCase() : ""
        color: panel.label
        font.family: panel.fontFamily
        font.pixelSize: Style.font.caption
        font.bold: true
        font.letterSpacing: 1.2
      }
    }

    // Measure one line with the fonts used for status text and flags.
    Text {
      id: statusSample
      visible: false
      textFormat: Text.PlainText
      font: statusText.font
      text: ["connected", "disconnected", "connecting", "paused", "blocked"].map(function(state) {
        return panel.tr.t("state." + state)
      }).join(" ") + " " + panel.tr.t("state.pausedLeft", panel.tr.num(1234567890))
        + " " + panel.tr.t("hero.connectingTo", panel.tr.t("quick.title")) + " 🇵🇱"
    }

    RowLayout {
      Layout.fillWidth: true
      Layout.preferredHeight: Math.max(statusSample.implicitHeight, flagSample.implicitHeight,
        panel.vpn.lastError !== "" ? statusText.implicitHeight : 0)
      spacing: 0
      Text {
        // The way in, before the flag: "Fastest server ›" (Labels.heroLine).
        visible: text !== ""
        Layout.rightMargin: Style.spacing.sm
        textFormat: Text.PlainText
        text: panel.heroLine.via
        color: panel.dim
        font.family: panel.fontFamily
        font.pixelSize: Style.font.bodySmall
      }
      Text {
        id: flagSample
        visible: false
        textFormat: Text.PlainText
        font: lead.font
        text: "🇵🇱 › 🇳🇱"
      }
      Text {
        id: lead
        Layout.preferredWidth: text === "" ? 0 : implicitWidth
        Layout.rightMargin: text === "" ? 0 : Style.spacing.sm
        verticalAlignment: Text.AlignVCenter
        textFormat: Text.PlainText
        text: panel.heroLine.lead
        color: panel.foreground
        font.family: panel.fontFamily
        font.pixelSize: Style.font.body
        Pulse { target: lead; pulsing: panel.vpn.connecting }
      }
      Text {
        id: statusText
        Layout.fillWidth: true
        textFormat: Text.PlainText
        // Set, so a right-to-left language mirrors it to the right; unset, it
        // follows the text, and a Latin name like "Warsaw" stays on the left.
        horizontalAlignment: Text.AlignLeft
        text: panel.heroLine.text
        color: panel.vpn.lastError !== "" ? panel.urgent : (panel.vpn.connected ? panel.foreground : panel.dim)
        font.family: panel.fontFamily
        font.pixelSize: Style.font.bodySmall
        // An error is read whole; a place stays on one line.
        wrapMode: panel.vpn.lastError !== "" ? Text.WordWrap : Text.NoWrap
        maximumLineCount: 3
        elide: panel.vpn.connected || panel.vpn.connecting || panel.vpn.lastError !== "" ? Text.ElideRight : Text.ElideNone
      }
    }
  }
}
