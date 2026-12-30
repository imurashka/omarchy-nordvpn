import QtQuick
import QtQuick.Layouts
import qs.Commons
import qs.Commons as Commons
import qs.Ui
import "../logic/Coffee.js" as Coffee
import "../logic/Labels.js" as Labels

// The panel's head: the state's glyph; "NordVPN" with the protocol beside
// it, small and grey; under it a small flag and where you are, or the state,
// always on one line: what went wrong is over the map (Notice). There is no power
// switch: the buttons under the map (MainAction) connect, pause and disconnect.
RowLayout {
  id: hero
  required property var panel
  spacing: Style.spacing.lg
  readonly property bool restart: panel.vpn.restartVersion !== ""
  readonly property bool updating: panel.vpn.updateVersion !== "" || restart

  Text {
    id: glyph
    Layout.alignment: Qt.AlignVCenter
    // Up to the shell's own slot, so the title stands still beside glyphs of every width.
    Layout.rightMargin: Math.max(0, Style.heroIconSlot - Math.ceil(implicitWidth))
    textFormat: Text.PlainText
    text: panel.barGlyph
    color: panel.urgentState ? panel.urgent : (panel.vpn.connected && !panel.vpn.protectionUnknown ? panel.accent : panel.foreground)
    opacity: glyphPulse.rest
    font.family: panel.fontFamily
    font.pixelSize: Style.font.display
    Pulse { id: glyphPulse; target: glyph; rest: panel.vpn.connected ? 1 : 0.6; pulsing: panel.opened && panel.vpn.connecting }
  }

  ColumnLayout {
    id: headText
    Layout.fillWidth: true
    Layout.alignment: Qt.AlignVCenter
    spacing: Style.space(2)

    // As high as the title, so the button moves nothing.
    Item {
      Layout.fillWidth: true
      implicitHeight: title.implicitHeight
      Row {
        // Mirrored with the panel, which `x` is not.
        anchors.left: parent.left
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
      // A newer release: a filled Update button at the right, and a link to its
      // release notes under it. Installed, but the old code still runs: the same
      // button restarts the shell, and the line under it says why.
      Rectangle {
        objectName: "updateButton"
        visible: hero.updating
        anchors.right: parent.right
        anchors.verticalCenter: parent.verticalCenter
        width: updateRow.implicitWidth + Style.spacing.lg * 2
        height: updateRow.implicitHeight + Style.spacing.xs * 2
        radius: height / 2
        color: updateMouse.containsMouse ? Util.alpha(panel.foreground, 0.85) : panel.foreground
        Row {
          id: updateRow
          anchors.centerIn: parent
          spacing: Style.spacing.sm
          Text {
            anchors.verticalCenter: parent.verticalCenter
            textFormat: Text.PlainText
            text: hero.restart ? "\u{F0709}" : "\u{F01DA}"
            color: Commons.Color.background
            font.family: panel.fontFamily
            font.pixelSize: Style.font.body
          }
          Text {
            anchors.verticalCenter: parent.verticalCenter
            textFormat: Text.PlainText
            text: panel.tr.t(hero.restart ? "update.restart" : "update.action")
            color: Commons.Color.background
            font.family: panel.fontFamily
            font.pixelSize: Style.font.bodySmall
            font.bold: true
          }
        }
        MouseArea {
          id: updateMouse
          anchors.fill: parent
          hoverEnabled: true
          cursorShape: Qt.PointingHandCursor
          onClicked: hero.restart ? panel.vpn.restartShell() : panel.update()
        }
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

    // The status and, under the button, its link or note: only that one takes room from
    // the status. All stand on the baseline of the sample, whatever font each one gets.
    RowLayout {
      Layout.fillWidth: true
      // Not the note's: in some scripts it ends a pixel lower.
      Layout.maximumHeight: statusRow.Layout.preferredHeight
      spacing: Style.spacing.lg
      RowLayout {
        id: statusRow
        // With the way in, when all of the line fits then. A layout rounds each width up.
        readonly property var named: panel.heroLine.named || null
        readonly property var way: named && Math.ceil(viaSample.implicitWidth) + Math.ceil(leadSample.implicitWidth) + 2 * Style.spacing.sm + statusText.implicitWidth <= width ? named : panel.heroLine
        // What the pointer on the line tells: the flags in names, the country of
        // the city, and under them the lines that the bar icon's tooltip has too.
        // With a flag the line is a place, and no state. It can start with
        // the name of a server group, which is read from the left.
        readonly property string tip: statusHover.hovered && panel.vpn.connected && !panel.vpn.connecting && panel.heroLine.lead !== "" ? (I18n.rightToLeft ? "\u200F" : "") + Labels.connectionName(panel.vpn, panel.tr) + Labels.connectionDetails(panel.vpn, panel.tr) : ""
        Layout.fillWidth: true
        Layout.alignment: Qt.AlignTop
        Layout.preferredHeight: Math.max(statusSample.implicitHeight, flagSample.implicitHeight)
        spacing: 0
        Text {
          // The way in, before the flag: "Fastest server ›" (Labels.heroLine).
          visible: text !== ""
          Layout.alignment: Qt.AlignTop
          Layout.topMargin: statusSample.baselineOffset - baselineOffset
          Layout.rightMargin: Style.spacing.sm
          textFormat: Text.PlainText
          text: statusRow.way.via || ""
          color: panel.dim
          font.family: panel.fontFamily
          font.pixelSize: Style.font.bodySmall
        }
        Text { id: viaSample; visible: false; textFormat: Text.PlainText; font: statusText.font; text: statusRow.named ? statusRow.named.via : "" }
        Text { id: leadSample; visible: false; textFormat: Text.PlainText; font: statusText.font; text: statusRow.named ? statusRow.named.lead : "" }
        Text {
          id: flagSample
          visible: false
          textFormat: Text.PlainText
          font.family: panel.fontFamily
          font.pixelSize: Style.font.body
          text: "🇵🇱 › 🇳🇱"
        }
        Text {
          id: lead
          Layout.alignment: Qt.AlignTop
          Layout.topMargin: statusSample.baselineOffset - baselineOffset
          Layout.preferredWidth: text === "" ? 0 : implicitWidth
          Layout.rightMargin: text === "" ? 0 : Style.spacing.sm
          textFormat: Text.PlainText
          text: statusRow.way.lead
          color: panel.foreground
          font.family: panel.fontFamily
          // As small as the flag in the way in, which is a part of its text.
          font.pixelSize: statusRow.way.via ? Style.font.bodySmall : Style.font.body
          Pulse { target: lead; pulsing: panel.opened && panel.vpn.connecting }
        }
        FitText {
          id: statusText
          objectName: "heroStatus"
          Layout.alignment: Qt.AlignTop
          Layout.topMargin: statusSample.baselineOffset - baselineOffset
          Layout.fillWidth: true
          // The width never follows the text, which is chosen by it.
          Layout.preferredWidth: 0
          // Set, so a right-to-left language mirrors it to the right; unset, it
          // follows the text, and a Latin name like "Warsaw" stays on the left.
          horizontalAlignment: Text.AlignLeft
          texts: panel.heroLine.texts || [panel.heroLine.text]
          color: panel.vpn.connected ? panel.foreground : panel.dim
          font.family: panel.fontFamily
          font.pixelSize: Style.font.bodySmall
          PanelToolTip {
            // Under the start of the line, so it covers neither the line nor the name above.
            x: I18n.rightToLeft ? statusRow.width - statusText.x - width : -statusText.x
            y: statusText.height + Style.spacing.xs
            visible: text !== ""
            text: statusRow.tip
            fontFamily: panel.fontFamily
          }
        }

        HoverHandler { id: statusHover }
      }
      Text {
        objectName: "restartNote"
        Layout.alignment: Qt.AlignTop
        Layout.topMargin: statusSample.baselineOffset - baselineOffset
        visible: hero.restart
        textFormat: Text.PlainText
        text: panel.tr.t("update.installed", panel.vpn.restartVersion)
        color: panel.dim
        font.family: panel.fontFamily
        font.pixelSize: Style.font.caption
      }
      Link {
        objectName: "releaseNotes"
        Layout.alignment: Qt.AlignTop
        Layout.topMargin: statusSample.baselineOffset - baselineOffset
        panel: hero.panel
        visible: panel.vpn.updateUrl !== ""
        text: panel.tr.t("update.notes", panel.vpn.updateVersion)
        onClicked: panel.openPage(panel.vpn.updateUrl)
      }
    }
  }

  // No update waiting: an animated dot cup (CoffeeCup) with "Support" under
  // it, no frame; it opens the author's Buy Me a Coffee page. The word
  // stays English, so the block is the same in every language. It reaches
  // up into the panel padding (its slot in the row keeps the head's height)
  // and stands a little in from the map's right edge.
  Item {
    objectName: "support"
    visible: !hero.updating
    readonly property real gap: panel.metrics.section
    readonly property real size: panel.cardPadding + headText.implicitHeight - gap
    Layout.alignment: Qt.AlignTop | Qt.AlignRight
    Layout.preferredHeight: headText.implicitHeight
    Layout.preferredWidth: size
    Layout.rightMargin: Style.spacing.sm
    Rectangle {
      id: support
      x: 0
      y: parent.gap - panel.cardPadding
      width: parent.size
      height: parent.size
      color: "transparent"
      Column {
        anchors.centerIn: parent
        spacing: supportCup.height / Coffee.SIZE * 2
        CoffeeCup {
          id: supportCup
          objectName: "coffeeCup"
          anchors.horizontalCenter: parent.horizontalCenter
          height: Math.round(support.height * 0.5)
          width: height
          color: panel.foreground
          playing: panel.opened
        }
        Text {
          objectName: "supportText"
          anchors.horizontalCenter: parent.horizontalCenter
          textFormat: Text.PlainText
          text: "Support"
          color: supportMouse.containsMouse ? panel.foreground : panel.dim
          font.family: panel.fontFamily
          font.pixelSize: Style.font.caption
        }
      }
      MouseArea {
        id: supportMouse
        anchors.fill: parent
        hoverEnabled: true
        cursorShape: Qt.PointingHandCursor
        onClicked: panel.openPage(panel.vpn.supportUrl)
      }
    }
  }
}
