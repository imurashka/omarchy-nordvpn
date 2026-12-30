import QtQuick
import QtQuick.Layouts

// One line for a text that can have up to two shorter forms: the first of `texts`
// that fits is shown. When none does, it is the last one, which ends in "…".
Text {
  id: line
  property var texts: []
  // What the whole text needs, whichever form is shown.
  readonly property real wholeWidth: texts.length > 1 ? first.implicitWidth : implicitWidth
  // The width never follows the text, which is chosen by it.
  Layout.fillWidth: true
  Layout.preferredWidth: 0
  textFormat: Text.PlainText
  elide: Text.ElideRight
  text: texts.length < 2 || first.implicitWidth <= width ? texts[0] || ""
    : texts.length < 3 || second.implicitWidth <= width ? texts[1] : texts[2]

  // Real lines, never shown: FontMetrics is a few pixels off where two scripts
  // stand in one line.
  component Size: Text { visible: false; textFormat: Text.PlainText; font: line.font }
  Size { id: first; text: line.texts.length > 1 ? line.texts[0] : "" }
  Size { id: second; text: line.texts.length > 2 ? line.texts[1] : "" }
}
