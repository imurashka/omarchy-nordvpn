import QtQuick

// A text of the panel: never markup, in the panel's font. The alignment is said, so that a
// right-to-left language mirrors it; unsaid, it follows the letters, and a Latin name
// stays on the left. Not for an icon: its glyph can be wider than its box, and would
// stand over the other edge there.
Text {
  required property var panel
  textFormat: Text.PlainText
  horizontalAlignment: Text.AlignLeft
  color: panel.foreground
  font.family: panel.fontFamily
}
