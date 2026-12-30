import QtQuick
import qs.Commons

// The text of a list row: a title, and a grey line under it. Both stand on the
// baselines of the sample row (Panel.qml), not on their line boxes: a box is as
// high as the font its text got, and in an Arabic or Thai list "New York" has
// another one than its neighbours.
Item {
  id: rowText
  required property var panel
  property alias title: titleText.text
  // The line under the title, and shorter ways to say it (FitText).
  property alias lines: lineText.texts
  property alias lineColor: lineText.color
  // The row is the connection. Its title is bold and not in the accent color: in most
  // themes that one is hard to read on the fill of the current row.
  property bool current: false
  // Two names, or a name and a number. When they do not fit they get smaller letters
  // before they are cut, and are cut in the middle: a server keeps its number, at
  // the end, and a pair its exit.
  property bool named: false

  implicitWidth: Math.max(titleText.implicitWidth, lineText.wholeWidth)
  implicitHeight: lineText.text !== "" ? panel.metrics.rowTextHeight : panel.metrics.rowTitleHeight

  Text {
    id: titleText
    objectName: "rowTitle"
    readonly property bool named: rowText.named
    width: parent.width
    anchors.baseline: parent.top
    anchors.baselineOffset: panel.metrics.rowTitleBaseline
    textFormat: Text.PlainText
    horizontalAlignment: Text.AlignLeft
    color: panel.foreground
    font.family: panel.fontFamily
    font.pixelSize: Style.font.body
    font.bold: rowText.current
    elide: named ? Text.ElideMiddle : Text.ElideRight
    fontSizeMode: named ? Text.HorizontalFit : Text.FixedSize
    minimumPixelSize: Style.font.caption
  }
  FitText {
    id: lineText
    objectName: "rowDescription"
    visible: text !== ""
    width: parent.width
    anchors.baseline: parent.top
    anchors.baselineOffset: panel.metrics.rowLineBaseline
    horizontalAlignment: Text.AlignLeft
    color: panel.dim
    font.family: panel.fontFamily
    font.pixelSize: Style.font.caption
  }
}
