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
ColumnLayout {
  id: main
  required property var panel
  spacing: Style.spacing.md

  // The caption keeps one line even when there is no IP address to show.
  Text {
    id: captionSample
    visible: false
    textFormat: Text.PlainText
    font: caption.font
    text: Labels.CAPTIONS.map(function(key) { return panel.tr.t(key, "2001:db8::1") }).join(" ")
  }

  // Not in the layout itself: the caption is chosen by its width, and a text that changes
  // in a layout which has just come up changes that width at once, a binding loop.
  Item {
    Layout.fillWidth: true
    Layout.preferredHeight: captionSample.implicitHeight
    FitText {
      id: caption
      anchors.fill: parent
      horizontalAlignment: Text.AlignLeft
      verticalAlignment: Text.AlignVCenter
      objectName: "mainCaption"
      texts: panel.mainCaptions.texts
      color: panel.mainCaptions.tone === "urgent" ? panel.urgent : panel.mainCaptions.tone === "bright" ? panel.foreground : panel.dim
      font.family: panel.fontFamily
      font.pixelSize: Style.font.caption
      font.letterSpacing: panel.metrics.tracking
    }
  }

  RowLayout {
    Layout.fillWidth: true
    Layout.preferredHeight: panel.metrics.buttonHeight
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
        onHovered: function(on) { if (on) panel.gate.hover("main", { mainIndex: index }) }
        onClicked: panel.pressMain(modelData)
      }
    }
  }

  // The pause lengths in one frame.
  BorderSurface {
    objectName: "pauseFrame"
    Layout.fillWidth: true
    Layout.preferredHeight: panel.metrics.buttonHeight
    visible: panel.pauseOpen
    radius: Style.cornerRadius
    color: "transparent"
    borderSpec: Border.controlSpec("normal", panel.foreground, panel.accent)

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
            objectName: "lengthRule"
            anchors.left: parent.left
            width: panel.metrics.rule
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
            onHovered: function(on) { if (on) panel.gate.hover("main", { mainIndex: index }) }
            onClicked: panel.pressMain(modelData)
          }
        }
      }
    }
  }
}
