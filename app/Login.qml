import QtQuick
import Quickshell.Io
import "logic/Login.js" as Login

// One login of NordVPN's client in the background, `nordvpn login` or `login
// --token`, read while it runs (Login.js) and stopped at its limit of time or
// of output. stdin stays open, and nothing but a token goes into it: a consent
// question then waits instead of repeating itself millions of times a second,
// as it does at EOF (checked live, docs/nordvpn-cli.md).
//
// A pasted token goes into NordVPN's hidden prompt (_read) and nowhere else:
// every user of the computer can read the arguments and the environment of a
// process. It is kept until the login ends, and never shown or logged.
//
// A file of its own, not a component inside Service.qml, for the reason in Read.qml.
Process {
  id: login
  // The slowest real login takes 3.5 s.
  property int limitMs: 30000
  readonly property bool withToken: running && _token !== ""
  // What Login.result says of it.
  signal ended(var result)

  // { token } or { error } for a pasted text, before anything runs. The service
  // cannot ask Login.js itself: there `Login` is this file.
  function check(text) { return Login.accessToken(text) }

  // In the browser, or with a token that check() has found good. Only when none runs.
  function start(token) {
    _token = token || ""
    _waiting = _token !== ""
    _out = ""
    _late = false
    command = _waiting ? Login.TOKEN_COMMAND : Login.BROWSER_COMMAND
    running = true
    _limit.restart()
  }

  property string _token: ""
  // The client has not asked for the token yet.
  property bool _waiting: false
  property string _out: ""
  // It was stopped at its limit of time.
  property bool _late: false

  // What the login printed next: a part of a line too, as a prompt ends with
  // no line break.
  function _read(text) {
    _out += text
    var step = Login.step(_out, _waiting)
    if (step === "stop") _stop()
    else if (step === "token") {
      _waiting = false
      write(_token + "\n")
    }
  }

  // SIGKILL: on SIGTERM `script` waits two seconds for the client. Without
  // `script` the client has no terminal any more, and ends too.
  function _stop() { signal(9) }
  readonly property Timer _limit: Timer {
    interval: login.limitMs
    onTriggered: {
      login._late = true
      login._stop()
    }
  }

  stdinEnabled: true
  environment: Login.ENV
  stdout: SplitParser { splitMarker: ""; onRead: function(text) { login._read(text) } }
  stderr: SplitParser { splitMarker: ""; onRead: function(text) { login._read(text) } }
  onExited: function(exitCode) { ended(_late ? { error: "signin.timeout" } : Login.result(exitCode, _out, _token)) }
  // Also of a client that did not start, which never exits.
  onRunningChanged: if (!running) {
    _limit.stop()
    _token = ""
    _out = ""
  }
}
