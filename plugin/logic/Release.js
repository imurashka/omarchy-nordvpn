.pragma library

// The plugin's own updates: GitHub's latest release against the version in
// manifest.json.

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
