import QtQuick
import QtQuick.Controls.Basic as Basic
import qs.Commons

// The scrollbar of the tabs and of a search, on the right, and of the page, on the
// left (ScrollBox.qml).
Basic.ScrollBar {
  id: bar
  required property Flickable list
  required property var panel

  // The gutter stays on the right while the row contents mirror.
  LayoutMirroring.enabled: false
  policy: list.contentHeight > list.height ? Basic.ScrollBar.AlwaysOn : Basic.ScrollBar.AlwaysOff
  padding: 0
  // Extend the mouse target into the row padding, keeping the thumb on the right.
  leftPadding: Style.space(9)
  background: null
  minimumSize: height > 0 ? Math.min(1, Style.space(12) / height) : 0

  contentItem: Rectangle {
    implicitWidth: bar.panel.metrics.scrollThumb
    radius: width / 2
    color: Qt.alpha(bar.panel.foreground, bar.pressed ? 0.6 : 0.35)
  }
}
