import QtQuick
import QtQuick.Layouts
import qs.Commons
import qs.Commons as Commons
import "../logic/Coffee.js" as Coffee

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
    id: headText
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

  // A newer release: a filled Update button at the top right, and a link to
  // its release notes under it.
  ColumnLayout {
    visible: panel.vpn.updateVersion !== ""
    Layout.alignment: Qt.AlignTop | Qt.AlignRight
    // Never taller than the head: a script with tall lines (ar) draws the link into the gap below.
    Layout.maximumHeight: headText.implicitHeight
    spacing: 0

    Rectangle {
      objectName: "updateButton"
      Layout.alignment: Qt.AlignRight
      implicitWidth: updateRow.implicitWidth + Style.spacing.lg * 2
      implicitHeight: updateRow.implicitHeight + Style.spacing.xs * 2
      radius: height / 2
      color: updateMouse.containsMouse ? Qt.lighter(panel.foreground, 1.15) : panel.foreground
      Row {
        id: updateRow
        anchors.centerIn: parent
        spacing: Style.spacing.sm
        Text {
          anchors.verticalCenter: parent.verticalCenter
          textFormat: Text.PlainText
          text: "\u{F01DA}"
          color: Commons.Color.background
          font.family: panel.fontFamily
          font.pixelSize: Style.font.body
        }
        Text {
          anchors.verticalCenter: parent.verticalCenter
          textFormat: Text.PlainText
          text: panel.tr.t("update.action")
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
        onClicked: panel.vpn.update()
      }
    }

    Text {
      objectName: "releaseNotes"
      Layout.alignment: Qt.AlignRight
      visible: panel.vpn.updateUrl !== ""
      textFormat: Text.PlainText
      text: panel.tr.t("update.notes", panel.vpn.updateVersion)
      color: notesMouse.containsMouse ? panel.foreground : panel.dim
      font.family: panel.fontFamily
      font.pixelSize: Style.font.caption
      font.underline: true
      MouseArea {
        id: notesMouse
        anchors.fill: parent
        hoverEnabled: true
        cursorShape: Qt.PointingHandCursor
        onClicked: panel.vpn.openPage(panel.vpn.updateUrl)
      }
    }
  }

  // No update waiting: a square box with an animated dot cup (CoffeeCup) and
  // "Support" under it; it opens the author's Buy Me a Coffee page. The word
  // stays English, so the box is the same square in every language. The box
  // is as far from the panel's top and right edges and from the map as the
  // page's blocks are from each other (`section`), so it reaches out of the
  // head's row into the panel padding; its slot in the row keeps the head's
  // height.
  Item {
    objectName: "support"
    visible: panel.vpn.updateVersion === ""
    readonly property real gap: panel.metrics.section
    readonly property real size: panel.cardPadding + headText.implicitHeight - gap
    Layout.alignment: Qt.AlignTop | Qt.AlignRight
    Layout.preferredHeight: headText.implicitHeight
    Layout.preferredWidth: size - (panel.cardPadding - gap)
    Rectangle {
      id: support
      x: 0
      y: parent.gap - panel.cardPadding
      width: parent.size
      height: parent.size
      radius: Style.cornerRadius
      color: "transparent"
      border.width: 1
      border.color: Qt.rgba(panel.foreground.r, panel.foreground.g, panel.foreground.b, supportMouse.containsMouse ? 0.45 : 0.18)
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
        onClicked: panel.vpn.openPage(panel.vpn.supportUrl)
      }
    }
  }
}
