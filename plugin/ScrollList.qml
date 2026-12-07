import QtQuick
import QtQuick.Controls
import QtQuick.Layouts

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
}
