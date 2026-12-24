.pragma library

// The plugin's own updates: GitHub's latest release against the files on the
// disk (manifest.json), and those files against the code that runs.

// The version of this code. Omarchy's shell keeps every QML and JS file it
// has loaded until it restarts, so after an update this code still runs, and
// manifest.json is of the new version. tools/check.mjs keeps the two equal.
var VERSION = "1.2.1"

// The version of the files on the disk, "" when manifest.json cannot be read.
function manifestVersion(text) {
  try {
    var version = JSON.parse(text).version
    return typeof version === "string" ? version : ""
  } catch (e) { return "" }
}

// The answer of api.github.com/repos/<repo>/releases/latest:
// { version: "1.0.1", url: "https://github.com/.../releases/tag/v1.0.1" },
// or null when it is not a release of the form vX.Y.Z.
function parseLatest(text) {
  var release
  try { release = JSON.parse(text) } catch (e) { return null }
  var match = release && typeof release.tag_name === "string" ? /^v?(\d+\.\d+\.\d+)$/.exec(release.tag_name) : null
  if (!match || release.draft || release.prerelease) return null
  var url = typeof release.html_url === "string" && release.html_url.indexOf("https://github.com/") === 0 ? release.html_url : ""
  return { version: match[1], url: url }
}

// True when version a (X.Y.Z) is higher than version b; false when either is not X.Y.Z.
function isNewer(a, b) {
  var x = /^(\d+)\.(\d+)\.(\d+)$/.exec(a || ""), y = /^(\d+)\.(\d+)\.(\d+)$/.exec(b || "")
  if (!x || !y) return false
  for (var i = 1; i <= 3; i++) {
    if (+x[i] !== +y[i]) return +x[i] > +y[i]
  }
  return false
}
