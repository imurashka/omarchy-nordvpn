import QtQuick
import QtQuick.Layouts

// Keep the text column fixed while the glyph starts at the row inset.
Item {
  id: slot
  required property var panel
  property int columnWidth: panel.metrics.listGlyphSlot
  property alias text: glyph.text
  property alias color: glyph.color
  property alias pixelSize: glyph.font.pixelSize
  property alias glyphItem: glyph
  Layout.preferredWidth: Math.max(columnWidth, Math.ceil(glyph.implicitWidth))
  Layout.alignment: Qt.AlignVCenter
  implicitHeight: glyph.implicitHeight

  Text {
    id: glyph
    objectName: "rowGlyph"
    textFormat: Text.PlainText
    font.family: panel.fontFamily
    x: slot.LayoutMirroring.enabled ? slot.width - ink.tightBoundingRect.right : -ink.tightBoundingRect.left
  }

  TextMetrics {
    id: ink
    font: glyph.font
    text: glyph.text
  }
}
