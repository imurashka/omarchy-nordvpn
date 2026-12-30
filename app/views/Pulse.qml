import QtQuick
import qs.Commons

// The connecting pulse: fades `target` out and back while `pulsing`, and
// leaves it at `rest` when it stops or the user turned animations off.
SequentialAnimation {
  id: pulse
  required property Item target
  property bool pulsing: false
  property real rest: 1
  running: pulsing && !Style.reduceMotion
  loops: Animation.Infinite
  NumberAnimation { target: pulse.target; property: "opacity"; to: 0.35; duration: Style.duration(520); easing.type: Easing.InOutQuad }
  NumberAnimation { target: pulse.target; property: "opacity"; to: 1.0; duration: Style.duration(520); easing.type: Easing.InOutQuad }
  onRunningChanged: if (!running) target.opacity = Qt.binding(function() { return pulse.rest })
}
