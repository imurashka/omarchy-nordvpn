import QtQuick
import QtQuick.Layouts
import qs.Commons
import qs.Commons as Commons
import qs.Ui
import "../logic/Coffee.js" as Coffee
import "../logic/Cursor.js" as Cursor
import "../logic/Labels.js" as Labels

// The panel's head: the state's glyph; "NordVPN" with the protocol beside
// it, small and grey; under it a small flag and where you are, the state,
// the last action's error in the urgent color and a link to NordVPN's page for
// it, or that a new setting needs a reconnect or a restart. There is no power switch: the
// buttons under the map (MainAction) connect, pause and disconnect.
RowLayout {
  id: hero
  required property var panel
  spacing: Style.spacing.lg

  Text {
    id: glyph
    Layout.alignment: Qt.AlignVCenter
    textFormat: Text.PlainText
    text: panel.barGlyph
    color: panel.urgentState ? panel.urgent : (panel.vpn.connected && !panel.vpn.protectionUnknown ? panel.accent : panel.foreground)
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
    // Without the link: the cup beside it must not grow and narrow the error.
    readonly property real textHeight: implicitHeight - (errorLink.visible ? errorLink.implicitHeight + spacing : 0)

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
      id: statusRow
      // The entry of Double VPN with its name, when all of the line fits then.
      readonly property var named: panel.heroLine.named || null
      readonly property var way: named && namedSample.implicitWidth + 2 * Style.spacing.sm + statusText.implicitWidth <= width ? named : panel.heroLine
      // What the pointer on the line tells: the flags in names, the country of
      // the city, and under them the lines that the bar icon's tooltip has too.
      // With a flag the line is a place, no error and no note. It can start with
      // the name of a server group, which is read from the left.
      readonly property string tip: statusHover.hovered && panel.vpn.connected && !panel.vpn.connecting && panel.heroLine.lead !== "" ? (I18n.rightToLeft ? "\u200F" : "") + Labels.connectionName(panel.vpn, panel.tr) + Labels.connectionDetails(panel.vpn, panel.tr) : ""
      Layout.fillWidth: true
      Layout.preferredHeight: Math.max(statusSample.implicitHeight, flagSample.implicitHeight,
        statusText.wraps ? statusText.implicitHeight : 0)
      spacing: 0
      Text {
        // The way in, before the flag: "Fastest server ›" (Labels.heroLine).
        visible: text !== ""
        Layout.rightMargin: Style.spacing.sm
        textFormat: Text.PlainText
        text: statusRow.way.via
        color: panel.dim
        font.family: panel.fontFamily
        font.pixelSize: Style.font.bodySmall
      }
      Row {
        id: namedSample
        visible: false
        Text { textFormat: Text.PlainText; text: statusRow.named ? statusRow.named.via : ""; font.family: panel.fontFamily; font.pixelSize: Style.font.bodySmall }
        Text { textFormat: Text.PlainText; text: statusRow.named ? statusRow.named.lead : ""; font: lead.font }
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
        text: statusRow.way.lead
        color: panel.foreground
        font.family: panel.fontFamily
        font.pixelSize: Style.font.body
        Pulse { target: lead; pulsing: panel.vpn.connecting }
      }
      FitText {
        id: statusText
        objectName: "heroStatus"
        // An error and a note are read whole; a place stays on one line.
        readonly property bool wraps: panel.heroError || panel.vpn.reconnectNote || panel.vpn.routingNote || panel.vpn.restartNote || panel.vpn.subnetNote
        Layout.fillWidth: true
        // The width never follows the text, which is chosen by it.
        Layout.preferredWidth: 0
        // Set, so a right-to-left language mirrors it to the right; unset, it
        // follows the text, and a Latin name like "Warsaw" stays on the left.
        horizontalAlignment: Text.AlignLeft
        texts: panel.heroLine.texts || [panel.heroLine.text]
        color: panel.heroError || panel.heroLine.urgent === true ? panel.urgent : (panel.vpn.connected ? panel.foreground : panel.dim)
        font.family: panel.fontFamily
        font.pixelSize: Style.font.bodySmall
        // NordVPN's reasons take three lines, or up to five beside the Update button.
        wrapMode: wraps ? Text.WordWrap : Text.NoWrap
        maximumLineCount: 6
        elide: panel.vpn.connected || panel.vpn.connecting || wraps ? Text.ElideRight : Text.ElideNone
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

    // Reached with Up from the buttons under the map, too.
    Link {
      id: errorLink
      objectName: "errorPage"
      visible: panel.errorPage !== null
      text: visible ? panel.tr.t(panel.errorPage.label) : ""
      hasCursor: panel.hot("main") && panel.mainIndex === Cursor.PAGE
      onPointed: panel.pointAt("main", { mainIndex: Cursor.PAGE })
      onClicked: panel.openPage(panel.errorPage.url)
    }
  }

  // A newer release: a filled Update button at the top right, and a link to
  // its release notes under it. Installed, but the old code still runs: the
  // same button restarts the shell, and the line under it says why.
  ColumnLayout {
    id: updateBox
    readonly property bool restart: panel.vpn.restartVersion !== ""
    visible: panel.vpn.updateVersion !== "" || restart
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
          text: updateBox.restart ? "\u{F0709}" : "\u{F01DA}"
          color: Commons.Color.background
          font.family: panel.fontFamily
          font.pixelSize: Style.font.body
        }
        Text {
          anchors.verticalCenter: parent.verticalCenter
          textFormat: Text.PlainText
          text: panel.tr.t(updateBox.restart ? "update.restart" : "update.action")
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
        onClicked: updateBox.restart ? panel.vpn.restartShell() : panel.update()
      }
    }

    Text {
      objectName: "restartNote"
      Layout.alignment: Qt.AlignRight
      visible: updateBox.restart
      textFormat: Text.PlainText
      text: panel.tr.t("update.installed", panel.vpn.restartVersion)
      color: panel.dim
      font.family: panel.fontFamily
      font.pixelSize: Style.font.caption
    }

    Link {
      objectName: "releaseNotes"
      Layout.alignment: Qt.AlignRight
      // It gives its width to an error that has a link of its own.
      visible: panel.vpn.updateUrl !== "" && panel.errorPage === null
      text: panel.tr.t("update.notes", panel.vpn.updateVersion)
      onClicked: panel.openPage(panel.vpn.updateUrl)
    }
  }

  // No update waiting: an animated dot cup (CoffeeCup) with "Support" under
  // it, no frame; it opens the author's Buy Me a Coffee page. The word
  // stays English, so the block is the same in every language. It reaches
  // up into the panel padding (its slot in the row keeps the head's height)
  // and stands a little in from the map's right edge.
  Item {
    objectName: "support"
    visible: !updateBox.visible
    readonly property real gap: panel.metrics.section
    readonly property real size: panel.cardPadding + headText.textHeight - gap
    Layout.alignment: Qt.AlignTop | Qt.AlignRight
    Layout.preferredHeight: headText.textHeight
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

  // A page in the browser, as one small line of text.
  component Link: Text {
    id: link
    property bool hasCursor: false
    signal clicked()
    signal pointed()
    textFormat: Text.PlainText
    color: linkMouse.containsMouse || hasCursor ? hero.panel.foreground : hero.panel.dim
    font.family: hero.panel.fontFamily
    font.pixelSize: Style.font.caption
    font.underline: true
    CursorSurface {
      z: -1
      anchors.fill: parent
      anchors.leftMargin: -Style.spacing.sm
      anchors.rightMargin: -Style.spacing.sm
      foreground: hero.panel.foreground
      hasCursor: link.hasCursor
    }
    MouseArea {
      id: linkMouse
      anchors.fill: parent
      hoverEnabled: true
      cursorShape: Qt.PointingHandCursor
      onEntered: link.pointed()
      onClicked: link.clicked()
    }
  }
}
