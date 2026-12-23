import QtQuick
import QtQuick.Controls
import QtQuick.Layouts

// A box that scrolls: overflow-y: auto, with margin-inline: -gutter and
// padding-inline: gutter, so its clip sits off the content's edge (see
// metrics.gutter). Inside it, content is contentWidth wide.
Flickable {
  id: scrollBox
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
  ScrollBar.vertical: ScrollBar {
    // The page scrolls on the left so the tabs can use the right edge.
    LayoutMirroring.enabled: true
    policy: scrollBox.interactive ? ScrollBar.AsNeeded : ScrollBar.AlwaysOff
  }
}
