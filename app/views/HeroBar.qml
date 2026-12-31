import QtQuick
import QtQuick.Layouts
import qs.Commons
import qs.Commons as Commons
import qs.Ui
import "../logic/Coffee.js" as Coffee
import "../logic/Labels.js" as Labels

// The panel's head: the state, and where you are. What went wrong is over the map (Notice).
RowLayout {
  id: hero
  required property var panel
  spacing: Style.spacing.lg
  readonly property bool restart: panel.vpn.restartVersion !== ""
  readonly property bool updating: panel.vpn.updateVersion !== "" || restart
  function hasCursor(id) { return panel.hot("head") && panel.headItem === id }
  // On the other screens the cursor does not come here.
  function point(id) { if (panel.ready) panel.gate.hover("head", { headItem: id }) }

  Text {
    id: glyph
    Layout.alignment: Qt.AlignVCenter
    // As in the shell's own panels, so the title stands still beside glyphs of every width.
    Layout.rightMargin: Style.heroTitleInset(Math.ceil(implicitWidth)) - hero.spacing
    textFormat: Text.PlainText
    text: panel.barGlyph
    color: panel.tone === "urgent" ? panel.urgent : panel.tone === "safe" ? panel.accent : panel.foreground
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
        PlainText {
          id: title
          panel: hero.panel
          text: "NordVPN"
          font.pixelSize: Style.font.title
          font.bold: true
        }
        PlainText {
          panel: hero.panel
          anchors.baseline: title.baseline
          text: panel.ready && panel.vpn.vpnSettings.known ? panel.protocolName.toUpperCase() : ""
          color: panel.dim
          font.pixelSize: Style.font.caption
          font.bold: true
          font.letterSpacing: 1.2
        }
      }
      Rectangle {
        id: updateButton
        objectName: "updateButton"
        readonly property string item: hero.restart ? "restart" : "update"
        visible: hero.updating
        anchors.right: parent.right
        anchors.verticalCenter: parent.verticalCenter
        width: updateRow.implicitWidth + Style.spacing.lg * 2
        height: updateRow.implicitHeight + Style.spacing.xs * 2
        radius: Style.cornerRadius
        color: updateMouse.containsMouse ? Util.alpha(panel.foreground, 0.85) : panel.foreground
        CursorBox { item: updateButton.item; anchors.fill: parent; anchors.margins: -Style.spacing.xs }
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
          PlainText {
            panel: hero.panel
            anchors.verticalCenter: parent.verticalCenter
            text: panel.tr.t(hero.restart ? "update.restart" : "update.action")
            color: Commons.Color.background
            font.pixelSize: Style.font.bodySmall
            font.bold: true
          }
        }
        MouseArea {
          id: updateMouse
          anchors.fill: parent
          hoverEnabled: true
          cursorShape: Qt.PointingHandCursor
          onEntered: hero.point(updateButton.item)
          onPositionChanged: hero.point(updateButton.item)
          onClicked: panel.pressHead(updateButton.item)
        }
      }
    }

    Sample {
      id: statusSample
      text: Labels.HEAD_LINES.map(function(key) { return panel.tr.t(key, panel.tr.num(1234567890)) }).join(" ") + " 🇵🇱"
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
        readonly property real flagWidth: Math.ceil(leadSample.implicitWidth) + Style.spacing.sm
        readonly property var way: named && Math.ceil(viaSample.implicitWidth) + Style.spacing.sm + (named.entry ? 2 : 1) * flagWidth + statusText.implicitWidth <= width ? named : panel.heroLine
        // What the pointer on the line tells: the flags in names, the country of
        // the city, and under them the lines that the bar icon's tooltip has too.
        // With a flag the line is a place, and no state. It can start with
        // the name of a server group, which is read from the left.
        readonly property string tip: statusHover.hovered && panel.vpn.connected && !panel.vpn.connecting && panel.heroLine.lead !== "" ? (I18n.rightToLeft ? "\u200F" : "") + Labels.connectionName(panel.vpn, panel.tr) + Labels.connectionDetails(panel.vpn, panel.tr) : ""
        Layout.fillWidth: true
        Layout.alignment: Qt.AlignTop
        Layout.preferredHeight: Math.max(statusSample.implicitHeight, flagSample.implicitHeight)
        spacing: 0
        Flag { text: statusRow.way.entry || "" }
        PlainText {
          // The way in, before the flag: "Fastest server ›" (Labels.heroLine).
          panel: hero.panel
          visible: text !== ""
          Layout.alignment: Qt.AlignTop
          Layout.topMargin: statusSample.baselineOffset - baselineOffset
          Layout.rightMargin: Style.spacing.sm
          text: statusRow.way.via || ""
          color: panel.dim
          font.pixelSize: Style.font.bodySmall
        }
        Sample { id: viaSample; text: statusRow.named ? statusRow.named.via : "" }
        Sample { id: leadSample; font.pixelSize: Style.font.body; text: statusRow.named ? statusRow.named.lead : "" }
        Sample { id: flagSample; font.pixelSize: Style.font.body; text: "🇵🇱 › 🇳🇱" }
        Flag {
          id: lead
          text: statusRow.way.lead
          Pulse { target: lead; pulsing: panel.opened && panel.vpn.connecting }
        }
        FitText {
          id: statusText
          objectName: "heroStatus"
          Layout.alignment: Qt.AlignTop
          Layout.topMargin: statusSample.baselineOffset - baselineOffset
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
      PlainText {
        panel: hero.panel
        objectName: "restartNote"
        Layout.alignment: Qt.AlignTop
        Layout.topMargin: statusSample.baselineOffset - baselineOffset
        visible: hero.restart
        text: panel.tr.t("update.installed", panel.vpn.restartVersion)
        color: panel.dim
        font.pixelSize: Style.font.caption
      }
      Link {
        objectName: "releaseNotes"
        Layout.alignment: Qt.AlignTop
        Layout.topMargin: statusSample.baselineOffset - baselineOffset
        panel: hero.panel
        visible: panel.vpn.updateUrl !== ""
        text: panel.tr.t("update.notes", panel.vpn.updateVersion)
        hasCursor: hero.hasCursor("notes")
        onPointed: hero.point("notes")
        onClicked: panel.pressHead("notes")
      }
    }
  }

  // The word stays English, so the block is the same in every language. It reaches
  // up into the panel padding, and its slot in the row keeps the head's height.
  Item {
    objectName: "support"
    visible: !hero.updating
    readonly property real gap: panel.metrics.section
    readonly property real size: panel.cardPadding + headText.implicitHeight - gap
    Layout.alignment: Qt.AlignTop | Qt.AlignRight
    Layout.preferredHeight: headText.implicitHeight
    Layout.preferredWidth: size
    Layout.rightMargin: Style.spacing.sm
    Item {
      id: support
      y: parent.gap - panel.cardPadding
      width: parent.size
      height: parent.size
      CursorBox { id: supportBox; item: "support"; anchors.fill: parent; anchors.leftMargin: -Style.spacing.xs; anchors.rightMargin: -Style.spacing.xs }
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
        PlainText {
          panel: hero.panel
          objectName: "supportText"
          anchors.horizontalCenter: parent.horizontalCenter
          text: "Support"
          color: supportMouse.containsMouse || supportBox.hasCursor ? panel.foreground : panel.dim
          font.pixelSize: Style.font.caption
        }
      }
      MouseArea {
        id: supportMouse
        anchors.fill: parent
        hoverEnabled: true
        cursorShape: Qt.PointingHandCursor
        onEntered: hero.point("support")
        onPositionChanged: hero.point("support")
        onClicked: panel.pressHead("support")
      }
    }
  }

  // The cursor behind an item of the head.
  component CursorBox: CursorSurface {
    required property string item
    objectName: "headCursor"
    z: -1
    foreground: hero.panel.foreground
    hasCursor: hero.hasCursor(item)
  }
  // A line that is only measured, in the font of the status.
  component Sample: Text { visible: false; textFormat: Text.PlainText; font.family: hero.panel.fontFamily; font.pixelSize: Style.font.bodySmall }
  // A flag of the line under the title, or the icon of a place with none.
  component Flag: Text {
    Layout.alignment: Qt.AlignTop
    Layout.topMargin: statusSample.baselineOffset - baselineOffset
    Layout.rightMargin: Style.spacing.sm
    visible: text !== ""
    textFormat: Text.PlainText
    color: hero.panel.foreground
    font.family: hero.panel.fontFamily
    font.pixelSize: Style.font.body
  }
}
