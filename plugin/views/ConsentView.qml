import QtQuick
import QtQuick.Layouts
import qs.Commons
import qs.Ui
import "../logic/Labels.js" as Labels
import "../logic/Cursor.js" as Cursor

// Signed out with NordVPN's analytics consent not given (a fresh install, or
// signed out by a NordVPN update): NordVPN's question, asked here before
// any sign-in, so the client never asks it in a hidden process. The panel
// keeps the height of the normal one (minimumHeight); the buttons sit at
// the bottom. Don't allow comes first and has the cursor at the start, so
// an Enter out of habit never opts in; neither button is filled. The two
// paragraphs are Nord's own split from its app's Customize view, which this
// step leaves out: its only control is the same on and off.
//
//   Do you allow NordVPN to collect and use ... data?
//   [glyph] Browsing activity      private whatever the answer
//   [glyph] Essential data         always sent ...
//   [glyph] App performance data   what it is for ...
//
//   where the answer is kept; it can be changed in Settings
//   Privacy Policy
//   the error of the last answer, if any
//   [ Don't allow ] [ Allow ]
Rectangle {
  id: consent
  required property var panel
  property real minimumHeight: 0
  implicitHeight: Math.max(minimumHeight, body.implicitHeight + 2 * panel.metrics.group)
  radius: Style.cornerRadius
  color: Style.normalFillFor(panel.foreground, panel.accent)

  readonly property bool hot: panel.hot("consent")

  ColumnLayout {
    id: body
    anchors.fill: parent
    anchors.margins: panel.metrics.group
    spacing: panel.metrics.section

    PlainText {
      objectName: "consentTitle"
      Layout.fillWidth: true
      Layout.bottomMargin: Style.spacing.lg
      text: panel.strings.t("consent.title")
      font.pixelSize: Style.font.body
      font.bold: true
      wrapMode: Text.WordWrap
    }

    // Rows like the Settings rows: a glyph column, then the text.
    Paragraph { glyph: "\u{F0209}"; heading: panel.strings.t("consent.privateTitle"); detail: panel.strings.t("consent.private") }
    Paragraph { glyph: "\u{F033E}"; heading: panel.strings.t("consent.essentialTitle"); detail: panel.strings.t("consent.essential") }
    Paragraph { glyph: "\u{F0128}"; heading: panel.strings.t("setting.analytics"); detail: panel.strings.t("consent.performance") }

    // What the choice means, the link and the buttons at the bottom, where
    // the key hints sit on the normal panel; Up from the buttons goes to the link.
    Item { Layout.fillHeight: true }

    Paragraph { detail: panel.strings.t("consent.body") }
    Paragraph { detail: panel.strings.t("consent.later") }

    Button {
      objectName: "consentPolicy"
      Layout.alignment: Qt.AlignLeft
      text: panel.strings.t("consent.policy")
      iconText: "\u{F03CC}"
      foreground: panel.foreground
      fontFamily: panel.fontFamily
      fontSize: Style.font.bodySmall
      hasCursor: consent.hot && panel.consentIndex === Cursor.POLICY
      onHovered: function(on) { if (on) panel.pointAt("consent", { consentIndex: Cursor.POLICY }) }
      onClicked: panel.vpn.openPage(panel.vpn.privacyUrl)
    }

    // The answer failed (`nordvpn set analytics`): the client's words.
    PlainText {
      objectName: "consentError"
      Layout.fillWidth: true
      visible: text !== ""
      text: Labels.errorText(panel.vpn.lastError, panel.tr)
      color: panel.urgent
      font.pixelSize: Style.font.caption
      wrapMode: Text.WordWrap
      maximumLineCount: 3
      elide: Text.ElideRight
    }

    RowLayout {
      Layout.fillWidth: true
      spacing: Style.spacing.md
      Repeater {
        model: [{ text: panel.strings.t("consent.deny"), on: false }, { text: panel.strings.t("consent.allow"), on: true }]
        Button {
          required property var modelData
          required property int index
          // Equal widths: neither answer looks like the main one.
          Layout.fillWidth: true
          Layout.preferredWidth: 1
          text: modelData.text
          bordered: true
          foreground: panel.foreground
          hasCursor: consent.hot && panel.consentIndex === index
          fontFamily: panel.fontFamily
          fontSize: Style.font.bodySmall
          onHovered: function(on) { if (on) panel.pointAt("consent", { consentIndex: index }) }
          onClicked: panel.vpn.setOption("analytics", modelData.on)
        }
      }
    }
  }

  // A caption that wraps, under a bold line when it has a heading, after a
  // glyph column as wide as a Settings row's when it has a glyph.
  component Paragraph: RowLayout {
    id: paragraph
    property string glyph: ""
    property string heading: ""
    property string detail: ""
    Layout.fillWidth: true
    spacing: consent.panel.metrics.group
    ListRowGlyph {
      visible: paragraph.glyph !== ""
      Layout.alignment: Qt.AlignTop
      panel: consent.panel
      columnWidth: consent.panel.metrics.settingGlyphSlot
      text: paragraph.glyph
      color: consent.panel.dim
      pixelSize: Style.font.heading
    }
    ColumnLayout {
      Layout.fillWidth: true
      spacing: Style.spacing.xs
      PlainText {
        Layout.fillWidth: true
        visible: text !== ""
        text: paragraph.heading
        font.pixelSize: Style.font.bodySmall
        font.bold: true
        wrapMode: Text.WordWrap
      }
      PlainText {
        Layout.fillWidth: true
        text: paragraph.detail
        color: consent.panel.label
        font.pixelSize: Style.font.caption
        wrapMode: Text.WordWrap
      }
    }
  }

  component PlainText: Text {
    textFormat: Text.PlainText
    horizontalAlignment: Text.AlignLeft
    color: consent.panel.foreground
    font.family: consent.panel.fontFamily
  }
}
