import QtQuick
import Quickshell.Io

// A `nordvpn` command that only reads: one at a time, stopped at its limit.
// A file of its own, not a component inside Service.qml: Omarchy's shell loads
// that file as the service and again as a part of the panel, and the second
// time finds no component in it ("Read is not a type").
Process {
  id: read
  property int limitMs: 10000
  property string out: ""
  property string err: ""
  // It was stopped at its limit.
  property bool late: false
  property bool _asked: false
  // One more read follows this one (askAfter).
  property bool again: false
  // 127 when the client did not start (it was uninstalled).
  signal ended(int code)

  function ask() {
    if (running) return
    out = ""
    err = ""
    late = false
    _asked = true
    running = true
    limit.restart()
  }

  // Reads after a change. A read that already runs may have started before
  // the change it must see (a sign-out ends in 0.3 s, `account` takes up to
  // 1.4 s): one more follows it.
  function askAfter() {
    if (running) again = true
    else ask()
  }

  function _end(code) {
    _asked = false
    limit.stop()
    ended(code)
    if (!again) return
    again = false
    ask()
  }

  function _notStarted() { if (_asked && !running) _end(127) }

  readonly property Timer limit: Timer {
    interval: read.limitMs
    onTriggered: {
      read.late = true
      read.running = false
    }
  }
  stdout: StdioCollector { onStreamFinished: read.out = text }
  stderr: StdioCollector { onStreamFinished: read.err = text }
  onExited: function(exitCode) { _end(exitCode) }
  onRunningChanged: if (!running) Qt.callLater(_notStarted)
}
