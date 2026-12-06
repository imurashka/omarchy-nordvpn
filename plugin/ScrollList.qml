import QtQuick
import QtQuick.Controls
import QtQuick.Layouts
import qs.Commons
import qs.Ui

// The same box as a list.
ListView {
  required property var panel
  Layout.leftMargin: -panel.metrics.gutter
  Layout.rightMargin: -panel.metrics.gutter
  leftMargin: panel.metrics.gutter
  rightMargin: panel.metrics.gutter
  contentWidth: width - leftMargin - rightMargin
  flickableDirection: Flickable.VerticalFlick
  boundsBehavior: Flickable.StopAtBounds
  interactive: contentHeight > height
  clip: true
  ScrollBar.vertical: ScrollBar { policy: ScrollBar.AsNeeded }
}
