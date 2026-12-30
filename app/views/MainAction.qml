import QtQuick
import QtQuick.Layouts
import qs.Commons
import qs.Ui
import "../logic/Labels.js" as Labels

// The buttons under the map, across the whole width: a caption, then the
// buttons of the state (Labels.mainActions), one row high in every state.
//   off          [ Quick connect ]               selected fill
//   connecting   [ Cancel ]
//   connected    [ Reconnect ] [ Pause ] [ Disconnect ]
//   paused       [ Resume now ] [ Disconnect ]   Resume in the selected fill
// Pause turns the row into one frame of lengths, 5m | 15m | 30m | 1h | 24h, the
// one picked last lit (5m at first); Esc or a click elsewhere closes it.
// One button as wide as four pause chips, a button as wide as its text,
// a text link, chips with a label, a ✕ beside the lengths and a list that
// drops over the numbers were all tried in #46 and turned down.
ColumnLayout {
  id: main
  required property var panel
  spacing: Style.spacing.md

  // A button, never shown: the height of every row.
  Button { id: probe; visible: false; text: "Ag"; iconText: "\u{F040A}"; bordered: true; fontFamily: panel.fontFamily; fontSize: Style.font.bodySmall }

  // The caption keeps one line even when there is no IP address to show.
  Text {
    id: captionSample
    visible: false
    textFormat: Text.PlainText
    font: caption.font
    text: ["quick.title", "main.connectingHelp", "main.cancelWaits", "main.pausedHelp", "main.resumeTo", "main.pauseHow", "state.routingOff", "state.routingOffNoFirewall", "state.settingsUnread", "setting.reconnect"].map(function(key) {
      return panel.tr.t(key)
    }).join(" ") + " " + panel.tr.t("main.ip", "2001:db8::1")
  }

  // The room for the caption: its width never follows the text in it.
  Item {
    Layout.fillWidth: true
    Layout.preferredHeight: captionSample.implicitHeight

    FitText {
      id: caption
      anchors.fill: parent
      horizontalAlignment: Text.AlignLeft
      verticalAlignment: Text.AlignVCenter
      objectName: "mainCaption"
      texts: panel.mainCaptions
      // Routing is off, and the VPN protects nothing (Labels.routingWarning). A
      // change that waits for the button under it is brighter than an address.
      color: panel.vpn.notRouted && !panel.pauseOpen ? panel.urgent : text === panel.tr.t("setting.reconnect") ? panel.foreground : panel.label
      font.family: panel.fontFamily
      font.pixelSize: Style.font.caption
      // Arabic letters join, and a space between them tears the word.
      font.letterSpacing: I18n.rightToLeft ? 0 : 1
    }
  }

  RowLayout {
    Layout.fillWidth: true
    Layout.preferredHeight: probe.implicitHeight
    visible: !panel.pauseOpen
    spacing: Style.spacing.md

    Repeater {
      model: panel.pauseOpen ? [] : panel.mainActions
      Button {
        required property string modelData
        required property int index
        readonly property var look: Labels.mainAction(modelData, panel.tr)
        Layout.fillWidth: true
        // Widths follow the labels, so a long one (ru, lt) is not cut; the row stays full.
        Layout.preferredWidth: implicitWidth
        Layout.fillHeight: true
        text: look.text
        iconText: look.icon
        bordered: true
        // The main button of the state wears the kit's selected fill, so its text
        // stays readable under the cursor too.
        selected: look.primary
        foreground: panel.foreground
        hasCursor: panel.hot("main") && panel.mainIndex === index
        fontFamily: panel.fontFamily
        fontSize: Style.font.bodySmall
        onHovered: function(on) { if (on) panel.pointAt("main", { mainIndex: index }) }
        onClicked: panel.pressMain(modelData)
      }
    }
  }

  // The pause lengths in one frame.
  Rectangle {
    Layout.fillWidth: true
    Layout.preferredHeight: probe.implicitHeight
    visible: panel.pauseOpen
    radius: Style.cornerRadius
    color: "transparent"
    border.width: Style.normalBorderWidth
    border.color: Style.normalBorderFor(panel.foreground, panel.accent)

    Row {
      anchors.fill: parent
      Repeater {
        model: panel.pauseOpen ? panel.mainActions : []
        Item {
          required property string modelData
          required property int index
          readonly property bool lit: modelData === panel.pauseLast
          width: parent.width / panel.mainActions.length
          height: parent.height
          // A rule between two lengths, but not beside the lit one.
          Rectangle {
            visible: index > 0 && !parent.lit && panel.mainActions[index - 1] !== panel.pauseLast
            width: 1
            height: parent.height - 2 * Style.spacing.sm
            anchors.verticalCenter: parent.verticalCenter
            color: Util.alpha(panel.foreground, 0.15)
          }
          Button {
            anchors.fill: parent
            anchors.margins: Style.spacing.xs
            // Concentric with the frame: its radius less the gap.
            radius: Math.max(0, Style.cornerRadius - Style.spacing.xs)
            text: Labels.mainAction(modelData, panel.tr).text
            selected: parent.lit
            hasCursor: panel.hot("main") && panel.mainIndex === index
            foreground: panel.foreground
            fontFamily: panel.fontFamily
            fontSize: Style.font.bodySmall
            onHovered: function(on) { if (on) panel.pointAt("main", { mainIndex: index }) }
            onClicked: panel.pressMain(modelData)
          }
        }
      }
    }
  }
}
