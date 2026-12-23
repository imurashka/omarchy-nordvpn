import Quickshell.Io

// What a `nordvpn` command prints, while it stays under a limit. By itself
// StdioCollector has none: a client that prints without end would fill the
// memory of the whole shell. Too much is no answer, so nothing of it is kept,
// and `flooded` asks for the end of the command.
StdioCollector {
  id: output
  // All of it, once the command has ended.
  property string answer: ""
  // The longest answers have about 1,500 bytes; an allowlist of the user's
  // makes `settings` longer.
  property int limit: 200000
  property bool over: false
  property bool _came: false
  signal flooded()

  // Before each run: `data` keeps the last one until something is printed.
  function reset() {
    answer = ""
    over = false
    _came = false
  }

  waitForEnd: false
  onDataChanged: {
    _came = true
    if (over || data.byteLength <= limit) return
    over = true
    flooded()
  }
  onStreamFinished: answer = _came && !over ? text : ""
}
