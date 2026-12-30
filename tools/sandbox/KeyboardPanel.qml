import QtQuick
import qs.Commons
import qs.Commons as Commons

// The sandbox (sandbox.sh) puts this in place of qs.Ui's KeyboardPanel, so the
// panel's card draws in a plain item: an offscreen render has no layer
// shell. Same properties and functions as the real one, the card drawn the
// same way, with no window, focus, grow or morph.
Item {
  id: root

  property Item anchorItem: null
  property QtObject bar: null
  property var owner: null
  property int margin: Style.gapsOut
  property int padding: Style.spacing.popupPadding
  property int contentWidth: Style.space(280)
  property int contentHeight: Style.space(200)
  property var borderSpec: Border.surfaceSpec("popups", "border", Commons.Color.popups.border, Math.max(1, Style.space(2)))
  property bool centerOnBar: false
  property bool open: false
  property bool popoutSwitching: false
  property bool popoutSwitchClosing: false
  property Item focusTarget: null
  property Component content: null
  property bool contentRequested: false
  // The card's room on the screen as the real one has it, 0 for no limit; a case sets it for a short screen.
  property real availableCardHeight: 0
  default property alias contentItem: contentHolder.children
  readonly property Item loadedContent: contentLoader.item
  readonly property real loadedContentHeight: contentLoader.item ? contentLoader.item.implicitHeight : 0
  readonly property real verticalContentInset: padding * 2 + Border.top(borderSpec) + Border.bottom(borderSpec)

  // Built with the first open and kept after a close, out of sight.
  onOpenChanged: if (open && content) contentRequested = true
  function ensureContent() {
    if (content) contentRequested = true
    return contentLoader.item
  }
  function close() { if (owner && typeof owner.close === "function") owner.close() }
  function fittedContentWidth(width, cap) {
    var w = Math.max(1, Number(width) || 1)
    return Math.round(cap !== undefined && Number(cap) > 0 ? Math.min(w, Number(cap)) : w)
  }
  function fittedContentHeight(implicitHeight, cap) {
    var h = Math.max(verticalContentInset, (Number(implicitHeight) || 0) + verticalContentInset)
    if (availableCardHeight > 0) h = Math.min(h, availableCardHeight)
    return Math.round(cap !== undefined && Number(cap) > 0 ? Math.min(h, Number(cap)) : h)
  }
  function cappedContentHeight(height) { return Math.round(Math.max(padding * 2, Number(height) || padding * 2)) }

  BorderSurface {
    id: card
    // What the harness grabs.
    objectName: "lookPanelCard"
    visible: root.open
    width: root.contentWidth
    height: root.contentHeight
    color: Commons.Color.popups.background
    borderSpec: root.borderSpec
    padding: root.padding
    radius: Style.cornerRadius

    Item {
      id: contentHolder
      anchors.top: parent.top
      anchors.left: parent.left
      anchors.topMargin: card.contentTopInset
      anchors.leftMargin: card.contentLeftInset
      width: root.contentWidth - card.contentLeftInset - card.contentRightInset
      height: root.contentHeight - card.contentTopInset - card.contentBottomInset
      LayoutMirroring.enabled: Commons.I18n.rightToLeft
      LayoutMirroring.childrenInherit: true

      Loader {
        id: contentLoader
        anchors.fill: parent
        focus: true
        active: !!root.content && (root.open || root.contentRequested)
        sourceComponent: root.content
      }
    }
  }
}
