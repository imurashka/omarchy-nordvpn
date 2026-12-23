import Quickshell.Io

// What a `nordvpn` command prints, while it stays under a limit. Quickshell's
// StdioCollector has none: a client that prints without end would fill the
// memory of the whole shell. Too much is no answer, so nothing of it is kept,
// and `flooded` asks for the end of the command.
SplitParser {
  id: output
  property string text: ""
  // The longest answers have about 1,500 characters; an allowlist of the
  // user's makes `settings` longer.
  property int limit: 200000
  property bool _over: false
  signal flooded()

  function reset() {
    text = ""
    _over = false
  }

  // In pieces of any length: a line with no end would be collected too.
  splitMarker: ""
  onRead: function(piece) {
    if (_over) return
    _over = text.length + piece.length > limit
    text = _over ? "" : text + piece
    if (_over) flooded()
  }
}
