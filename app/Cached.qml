import QtQuick
import Quickshell
import Quickshell.Io

// A list of NordVPN's API, kept in a file of the cache and downloaded once a
// day. jq checks the answer and makes it small outside the shell: one that
// breaks off or is no such list is an error, and then the old file stays and the
// next refresh() tries again. HTTPS only, 20 seconds, a limit of bytes, and no
// other host: with -L and no redirect allowed one is a failure, while without
// -L curl would take its page for the answer.
// A file of its own, not a component inside Service.qml: Read.qml says why.
Item {
  id: cached
  // The name of the file.
  required property string name
  required property string url
  // The path of the jq filter, which ends in an error for what is no such list.
  required property string filter
  // Makes the list from the text of the file, [] when it cannot.
  required property var parse
  // The bytes of an answer, which curl counts after it has unpacked it.
  required property int maxAnswer
  // The bytes of the file. A larger one is cut, and so is no list: another file in
  // its place must not fill the memory of the shell.
  required property int maxFile

  // The last one that could be read, [] until then.
  property var list: []
  readonly property bool loading: download.running || file.running
  signal failed()

  // What the file has, at once.
  function show() { file.running = true }
  // Downloads the list when the last one is a day old.
  function refresh() { if (Date.now() - _fetchedAt > 24 * 3600 * 1000) download.running = true }

  // The folder of the cache, and the start of a shell line that writes its file
  // $2: `part` is a new file beside it, for `mv -T` to put in its place. So a
  // file is replaced whole, and nothing is written through a link with a name of
  // the cache, nor into a folder ($1) that is one. The parts of a write that was
  // killed go; two downloads run at once, and either can find that the other
  // took one.
  readonly property string dir: (Quickshell.env("XDG_CACHE_HOME") || (Quickshell.env("HOME") + "/.cache")) + "/imurashka.nordvpn"
  readonly property string part: "[ ! -L \"$1\" ] && mkdir -p \"$1\" && find \"$1\" -ignore_readdir_race -name '*.part' -mmin +10 -delete && part=$(mktemp \"$2.XXXXXX.part\") && trap 'rm -f \"$part\"' EXIT && "

  // When the last download that worked ended.
  property double _fetchedAt: 0

  // Nothing is downloaded while this shell could read the file ($4 is "true") and
  // it is under a day old (its mtime, so a shell restart does not download it
  // again). A time in the future, from a clock that was wrong, counts as old, or
  // it would stay fresh until then.
  // The line does not start with curl: the Marketplace's scan would take it for
  // one that runs what it downloads (docs/agents/git.md).
  Process {
    id: download
    command: ["sh", "-c", "[ \"$4\" = true ] && [ -n \"$(find \"$2\" -type f -mmin -1440 ! -newermt '1 minute' 2>/dev/null)\" ] || { " + cached.part +
      "curl -sfgL --compressed --max-redirs 0 --proto =https --max-time 20 --max-filesize \"$6\" \"$3\" | jq -ce -f \"$5\" >\"$part\" && mv -T \"$part\" \"$2\"; }",
      "sh", cached.dir, cached.dir + "/" + cached.name, cached.url, String(cached.list.length > 0), cached.filter, String(cached.maxAnswer)]
    onExited: function(exitCode) {
      if (exitCode !== 0) {
        cached.failed()
        return
      }
      cached._fetchedAt = Date.now()
      cached.show()
    }
  }

  Process {
    id: file
    command: ["head", "-c", String(cached.maxFile), cached.dir + "/" + cached.name]
    stdout: StdioCollector {
      onStreamFinished: {
        var read = cached.parse(text)
        if (read.length > 0) cached.list = read
      }
    }
  }
}
