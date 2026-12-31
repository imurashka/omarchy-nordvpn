import QtQuick
import QtQuick.Controls
import QtQuick.Layouts
import qs.Ui

// A box that scrolls: its clip sits off the content's edge (metrics.gutter), and its
// scrollbar is on the right in every language. Inside it, content is contentWidth wide.
// ScrollList is the same as a list.
Flickable {
  id: scrollBox
  required property var panel
  Layout.leftMargin: -panel.metrics.gutter - (LayoutMirroring.enabled ? panel.metrics.listScrollReach : 0)
  Layout.rightMargin: -panel.metrics.gutter - (LayoutMirroring.enabled ? 0 : panel.metrics.listScrollReach)
  leftMargin: panel.metrics.gutter
  rightMargin: leftMargin + panel.metrics.listScrollGutter
  contentWidth: width - leftMargin - rightMargin
  flickableDirection: Flickable.VerticalFlick
  boundsBehavior: Flickable.StopAtBounds
  interactive: contentHeight > height
  clip: true
  ScrollBar.vertical: ListScrollBar { list: scrollBox; panel: scrollBox.panel }
  // Three rows a notch, as Omarchy's own lists. It keeps the wheel at the end of the
  // list, so Qt's own way stays where the page has to go on from there (a short screen).
  WheelScroll {
    flickable: scrollBox
    stepHeight: panel.metrics.rowHeight + panel.metrics.row
    enabled: !(panel.panelFlick && panel.panelFlick.interactive)
  }
}
