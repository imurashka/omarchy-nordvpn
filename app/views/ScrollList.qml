import QtQuick
import QtQuick.Controls
import QtQuick.Layouts
import qs.Ui

// The same box as a list.
ListView {
  id: scrollList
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
  ScrollBar.vertical: ListScrollBar { list: scrollList; panel: scrollList.panel }
  WheelScroll {
    flickable: scrollList
    stepHeight: panel.metrics.rowHeight + scrollList.spacing
    enabled: !(panel.panelFlick && panel.panelFlick.interactive)
  }
}
