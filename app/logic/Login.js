.pragma library
.import "Cli.js" as Cli

// `nordvpn login`, in the browser or with a pasted access token: what to run,
// what a running login needs next, and what a finished one means. Nothing here
// runs a process or keeps the token: Login.qml does.

var BROWSER_COMMAND = ["nordvpn", "login"]
// The login with an access token. With no token in its arguments NordVPN asks
// for it at a hidden prompt, which it does only in a terminal: script(1) of
// util-linux gives it one, whose echo is off from the start (-E never), keeps
// no record (/dev/null) and ends with the client's exit code (-e). It runs the
// command with $SHELL -c, so ENV names a plain shell. The spinner of the
// client would stand between its texts. The prompt does not end when its input
// does, so setpriv ends the login with the shell of the panel.
var TOKEN_COMMAND = ["setpriv", "--pdeathsig", "KILL", "script", "-qe", "-E", "never", "-c", "nordvpn login --token", "/dev/null"]
var ENV = { SHELL: "/bin/sh", DISABLE_TUI_LOADER: "1" }

// The paste field's access token, checked before anything runs:
//   32-256 letters and digits   { token }
//   anything else               { error: "signin.notSecret" }
// So nothing but a token reaches the terminal of the login, where a line break
// or a Ctrl key would mean something.
function accessToken(text) {
  var s = String(text || "").trim()
  // The tokens of today are 64 hex characters; a longer or shorter token of letters and digits passes too.
  if (/^[A-Za-z0-9]{32,256}$/.test(s)) return { token: s }
  return { error: "signin.notSecret" }
}

// What a running login needs, after each piece of what it prints: `out` is all
// of it so far, and `waiting` says that it has not got its token yet.
//   "stop"    it asks the consent question, which is never answered here, or
//             prints without end
//   "token"   it asks for the token: write it, once
//   ""        nothing
function step(out, waiting) {
  if (asksConsent(out) || out.length > 20000) return "stop"
  return waiting && asksToken(out) ? "token" : ""
}

// What a finished login means for the panel:
//   { consent: true }   it asked the consent question (re-read the settings, no error)
//   { signedIn: true }  signed in, or "You're already logged in." (read the account)
//   { url }             the page to open in the browser
//   { error }           a `signin.*` key (Labels.errorText) or the client's first line
// `token` is the pasted one, "" for the login in the browser.
function result(exitCode, out, token) {
  if (asksConsent(out)) return { consent: true }
  var s = Cli.stripAnsi(out).replace(TERMINAL_ASIDES, "")
  if (/already logged in/i.test(s)) return { signedIn: true }
  if (token) {
    // It says nothing and ends well when NordVPN's API has failed.
    if (exitCode === 0) return s.trim() !== "" ? { signedIn: true } : { error: "signin.timeout" }
    if (/access token is not valid|username or password is not correct|couldn[’']t log you in/i.test(s)) return { error: "signin.badToken" }
  } else {
    var url = exitCode === 0 ? page(s) : ""
    if (url !== "") return { url: url }
  }
  // The client writes a typographic apostrophe here, and a read can end in it.
  if (/you.{1,3}re offline/i.test(s)) return { error: "signin.offline" }
  // The client never repeats what was pasted; if one did, no part of it must
  // show, also where the line is cut.
  var line = token && s.indexOf(token) !== -1 ? "" : Cli.firstLine(s)
  return { error: line || "nordvpn exited with " + exitCode }  // i18n: ignore
}

// NordVPN's analytics consent question: its first line or its prompt, in the
// words of 6.2 or of 6.1.1. Every `login` form asks it first while the consent
// is undefined.
function asksConsent(out) {
  return /choose whether to help improve NordVPN|Your choice: \[y\/n\]|We value your privacy|Do you allow us to collect/i.test(Cli.stripAnsi(out))
}

// --- behind step() and result() --------------------------------------------

// What the client prints only in a terminal and is no answer: its prompt, and
// that there is a newer NordVPN.
var TERMINAL_ASIDES = /^.*Enter access token:[ \r]*$|^NordVPN \S+ is available\.\r?$|^See what.s changed: .*$/gm

// The client waits for the token: its prompt is the last thing it printed.
function asksToken(out) {
  return /Enter access token: *$/.test(Cli.stripAnsi(out))
}

// The page `nordvpn login` prints after "Continue in the browser:", or ""
// unless it is https on nordvpn.com or nordaccount.com (or
// a subdomain), printable ASCII with no space, 1000 characters at most: it
// goes to xdg-open.
function page(out) {
  var m = /Continue in the browser:[ \t]*(\S+)/.exec(out)
  var url = m ? m[1] : ""
  if (url.length > 1000 || /[^\x21-\x7e]/.test(url)) return ""
  return /(^|\.)(nordvpn|nordaccount)\.com$/i.test(httpsHost(url)) ? url : ""
}

// The host of an https address, or "". Letters, digits, dots and hyphens
// only: a browser reads a backslash as a slash, so "https://evil\.nordvpn.com"
// would open evil.
function httpsHost(url) {
  var m = /^https:\/\/([A-Za-z0-9.-]+)(?:[\/?#]|$)/i.exec(url)
  return m ? m[1] : ""
}
