import QtQuick

// A mouse area for what a press can swap: the second click of a double click is
// meant for none of it (PointerGate).
MouseArea {
  required property var panel
  signal firstClicked()
  property bool second: false
  cursorShape: Qt.PointingHandCursor
  onPressed: second = panel.gate.second()
  onClicked: if (!second) firstClicked()
}
