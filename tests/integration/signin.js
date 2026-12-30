.pragma library
.import "common.js" as C

// Logged out: NordVPN's analytics consent step and the login. The fake's
// state `consent` is logged out with the consent not given (a fresh install,
// or logged out by a NordVPN update).

var POLICY_URL = "https://my.nordaccount.com/legal/privacy-policy/"

// The consent step is on show, with its buttons (in the language of the case).
function consentShown(t) {
  return t.until(function() { return t.panel.screen === "consent" && t.button(t.panel.strings.t("consent.allow")) !== null && t.button(t.panel.strings.t("consent.deny")) !== null }, 3000)
}

function policy(t) { return t.find(function(i) { return i.objectName === "consentPolicy" && i.visible }) }

function panelHeight(t) {
  var card = t.find(function(i) { return i.objectName === "lookPanelCard" })
  return card ? card.height : -1
}

function cursorOn(t, index) { return t.panel.hot("consent") && t.panel.consentIndex === index }

function sets(t) { return t.calls().filter(function(c) { return c.indexOf("nordvpn set ") === 0 }) }

// The pages opened in the browser (the sandbox's xdg-open logs "open <url>").
var LOGIN_PAGE = "https://api.nordvpn.com/v1/users/oauth/login-redirect?attempt="
function pages(t) { return t.calls().filter(function(c) { return c.indexOf("open " + LOGIN_PAGE) === 0 }) }

function count(t, line) { return t.calls().filter(function(c) { return c === line }).length }

// The login screen is on show, with the browser card (in the language of the case).
function signinShown(t) {
  return t.until(function() { return t.panel.screen === "signin" && t.card(t.panel.strings.t("signin.title")) !== null }, 3000)
}

function signinError(t) { return t.find(function(i) { return i.objectName === "signinError" && i.visible }) }

// The note of a logout that left the access token valid.
function tokenNote(t) { return t.find(function(i) { return i.objectName === "tokenNote" && i.visible }) }

// Log out as the keys do it: Settings, Account, Enter, then Log out in the dialog.
function signOut(t) {
  C.setView(t, "settings")
  C.settingCursor(t, "account")
  t.key(Qt.Key_Return)
  t.key(Qt.Key_Right)
  t.key(Qt.Key_Return)
}

// The browser's login of the last `login` ends as NordVPN's nordvpn://
// handler ends it: the Continue link goes to `nordvpn login --callback`.
function continueInBrowser(t) {
  t.fake("login --callback " + JSON.stringify(t.fake("browser-continue").trim()))
}

// The login's paste field, a test token the fake takes (VALID_TOKENS), and
// a paste: the text inserted where the caret is, as Ctrl+V does.
var TOKEN = "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855"
function field(t) { return t.panel.pasteField }
function paste(t, text) { field(t).insert(field(t).cursorPosition, text); t.wait(40) }
function submit(t) { return t.find(function(i) { return i.objectName === "signinSubmit" && i.visible }) }
function caption(t) {
  var line = t.find(function(i) { return i.objectName === "signinCaption" && i.visible })
  return line ? line.text : ""
}

// Where a pasted secret shows besides the field: the panel's texts and the
// string properties of the Service and of its login. Names only, so a failure
// never prints it.
function leaks(t, secret) {
  var out = t.findAll(function(i) { return i !== field(t) && typeof i.text === "string" && i.text.indexOf(secret) !== -1 })
    .map(function(i) { return String(i).split("(")[0] })
  var login = Array.prototype.filter.call(t.vpn.data, function(o) { return o && o.withToken !== undefined })[0]
  ;[t.vpn, login].forEach(function(owner) {
    for (var k in owner) {
      try { if (typeof owner[k] === "string" && owner[k].indexOf(secret) !== -1) out.push((owner === login ? "login." : "vpn.") + k) } catch (e) {}
    }
  })
  return out
}

// A token of its own for a case that looks for it in every process: the cases
// of other sandboxes use TOKEN at the same time.
function newToken() {
  var s = ""
  while (s.length < 64) s += Math.floor(Math.random() * 16).toString(16)
  return s
}

// How often the panel ran a login with a token. A call that has the token in it
// does not count, and no message prints one.
function tokenLogins(t) { return count(t, "nordvpn login --token") }

// Pastes `secret` and presses Enter, and looks at every process of the computer
// until `ended` is true (watch-secret.sh), then at every file of the sandbox:
// where the secret was, or [].
function shownWhile(t, secret, ended) {
  var dir = t.work + "/watch"
  function sh(command) { return t.sh("dir=" + JSON.stringify(dir) + "; " + command).trim() }
  sh("rm -rf \"$dir\"; mkdir -m 700 \"$dir\"; printf %s " + secret + " >\"$dir/secret\"")
  sh("setsid bash " + JSON.stringify(t.fakeScript.replace(/tools\/[^/]*$/, "tests/integration/watch-secret.sh")) + " \"$dir\" >/dev/null 2>&1 </dev/null &")
  t.check(t.until(function() { return Number(sh("cat \"$dir/looks\"")) > 0 }, 5000), "the watch did not start")
  var before = Number(sh("cat \"$dir/looks\""))
  paste(t, secret)
  t.key(Qt.Key_Return)
  t.check(t.until(ended, 8000), "the login did not end: " + t.vpn.lastError)
  var looks = Number(sh("cat \"$dir/looks\"")) - before
  t.check(looks > 3, "the watch looked only " + looks + " times")
  sh("touch \"$dir/stop\"")
  // The fake keeps the tokens it takes in its state.
  var files = sh("grep -rlsF --exclude=state --exclude-dir=watch -f \"$dir/secret\" " + JSON.stringify(t.work))
  return sh("sort -u \"$dir/found\"").split("\n").concat(files.split("\n")).filter(function(l) { return l !== "" })
}

// The logins that still run in this sandbox: "nordvpn", "script".
function running(t) {
  return t.sh("grep -lszxF \"FAKE_NORDVPN_DIR=$FAKE_NORDVPN_DIR\" /proc/[0-9]*/environ | while IFS=/ read -r _ _ pid _; do "
    + "tr '\\0' ' ' 2>/dev/null </proc/$pid/cmdline | grep -q 'logi[n]' && cat /proc/$pid/comm; done").split("\n").filter(function(l) { return l !== "" })
}

var cases = [
  { id: "SIGN-01", state: "consent", title: "Consent not given: the step stands in for the login card, cursor on Don't allow, keyboard on the panel", run: function(t) {
    t.check(consentShown(t), "no consent step: " + JSON.stringify(t.texts().slice(0, 8)))
    t.check(t.shows("Allow NordVPN to collect limited app performance data?") && t.shows("Browsing activity")
      && t.shows("Essential data") && t.shows("App performance data"), "texts: " + JSON.stringify(t.texts()))
    t.check(policy(t) && policy(t).text === "Privacy Policy", "no Privacy Policy link")
    t.check(!t.card("Log in to NordVPN"), "the login card shows too")
    t.check(!t.panel.searchField.visible && !t.shows("Favorites"), "search or tabs show")
    t.check(cursorOn(t, 0), "cursor not on Don't allow: " + t.panel.area + " " + t.panel.consentIndex)
    t.check(t.panel.keyCatcher.activeFocus, "the keyboard is not on the panel")
    t.eq(t.vpn.loggedIn, false, "logged in")
  } },
  { id: "SIGN-02", state: "signed-out", title: "No consent step when the consent is given, logged in, or the account is not known yet", run: function(t) {
    var bad = []
    t.wait(300)
    if (t.panel.screen === "consent" || !t.card("Log in to NordVPN")) bad.push("signed-out")
    t.start("off")
    if (t.panel.screen === "consent" || t.button("Allow")) bad.push("off")
    t.start("consent")
    consentShown(t)
    // The account not known yet (no answer, the daemon busy): the full panel, as before the first answer.
    C.pollSlowly(t)
    t.vpn.loggedIn = null
    t.wait(100)
    if (t.panel.screen === "consent" || !t.panel.ready || t.button("Don't allow")) bad.push("loggedIn null")
    t.eq(bad, [], "states with a consent step")
  } },
  { id: "SIGN-03", state: "consent", title: "The consent step is as tall as its text, shorter than the normal panel, the buttons at its bottom and as high as Quick connect", run: function(t) {
    consentShown(t)
    t.wait(200)
    var consent = panelHeight(t)
    var view = t.find(function(i) { return String(i).indexOf("ConsentView") === 0 && i.visible })
    var deny = t.button("Don't allow")
    t.check(view && deny && Math.abs(view.height - (deny.mapToItem(view, 0, 0).y + deny.height) - t.panel.metrics.group) < 1, "the buttons are not at the bottom")
    var height = deny ? deny.height : 0
    t.start("off")
    t.wait(200)
    t.eq(height, t.button("Quick connect").height, "button height")
    t.check(consent < panelHeight(t), "consent panel " + consent + " not shorter than off " + panelHeight(t))
  } },
  { id: "SIGN-04", state: "consent", vars: ["SET_SECONDS=0.5"], title: "Don't allow: set analytics off, then the login card with the cursor, the keyboard in the paste field", run: function(t) {
    consentShown(t)
    t.clearCalls()
    t.click(t.button("Don't allow"))
    t.eq(t.button("Allow").opacity, t.panel.metrics.offOpacity, "Allow while NordVPN saves it: opacity")
    t.check(C.called(t, "nordvpn set analytics off"), "calls " + t.calls())
    t.check(t.until(function() { return t.panel.screen !== "consent" && t.card("Log in to NordVPN") !== null }, 3000), "no login card: " + JSON.stringify(t.texts().slice(0, 8)))
    t.eq(t.vpn.vpnSettings.consent, "disabled", "consent")
    t.check(t.until(function() { return t.panel.hot("signin") && t.panel.signinIndex === 0 && t.panel.pasteField.activeFocus }, 1000), "cursor not on the login card, or the keyboard not in the paste field")
    // The keyboard follows: Enter presses the login card at once.
    t.clearCalls()
    t.key(Qt.Key_Return)
    t.check(C.called(t, "nordvpn login"), "Enter did not log in: " + t.calls())
  } },
  { id: "SIGN-06", state: "consent", title: "Enter right after the open refuses: set analytics off, never on", run: function(t) {
    consentShown(t)
    t.clearCalls()
    t.key(Qt.Key_Return)
    t.check(C.called(t, "nordvpn set analytics off"), "calls " + t.calls())
    t.eq(sets(t), ["nordvpn set analytics off"], "sets")
  } },
  { id: "SIGN-07", state: "consent", title: "Esc closes the panel and answers nothing; the next open asks again", run: function(t) {
    consentShown(t)
    t.clearCalls()
    t.key(Qt.Key_Escape)
    t.check(t.until(function() { return !t.panel.opened }, 1000), "still open")
    t.wait(300)
    t.eq(sets(t), [], "sets")
    t.panel.open()
    t.check(consentShown(t) && t.until(function() { return cursorOn(t, 0) }, 1000), "not asked again with the cursor on Don't allow")
  } },
  { id: "SIGN-08", state: "consent", title: "Arrows, and no letter: between the buttons, up to the Privacy Policy and back; Enter acts on the cursor", run: function(t) {
    consentShown(t)
    var steps = []
    function step(key, text) { if (text) t.type(text); else t.key(key); steps.push(t.panel.consentIndex) }
    step(Qt.Key_Right); step(Qt.Key_Right); step(Qt.Key_Left)
    step(0, "l"); step(0, "h")
    step(Qt.Key_Up); step(Qt.Key_Left); step(Qt.Key_Down)
    step(0, "k"); step(0, "j"); step(Qt.Key_Right)
    t.eq(steps, [1, 1, 0, 0, 0, -1, -1, 0, 0, 0, 1], "cursor after each key")
    t.clearCalls()
    t.key(Qt.Key_Return)
    t.check(C.called(t, "nordvpn set analytics on"), "Enter on Allow: " + t.calls())
    t.check(t.until(function() { return t.card("Log in to NordVPN") !== null }, 3000), "no login card")
  } },
  { id: "SIGN-09", state: "consent", title: "Privacy Policy: a click and Enter on it open Nord's page and close the panel; no answer is given", run: function(t) {
    consentShown(t)
    t.clearCalls()
    t.click(policy(t))
    t.check(C.called(t, "open " + POLICY_URL), "click: " + t.calls())
    C.closedFor(t, "the browser")
    t.clearCalls()
    t.key(Qt.Key_Up)
    t.check(cursorOn(t, -1), "cursor not on the link")
    t.key(Qt.Key_Return)
    t.check(C.called(t, "open " + POLICY_URL), "Enter: " + t.calls())
    C.closedFor(t, "the browser")
    t.eq(sets(t), [], "sets")
    t.check(t.panel.screen === "consent", "the step went")
  } },
  { id: "SIGN-10", state: "consent", vars: ["SET_FAIL=Setting analytics failed. Please try again."], title: "Allow by mouse sends the yes; when it fails, the client's words in the step, urgent, and the step stays", run: function(t) {
    consentShown(t)
    t.clearCalls(); t.click(t.button("Allow"))
    t.check(C.called(t, "nordvpn set analytics on"), "calls " + t.calls())
    t.check(t.until(function() { return t.vpn.lastError !== "" }, 3000), "no error")
    var line = t.find(function(i) { return i.objectName === "consentError" && i.visible })
    t.check(line && line.text === "Setting analytics failed. Please try again." && C.sameColor(line.color, t.panel.urgent), "no urgent line in the step")
    t.check(t.panel.screen === "consent" && t.button("Allow") !== null, "the step went")
  } },
  { id: "SIGN-11", state: "consent", title: "The whole way by keys: Enter refuses, Enter opens the browser, then, reopened, the normal panel with the cursor on Quick connect and the keyboard in the search", run: function(t) {
    consentShown(t)
    t.key(Qt.Key_Return)
    t.check(t.until(function() { return t.panel.hot("signin") }, 3000), "not on the login card")
    t.clearCalls()
    t.key(Qt.Key_Return)
    t.check(C.called(t, "nordvpn login"), "no login: " + t.calls())
    t.check(t.until(function() { return !t.panel.opened }, 3000), "the panel did not make room for the browser")
    // Opened again while the browser logs in: the screen changes under the open panel.
    t.panel.open()
    t.check(t.until(function() { return t.panel.hot("signin") && t.panel.pasteField.activeFocus }, 2000), "reopened, not on the login card")
    continueInBrowser(t)
    t.check(t.until(function() { return t.panel.ready && t.vpn.loggedIn === true }, 3500), "still logged out")
    t.check(t.until(function() { return t.panel.searchField.activeFocus }, 1000), "the keyboard is not in the search field")
    t.check(t.panel.hot("main") && t.panel.mainIndex === 0, "cursor not on the first button: " + t.panel.area + " " + t.panel.mainIndex)
    t.eq(C.mainTexts(t), ["Quick connect"], "buttons")
    t.type("ger")
    t.eq(t.panel.query, "ger", "typed text")
  } },

  { id: "SIGN-14", state: "signed-out", title: "Enter on the browser card: nordvpn login in the background, its page in the browser, the panel closes; no terminal; only a token login says Logging in…; the field still asks for a token; a second press is a second login", run: function(t) {
    t.check(signinShown(t), "no login card")
    t.check(t.panel.hot("signin") && t.panel.signinIndex === 0, "cursor not on the card: " + t.panel.area + " " + t.panel.signinIndex)
    var card = t.card("Log in to NordVPN"), glyph = C.textItem(t, card.glyph, card).parent
    t.clearCalls()
    t.key(Qt.Key_Return)
    t.eq(C.seen(t, function() { return caption(t) }, function() { return !t.panel.opened }, 3000), [""], "captions while the browser's login runs")
    t.check(t.until(function() { return pages(t).length === 1 }, 3000), "no login page opened: " + t.calls())
    t.eq(count(t, "nordvpn login"), 1, "logins")
    t.check(t.until(function() { return !t.panel.opened }, 2000), "the panel stayed open over the browser")
    t.check(t.vpn.waitingForBrowser && !t.vpn.signingIn, "not waiting for the browser")
    t.eq([card.pulsing, C.seen(t, function() { return glyph.opacity }, function() { return false }, 600)], [true, [1]], "pulses in the closed panel")
    // The pulse and the waiting words when it opens again.
    t.panel.open()
    t.check(t.until(function() { return t.shows("Finish in the browser. Nothing opened? Press to try again, or paste an access token below") }, 2000), "no waiting words: " + JSON.stringify(t.texts()))
    t.check(t.until(function() { return glyph.opacity < 1 }, 2000), "no pulse")
    // The field still takes only an access token, with no caption.
    t.eq([field(t).placeholderText, caption(t)], ["Or paste an access token", ""], "field and caption while waiting")
    var first = pages(t)[0]
    t.click(t.card("Log in to NordVPN"))
    t.check(t.until(function() { return pages(t).length === 2 }, 3000), "the second press opened no page: " + t.calls())
    t.eq(count(t, "nordvpn login"), 2, "logins")
    t.check(pages(t)[1] !== first, "the same attempt again: " + first)
    t.check(t.calls().every(function(c) { return c.indexOf("terminal ") !== 0 }), "a terminal ran: " + t.calls())
    t.eq(t.vpn.lastError, "", "error")
  } },
  { id: "SIGN-16", state: "signed-out", title: "Consent undefined behind the panel's back: a press shows the consent step at once, the question is never answered and no login is left running", run: function(t) {
    t.check(signinShown(t), "no login card")
    // The panel still believes the consent was given; the client asks first.
    C.pollSlowly(t)
    t.setVar("CONSENT=undefined")
    t.clearCalls()
    t.click(t.card("Log in to NordVPN"))
    t.check(C.called(t, "nordvpn login"), "no login: " + t.calls())
    t.check(t.until(function() { return t.panel.screen === "consent" && !t.vpn.signingIn }, 2000), "no consent step, or the login still runs")
    t.eq(t.vpn.lastError, "", "error")
    t.eq(pages(t), [], "pages opened")
    t.check(t.panel.opened, "the panel closed")
    t.eq(t.vpn.vpnSettings.consent, "undefined", "consent")
  } },
  { id: "SIGN-17", state: "signed-out", title: "Logged in elsewhere meanwhile: 'already logged in' counts as logged in, with no error and no page", run: function(t) {
    t.check(signinShown(t), "no login card")
    // The portal's terminal signed the client in while the panel showed the card.
    C.pollSlowly(t)
    t.setVar("LOGIN=yes")
    t.clearCalls()
    t.click(t.card("Log in to NordVPN"))
    t.check(t.until(function() { return t.panel.ready && t.vpn.loggedIn === true }, 3000), "still logged out")
    t.eq(t.vpn.lastError, "", "error")
    t.eq(pages(t), [], "pages opened")
  } },
  { id: "SIGN-18", state: "signed-out", vars: ["LOGIN_FAIL=<b>x</b> <img src=x> &lt;"], title: "A failed login: the client's line as plain text, urgent, in the login block; the panel stays open", run: function(t) {
    t.check(signinShown(t), "no login card")
    t.clearCalls()
    t.click(t.card("Log in to NordVPN"))
    t.check(t.until(function() { return signinError(t) !== null }, 3000), "no error line")
    var line = signinError(t)
    t.eq(line.text, "<b>x</b> <img src=x> &lt;", "error text")
    t.check(line.textFormat === 0 && C.sameColor(line.color, t.panel.urgent), "not plain (format 0) urgent text")
    t.check(t.panel.opened && t.panel.screen === "signin", "the panel closed or left the login")
    t.eq(pages(t), [], "pages opened")
  } },
  { id: "SIGN-19", state: "signed-out", vars: ["LOGIN_FAIL=You’re offline."], title: "Offline: the sentence of NordVPN's app, not the client's line", run: function(t) {
    t.check(signinShown(t), "no login card")
    t.key(Qt.Key_Return)
    t.check(t.until(function() { return signinError(t) !== null }, 3000), "no error line")
    t.eq(signinError(t).text, "You're offline. Please check your internet connection and try again", "error text")
  } },
  { id: "SIGN-20", state: "signed-out", vars: ["KILLSWITCH=enabled", "SET_SECONDS=0.5"], title: "Kill Switch on: a line says why, the browser card and Get an access token are off, the cursor starts on Turn off Kill Switch; Enter turns it off, a line says it stays off, and it is still off after a token login", run: function(t) {
    t.check(signinShown(t), "no login card")
    t.check(t.shows("Kill Switch is blocking the login. Turn it off for now to continue, or paste an access token"), "no Kill Switch line")
    t.eq(t.panel.signinItems, ["killSwitchOff", "paste"], "items")
    t.check(t.panel.hot("signin") && t.button("Turn off Kill Switch").hasCursor, "cursor not on the button")
    t.clearCalls()
    var card = t.card("Log in to NordVPN")
    t.check(card && !card.enabled, "the card is not off")
    t.eq([card.opacity, t.button("Get an access token").opacity], [t.panel.metrics.offOpacity, t.panel.metrics.offOpacity], "opacity of the card and of Get an access token")
    t.click(card)
    t.click(t.button("Get an access token"))
    t.wait(300)
    t.eq([count(t, "nordvpn login"), t.calls().filter(function(c) { return c.indexOf("open ") === 0 }), t.panel.opened], [0, [], true], "a way through the browser works")
    t.key(Qt.Key_Return); t.wait(100)
    t.eq(t.button("Turn off Kill Switch").opacity, t.panel.metrics.offOpacity, "Turn off Kill Switch while NordVPN saves it: opacity")
    t.check(C.called(t, "nordvpn set killswitch off"), "calls " + t.calls())
    t.check(t.until(function() { return t.shows("Kill Switch is off, and stays off after you log in") }, 3000), "no line that it stays off")
    t.check(!t.shows("Kill Switch is blocking") && t.button("Turn off Kill Switch") === null, "the first line stayed")
    t.check(t.button("Turn on Kill Switch") !== null, "no button to turn it on again")
    t.check(t.card("Log in to NordVPN").enabled && t.button("Get an access token").enabled, "the browser's ways are still off")
    t.check(t.panel.hot("signin") && t.card("Log in to NordVPN").hasCursor, "cursor not on the card")
    t.eq(count(t, "nordvpn login"), 0, "logins")
    t.type(TOKEN)
    t.key(Qt.Key_Return)
    t.check(t.until(function() { return t.vpn.loggedIn === true && t.panel.ready }, 3000), "still logged out")
    t.wait(800)
    t.eq([count(t, "nordvpn set killswitch on"), t.vpn.vpnSettings.killSwitch], [0, false], "turned on after the login")
    // A later logout does not bring the line back.
    t.vpn.logout()
    t.check(signinShown(t), "not logged out")
    t.check(!t.shows("Kill Switch is off") && t.button("Turn on Kill Switch") === null, "the line is back")
  } },
  { id: "SIGN-49", state: "signed-out", vars: ["KILLSWITCH=enabled"], title: "Kill Switch turned off at the login: Up and Enter turn it on again, and the panel says again that it blocks the login", run: function(t) {
    t.check(signinShown(t), "no login card")
    t.key(Qt.Key_Return)
    t.check(t.until(function() { return t.button("Turn on Kill Switch") !== null }, 3000), "not turned off")
    t.clearCalls()
    t.key(Qt.Key_Up)
    t.check(t.button("Turn on Kill Switch").hasCursor, "cursor not on Turn on Kill Switch")
    t.key(Qt.Key_Return)
    t.check(C.called(t, "nordvpn set killswitch on"), "calls " + t.calls())
    t.check(t.until(function() { return t.shows("Kill Switch is blocking the login.") }, 3000), "the line did not come back")
    t.check(t.button("Turn off Kill Switch") !== null && t.button("Turn off Kill Switch").hasCursor, "cursor not on Turn off Kill Switch")
    t.check(!t.card("Log in to NordVPN").enabled, "the card is on")
    // Off by another program: NordVPN's app takes its checkbox away then.
    t.setVar("KILLSWITCH=disabled")
    t.check(t.until(function() { return t.card("Log in to NordVPN").enabled }, 3000), "the card is still off")
    t.eq([t.shows("Kill Switch is off"), t.button("Turn on Kill Switch")], [false, null], "a line about what the panel did not do")
    t.check(t.card("Log in to NordVPN").hasCursor, "cursor not on the card")
  } },
  { id: "SIGN-65", state: "signed-out", vars: ["KILLSWITCH=enabled"], title: "A double click on Turn off Kill Switch turns it off only; a click on Turn on Kill Switch after it turns it on again", run: function(t) {
    t.check(signinShown(t), "no login card")
    var button = t.button("Turn off Kill Switch")
    t.hover(button); t.clearCalls()
    t.clickAt(button, button.width / 2, button.height / 2); t.wait(150)
    t.clickAt(button, button.width / 2, button.height / 2)
    t.check(t.until(function() { return t.button("Turn on Kill Switch") !== null }, 3000), "not turned off"); t.wait(500)
    t.eq(sets(t), ["nordvpn set killswitch off"], "commands")
    t.click(t.button("Turn on Kill Switch"))
    t.check(C.called(t, "nordvpn set killswitch on"), "a later click does nothing: " + t.calls())
  } },
  { id: "SIGN-66", state: "signed-out", vars: ["KILLSWITCH=enabled"], title: "A token in the field and Kill Switch turned off: the cursor is on the field, and Enter logs in with the token, not in the browser", run: function(t) {
    t.check(signinShown(t), "no login card")
    paste(t, TOKEN); t.clearCalls()
    t.click(t.button("Turn off Kill Switch"))
    t.check(t.until(function() { return t.button("Turn on Kill Switch") !== null }, 3000), "not turned off")
    t.check(submit(t).hasCursor, "cursor not on the field")
    t.key(Qt.Key_Return)
    t.check(t.until(function() { return t.panel.ready && t.vpn.loggedIn === true }, 3000), "the token did not log in")
    t.eq([tokenLogins(t), count(t, "nordvpn login"), pages(t)], [1, 0, []], "logins by token, in the browser, pages")
  } },
  { id: "SIGN-67", state: "connected", title: "A logout elsewhere during a search ends the search: the login has the cursor, and the next login shows the tab", run: function(t) {
    C.setView(t, "locations"); t.type("ger"); t.wait(150)
    t.fake("logout")
    t.check(signinShown(t), "no login card")
    t.eq([t.panel.query, t.card("Log in to NordVPN").hasCursor], ["", true], "query, cursor on the card")
    paste(t, TOKEN); t.key(Qt.Key_Return)
    t.check(t.until(function() { return t.panel.ready }, 3000), "not logged in"); t.wait(150)
    t.eq([t.panel.searchField.text, C.rowTitles(t).indexOf("Germany") > 0], ["", true], "field, all countries")
  } },
  { id: "SIGN-50", state: "signed-out", vars: ["KILLSWITCH=enabled"], title: "NordVPN refuses to turn Kill Switch on (its firewall is off; exit code 0): its sentence shows, and the button stays", run: function(t) {
    t.check(signinShown(t), "no login card")
    t.key(Qt.Key_Return)
    t.check(t.until(function() { return t.button("Turn on Kill Switch") !== null }, 3000), "not turned off")
    t.setVar("FIREWALL=disabled")
    t.click(t.button("Turn on Kill Switch"))
    t.check(t.until(function() { return signinError(t) !== null }, 3000), "no error line")
    t.eq(signinError(t).text, "Firewall must be enabled to use 'Kill Switch'.", "error text")
    t.wait(500)
    t.check(t.shows("Kill Switch is off, and stays off after you log in") && t.button("Turn on Kill Switch") !== null, "the line or the button went away")
  } },
  { id: "SIGN-48", state: "signed-out", title: "Down from the card with the paste field empty steps over it to Get an access token; Up goes back to the card", run: function(t) {
    t.check(signinShown(t), "no login card")
    t.key(Qt.Key_Down)
    t.check(t.panel.signinItems[t.panel.signinIndex] === "tokens" && t.button("Get an access token").hasCursor, "cursor not on Get an access token: " + t.panel.signinItems[t.panel.signinIndex])
    t.key(Qt.Key_Up)
    t.check(t.panel.signinItems[t.panel.signinIndex] === "login" && t.card("Log in to NordVPN").hasCursor, "cursor not back on the card")
  } },
  { id: "SIGN-47", state: "connected", vars: ["KILLSWITCH=enabled"], title: "Logout with Kill Switch on: the question says the computer has no internet until the next connect", run: function(t) {
    C.setView(t, "settings")
    t.panel.activateSetting("account")
    t.check(t.until(function() { return t.shows("Log out of NordVPN on this computer? The VPN disconnects. Kill Switch stays on, so there is no internet until you connect again") }, 2000), "texts: " + JSON.stringify(t.texts()))
  } },

  { id: "SIGN-24", state: "consent", title: "The whole way by keys with a token: Enter refuses, the keyboard is in the paste field, typing puts the cursor on its row, Enter logs in; the token shows nowhere", run: function(t) {
    consentShown(t)
    t.key(Qt.Key_Return)
    t.check(t.until(function() { return t.panel.screen === "signin" && t.panel.hot("signin") && t.panel.signinIndex === 0 && field(t).activeFocus }, 3000), "not on the card with the keyboard in the field")
    t.clearCalls()
    t.type(TOKEN)
    t.check(field(t).text.length === TOKEN.length, "the field did not take the typed token")
    t.check(field(t).displayText.indexOf(TOKEN.slice(0, 4)) === -1, "the field shows the token")
    t.check(t.panel.signinItems[t.panel.signinIndex] === "paste" && submit(t) && submit(t).hasCursor, "the cursor did not follow the text")
    t.eq(caption(t), "", "caption")
    t.eq(leaks(t, TOKEN), [], "the token shows in")
    t.key(Qt.Key_Return)
    t.check(field(t).text === "", "the field kept the token")
    t.check(C.called(t, "nordvpn login --token"), "no token login")
    t.check(t.until(function() { return t.panel.ready && t.vpn.loggedIn === true }, 3000), "still logged out")
    t.check(t.until(function() { return t.panel.searchField.activeFocus }, 1000), "the keyboard is not in the search field")
    t.check(t.panel.hot("main") && t.panel.mainIndex === 0, "cursor not on the first button: " + t.panel.area + " " + t.panel.mainIndex)
    t.eq(C.mainTexts(t), ["Quick connect"], "buttons")
    t.eq(leaks(t, TOKEN), [], "the token is kept in")
    t.eq(t.vpn.lastError, "", "error")
  } },
  { id: "SIGN-28", state: "signed-out", title: "A token NordVPN refuses, by the Log in button: the panel's words in the urgent color, the field empty", run: function(t) {
    t.check(signinShown(t), "no login card")
    var wrong = "0000000000000000000000000000000000000000000000000000000000000000"
    t.clearCalls()
    t.type(wrong)
    t.click(submit(t))
    t.check(C.called(t, "nordvpn login --token"), "no token login: " + t.calls())
    t.check(t.until(function() { return signinError(t) !== null }, 3000), "no error line")
    var line = signinError(t)
    t.eq(line.text, "We couldn't log you in - the access token is not valid. Copy it again, or make a new one in Nord Account", "error")
    t.check(C.sameColor(line.color, t.panel.urgent), "not urgent")
    t.check(field(t).text === "", "the field kept the token")
    t.eq(t.vpn.loggedIn, false, "logged in")
  } },
  { id: "SIGN-29", state: "signed-out", title: "Not a token, a Continue link included: the caption says so while typing, Enter runs nothing and says it again in the urgent color; neither line moves Get an access token", run: function(t) {
    t.check(signinShown(t), "no login card")
    var bad = []
    function tokensAt() { t.wait(40); return t.button("Get an access token").mapToItem(null, 0, 0).y }
    var at = tokensAt()
    ;["-x", "hello world", "nordvpn://login?action=login&exchange_token=0123456789abcdef&status=done", "https://nordaccount.com/product/nordvpn/login/success?exchange_token=abc"].forEach(function(text) {
      t.clearCalls()
      t.type(text)
      if (caption(t) !== "This is not an access token") bad.push(text + ": caption " + caption(t))
      if (tokensAt() !== at) bad.push(text + ": the caption moved the button")
      t.key(Qt.Key_Return)
      t.wait(300)
      if (t.calls().some(function(c) { return c.indexOf("nordvpn login") === 0 })) bad.push(text + ": ran " + t.calls())
      var line = signinError(t)
      if (!line || line.text !== "This is not an access token" || !C.sameColor(line.color, t.panel.urgent)) bad.push(text + ": error " + (line ? line.text : "none"))
      if (tokensAt() !== at) bad.push(text + ": the error moved the button")
      if (field(t).text !== "") bad.push(text + ": the field kept it")
    })
    t.eq(bad, [], "texts")
  } },
  { id: "SIGN-30", state: "signed-out", title: "The field forgets: Esc empties it, then closes the panel; closing empties it; so does a login from outside", run: function(t) {
    t.check(signinShown(t), "no login card")
    t.type(TOKEN)
    t.key(Qt.Key_Escape)
    t.check(field(t).text === "" && t.panel.opened, "the first Esc did not only empty the field")
    t.check(t.panel.signinIndex === 0, "the cursor did not go back to the card")
    t.key(Qt.Key_Escape)
    t.check(t.until(function() { return !t.panel.opened }, 1000), "the second Esc did not close the panel")
    t.panel.open()
    t.check(t.until(function() { return field(t).activeFocus }, 2000), "no keyboard in the field")
    t.type(TOKEN)
    t.panel.close()
    t.wait(100)
    // A closed panel may unload its content: the field is checked as the next open shows it.
    t.check(!field(t) || field(t).text === "", "closing kept the token")
    t.panel.open()
    t.check(t.until(function() { return field(t).activeFocus }, 2000), "no keyboard in the field")
    t.check(field(t).text === "", "the reopened field has the token")
    t.type(TOKEN)
    // The portal's terminal signed the client in while the panel had the token.
    t.setVar("LOGIN=yes")
    t.check(t.until(function() { return t.panel.ready }, 3000), "still logged out")
    t.check(field(t).text === "", "the hidden field kept the token")
    t.eq(t.calls().filter(function(c) { return c.indexOf("nordvpn login") === 0 }).length, 0, "logins")
  } },
  { id: "SIGN-31", state: "signed-out", title: "In the field, letters are text: no shortcut runs and hjkl move nothing; Down leaves the row, Enter on Get an access token opens Nord Account and closes the panel", run: function(t) {
    t.check(signinShown(t), "no login card")
    t.clearCalls()
    var view = t.panel.view
    t.type("hjkl cdr 1234")
    t.eq(field(t).text, "hjkl cdr 1234", "field")
    t.eq([t.panel.view, t.panel.signinItems[t.panel.signinIndex]], [view, "paste"], "view or cursor")
    t.eq(t.calls().filter(function(c) { return /^nordvpn (connect|disconnect|login)/.test(c) }), [], "commands")
    var caret = field(t).cursorPosition
    t.key(Qt.Key_Left)
    t.check(field(t).cursorPosition === caret - 1 && t.panel.signinItems[t.panel.signinIndex] === "paste", "Left did not move the caret only")
    t.key(Qt.Key_Down)
    t.check(t.button("Get an access token").hasCursor, "Down did not reach Get an access token")
    t.key(Qt.Key_Return)
    t.check(C.called(t, "open https://my.nordaccount.com/dashboard/nordvpn/access-tokens"), "no token page: " + t.calls())
    t.check(t.until(function() { return !t.panel.opened }, 2000), "the panel stayed open over the browser")
    t.check(!field(t) || field(t).text === "", "closing kept the text")
    t.panel.open()
    t.check(t.until(function() { return field(t) && field(t).activeFocus }, 2000), "no keyboard in the field")
    t.eq(field(t).text, "", "the reopened field")
  } },

  { id: "SIGN-34", state: "signed-out", title: "Log out after a token login: the note that the token still works, under Get an access token; gone after a reopen", run: function(t) {
    t.check(signinShown(t), "no login card")
    paste(t, TOKEN)
    t.click(submit(t))
    t.check(t.until(function() { return t.panel.ready && t.vpn.loggedIn === true }, 3000), "the token did not log in")
    t.check(t.until(function() { return t.panel.searchField.activeFocus }, 1000), "the keyboard is not in the search field")
    t.clearCalls()
    signOut(t)
    t.check(C.called(t, "nordvpn logout"), "no logout: " + t.calls())
    t.check(t.until(function() { return t.panel.screen === "signin" && tokenNote(t) !== null }, 3000), "no note: " + JSON.stringify(t.texts()))
    var note = tokenNote(t), tokens = t.button("Get an access token")
    t.eq(note.text, "You are logged out. Your access token is still valid and can be used to log in again until you revoke it in Nord Account", "note")
    t.check(t.until(function() { return tokens.mapToItem(null, 0, 0).y + tokens.height <= note.mapToItem(null, 0, 0).y + 0.01 }, 1000), "the note is not under Get an access token")
    t.check(C.sameColor(note.color, t.panel.dim), "the note is not grey")
    t.check(t.until(function() { return field(t) && field(t).activeFocus }, 1000), "the keyboard is not in the paste field")
    t.eq(t.panel.signinItems.indexOf("tokenNote"), -1, "the note takes the cursor")
    t.eq(t.vpn.lastError, "", "error")
    t.check(C.notCalled(t, "nordvpn logout --revoke-token") && C.notCalled(t, "terminal"), "revoked, or a terminal: " + t.calls())
    t.panel.close(); t.wait(100); t.panel.open()
    t.check(t.until(function() { return field(t) && field(t).activeFocus }, 2000), "no keyboard in the field after a reopen")
    t.check(tokenNote(t) === null, "the note survived the panel")
  } },
  { id: "SIGN-35", state: "connected", title: "Log out after a browser login: the VPN goes down, the login shows with no note and no waiting", run: function(t) {
    t.clearCalls()
    signOut(t)
    t.check(C.called(t, "nordvpn logout"), "no logout: " + t.calls())
    t.check(signinShown(t), "no login card")
    t.check(t.until(function() { return t.vpn.connectionState === "disconnected" }, 2000), "the VPN stayed up")
    t.wait(300)
    t.check(tokenNote(t) === null, "a note after a browser login")
    t.check(!t.vpn.waitingForBrowser && caption(t) === "", "waits for a browser: " + caption(t))
    t.eq(t.card(t.panel.strings.t("signin.title")).description, t.panel.strings.t("signin.help"), "card text")
  } },
  { id: "SIGN-36", state: "connected", vars: ["LOGOUT_FAIL=<b>x</b> Something went wrong."], title: "A failed logout: the client's line over the map as plain text, still logged in, with the VPN off as NordVPN leaves it", run: function(t) {
    t.clearCalls()
    signOut(t)
    t.check(C.called(t, "nordvpn logout"), "no logout: " + t.calls())
    t.check(t.until(function() { return t.vpn.lastError !== "" && !t.vpn.busy }, 3000), "no error")
    t.wait(300)
    t.eq(t.vpn.lastError, "<b>x</b> Something went wrong.", "error")
    t.check(t.panel.ready && t.vpn.loggedIn === true && t.panel.screen !== "signin", "logged out")
    t.eq(t.vpn.connectionState, "disconnected", "state")
    C.warned(t, "<b>x</b> Something went wrong.")
    t.check(t.shows("Could not log out"), "no title")
    var line = C.textItem(t, "<b>x</b> Something went wrong.")
    t.check(line && line.textFormat === 0, "not plain text (format 0)")
  } },
  { id: "SIGN-37", state: "off", vars: ["LOGIN_BY=token"], title: "The note goes when a login starts", run: function(t) {
    signOut(t)
    t.check(t.until(function() { return tokenNote(t) !== null }, 3000), "no note")
    t.type("0000000000000000000000000000000000000000000000000000000000000000")
    t.key(Qt.Key_Return)
    t.check(t.until(function() { return signinError(t) !== null }, 3000), "the wrong token gave no error")
    t.check(tokenNote(t) === null, "the note stayed")
  } },

  { id: "SIGN-38", state: "signed-out", title: "A login error stays on the login, not over the map; logged in from the browser meanwhile, the normal panel shows no error", run: function(t) {
    t.check(signinShown(t), "no login card")
    t.click(t.card("Log in to NordVPN"))
    t.check(t.until(function() { return !t.panel.opened }, 3000), "the panel stayed open")
    t.panel.open()
    t.check(t.until(function() { return field(t) && field(t).activeFocus }, 2000), "no keyboard in the field")
    paste(t, "0000000000000000000000000000000000000000000000000000000000000000")
    t.key(Qt.Key_Return)
    t.check(t.until(function() { return signinError(t) !== null }, 3000), "no error line")
    t.eq(C.told(t), "", "the login error over the map too")
    // The portal's terminal finishes the browser's login while the error shows.
    continueInBrowser(t)
    t.check(t.until(function() { return t.panel.ready && t.vpn.loggedIn === true }, 3500), "still logged out")
    t.eq([t.vpn.lastError, C.told(t)], ["", ""], "error, over the map")
  } },
  { id: "SIGN-62", state: "signed-out", vars: ["LOGIN_SECONDS=1"], settings: { favorites: [], recent: [], refreshIntervalSec: 3 }, title: "A token that is refused after the panel closed, then a login elsewhere: the next opening shows no login error over the map", run: function(t) {
    t.check(signinShown(t), "no login card")
    paste(t, "0000000000000000000000000000000000000000000000000000000000000000")
    t.key(Qt.Key_Return); t.panel.close()
    t.check(t.until(function() { return t.vpn.lastError !== "" }, 5000), "the token was not refused")
    t.setVar("LOGIN=yes")
    t.check(t.until(function() { return t.vpn.loggedIn === true }, 8000), "still logged out")
    t.panel.open(); t.wait(200)
    t.eq([t.panel.ready, C.told(t)], [true, ""], "the normal panel, over the map")
  } },
  { id: "SIGN-39", state: "connected", vars: ["ACCOUNT_SECONDS=1.5"], title: "A logout while an account check runs: the check after it sees the logout", run: function(t) {
    // A check that started before the logout answers "logged in".
    t.vpn.refreshDetails()
    t.vpn.logout()
    t.check(t.until(function() { return t.panel.screen === "signin" && t.vpn.loggedIn === false }, 6000), "still the normal panel: " + t.panel.screen)
  } },
  { id: "SIGN-40", state: "off", title: "Logged out behind the panel's back: a connect that says 'not logged in' brings the login, with no stale error", run: function(t) {
    C.pollSlowly(t)
    t.setVar("LOGIN=no")
    C.clickRow(t, "Germany")
    t.check(t.until(function() { return t.panel.screen === "signin" }, 4000), "no login: " + t.panel.screen + " " + t.vpn.lastError)
    t.eq(t.vpn.lastError, "", "error")
  } },
  { id: "SIGN-41", state: "signed-out", title: "A refused token login reads the account again: the daemon may have logged in after all", run: function(t) {
    t.check(signinShown(t), "no login card")
    // An open panel reads the account every second anyway.
    C.pollSlowly(t); t.wait(1200); t.clearCalls()
    paste(t, "0000000000000000000000000000000000000000000000000000000000000000")
    t.key(Qt.Key_Return)
    t.check(t.until(function() { return signinError(t) !== null }, 3000), "no error line")
    t.check(t.until(function() {
      var calls = t.calls(), i = calls.findIndex(function(c) { return c.indexOf("nordvpn login --token") === 0 })
      return i !== -1 && calls.slice(i + 1).indexOf("nordvpn account") !== -1
    }, 2000), "no account check after the login: " + t.calls())
  } },
  { id: "SIGN-42", state: "signed-out", title: "The daemon blips while the browser logs in: the panel keeps waiting and sees the login", run: function(t) {
    t.check(signinShown(t), "no login card")
    t.click(t.card("Log in to NordVPN"))
    t.check(t.until(function() { return !t.panel.opened }, 3000), "the panel stayed open")
    t.panel.open()
    t.setVar("PROBLEM=daemon")
    t.check(t.until(function() { return t.vpn.problem === "daemon" }, 5000), "still an answer")
    t.eq(t.vpn.loggedIn, false, "the last answer about the account")
    t.setVar("PROBLEM=")
    t.check(t.until(function() { return t.vpn.problem === "" && signinShown(t) }, 5000), "no login again")
    t.check(t.vpn.waitingForBrowser, "the wait for the browser stopped")
    continueInBrowser(t)
    t.check(t.until(function() { return t.panel.ready && t.vpn.loggedIn === true }, 3500), "still logged out")
    t.check(!t.vpn.waitingForBrowser, "still waiting for the browser after the login")
  } },
  { id: "SIGN-43", state: "signed-out", title: "A settings read while a token is in the field keeps the cursor on its row", run: function(t) {
    t.check(signinShown(t), "no login card")
    paste(t, TOKEN)
    t.eq(t.panel.signinItems[t.panel.signinIndex], "paste", "cursor")
    t.clearCalls()
    t.vpn.refreshDetails()
    t.check(t.until(function() { return C.called(t, "nordvpn settings") }, 2000), "no settings read")
    t.wait(500)
    t.eq(t.panel.signinItems[t.panel.signinIndex], "paste", "cursor after the read")
  } },
  { id: "SIGN-44", state: "signed-out", title: "Settings not known yet: a pasted token says NordVPN did not answer and reads the settings; the next try logs in", run: function(t) {
    t.check(signinShown(t), "no login card")
    C.pollSlowly(t)
    t.wait(300)
    var s = {}
    for (var k in t.vpn.vpnSettings) s[k] = t.vpn.vpnSettings[k]
    s.known = false
    t.vpn.vpnSettings = s
    t.clearCalls()
    paste(t, TOKEN)
    t.key(Qt.Key_Return)
    t.check(t.until(function() { return signinError(t) !== null }, 2000), "no error line")
    t.eq(signinError(t).text, "NordVPN did not answer. Try again", "error")
    t.check(t.until(function() { return C.called(t, "nordvpn settings") && t.vpn.vpnSettings.known }, 3000), "the settings were not read again")
    t.eq(t.calls().filter(function(c) { return c.indexOf("nordvpn login") === 0 }), [], "logins")
    paste(t, TOKEN)
    t.key(Qt.Key_Return)
    t.check(t.until(function() { return t.panel.ready && t.vpn.loggedIn === true }, 3000), "the next try did not log in")
  } },
  { id: "SIGN-45", state: "off", vars: ["LOGIN_BY=token"], title: "A logout that ends after the panel closed leaves no note for the next open", run: function(t) {
    t.vpn.logout()
    t.panel.close()
    t.check(t.until(function() { return t.vpn.loggedIn === false && !t.vpn.busy }, 3000), "not logged out")
    t.panel.open()
    t.check(signinShown(t), "no login card")
    t.wait(200)
    t.check(tokenNote(t) === null, "the note shows")
  } },
  { id: "SIGN-46", state: "signed-out", title: "Hovering the empty paste field leaves the cursor; with text in it, the hover puts the cursor on Log in", run: function(t) {
    t.check(signinShown(t), "no login card")
    // Offscreen, a Controls field takes no hover unless asked (it follows the platform's hover hint).
    field(t).hoverEnabled = true
    t.hover(field(t))
    t.check(field(t).hovered, "the field takes no hover")
    t.eq(t.panel.signinItems[t.panel.signinIndex], "login", "cursor over the empty field")
    paste(t, TOKEN)
    t.hover(t.card("Log in to NordVPN"))
    t.eq(t.panel.signinItems[t.panel.signinIndex], "login", "cursor over the card")
    t.hover(field(t))
    t.eq(t.panel.signinItems[t.panel.signinIndex], "paste", "cursor over the field with text")
    t.check(submit(t) && submit(t).hasCursor, "Log in does not show the cursor")
  } },

  // Done in a terminal or in NordVPN's app while the panel is open
  { id: "SIGN-51", state: "consent", title: "The consent is given elsewhere: the login shows; it is open again: the question is back", run: function(t) {
    t.check(consentShown(t), "no consent step")
    t.fake("set analytics off")
    t.check(t.until(function() { return t.panel.screen === "signin" && t.panel.pasteField.activeFocus }, 3000), "no login: " + t.panel.screen)
    t.setVar("CONSENT=undefined")
    t.check(consentShown(t), "the question did not come back: " + t.panel.screen)
  } },
  { id: "SIGN-52", state: "off", title: "Logged out and in again elsewhere, with the VPN off: the login shows, then the normal panel", run: function(t) {
    t.fake("logout")
    t.check(t.until(function() { return t.panel.screen === "signin" }, 3000), "no login: " + t.panel.screen)
    t.fake("login --token " + TOKEN)
    t.check(t.until(function() { return t.panel.ready && t.vpn.loggedIn === true }, 3000), "still the login")
    t.eq([t.vpn.lastError, C.mainTexts(t)], ["", ["Quick connect"]], "error, buttons")
  } },
  { id: "SIGN-53", state: "signed-out", title: "Kill Switch turned on and off elsewhere: the panel says that it blocks the login, then lets the browser in again", run: function(t) {
    t.check(signinShown(t), "no login card")
    t.fake("set killswitch on")
    t.check(t.until(function() { return t.shows("Kill Switch is blocking the login.") && t.button("Turn off Kill Switch") !== null }, 3000), "no Kill Switch line")
    t.check(t.button("Turn off Kill Switch").hasCursor && !t.card("Log in to NordVPN").enabled, "cursor not on the button, or the card is on")
    t.fake("set killswitch off")
    t.check(t.until(function() { return t.card("Log in to NordVPN").enabled }, 3000), "the card is still off")
    t.eq([t.shows("Kill Switch is"), t.button("Turn on Kill Switch")], [false, null], "a line about what the panel did not do")
  } },
  { id: "SIGN-54", state: "signed-out", vars: ["ACCOUNT_SECONDS=1", "LOGIN_SECONDS=0.6"], title: "A token login says Logging in… until the normal panel shows, with the browser card off, and an account check that began before it does not bring the login back", run: function(t) {
    t.check(signinShown(t), "no login card")
    paste(t, TOKEN)
    t.key(Qt.Key_Return)
    t.check(t.until(function() { return caption(t) === "Logging in…" }, 1000), "caption " + caption(t))
    var card = t.card("Log in to NordVPN")
    t.check(!card.enabled, "the browser card is on")
    t.clickAt(card, card.width / 2, card.height / 2)
    var captions = C.seen(t, function() { return t.panel.ready && t.vpn.loggedIn ? "normal" : caption(t) }, function() { return t.panel.ready && t.vpn.loggedIn === true }, 5000)
    t.eq(captions, ["Logging in…", "normal"], "captions")
    t.check(!t.vpn.signingIn, "still logging in")
    var back = false
    function watch() { if (t.vpn.loggedIn !== true) back = true }
    t.vpn.loggedInChanged.connect(watch); t.wait(2500); t.vpn.loggedInChanged.disconnect(watch)
    t.eq([back, t.vpn.email], [false, "someone@example.com"], "the login came back, email")
    t.eq(count(t, "nordvpn login"), 0, "logins in the browser")
  } },
  { id: "SIGN-63", state: "signed-out", vars: ["ACCOUNT_FAIL=Something went wrong. Please try again."], title: "NordVPN logs in and nordvpn account gives no answer: the normal panel all the same, and the email comes with the next answer", run: function(t) {
    t.check(signinShown(t), "no login card")
    paste(t, TOKEN)
    t.key(Qt.Key_Return)
    t.check(t.until(function() { return t.panel.ready && t.vpn.loggedIn === true }, 3000), "still the login")
    t.wait(500)
    t.eq([t.panel.ready, t.vpn.signingIn, t.vpn.lastError, t.vpn.email], [true, false, "", ""], "the normal panel, logging in, error, email")
    t.setVar("ACCOUNT_FAIL=")
    t.panel.close(); t.panel.open()
    t.check(t.until(function() { return t.vpn.email === "someone@example.com" }, 3000), "no email")
  } },

  // The way of a pasted token to the client: NordVPN's hidden prompt
  { id: "SIGN-55", state: "signed-out", vars: ["LOGIN_SECONDS=2"], title: "A token login that works: the token is in no command line, no environment and no file, at no moment", run: function(t) {
    t.check(signinShown(t), "no login card")
    var secret = newToken()
    t.setVar("VALID_TOKENS=" + secret)
    t.clearCalls()
    t.eq(shownWhile(t, secret, function() { return t.panel.ready && t.vpn.loggedIn === true }), [], "the token shows in")
    t.eq(tokenLogins(t), 1, "logins")
    t.eq([t.vpn.lastError, leaks(t, secret), running(t)], ["", [], []], "error, texts with the token, logins left")
  } },
  { id: "SIGN-56", state: "signed-out", vars: ["LOGIN_SECONDS=2"], title: "A token that NordVPN refuses shows nowhere either", run: function(t) {
    t.check(signinShown(t), "no login card")
    var secret = newToken()
    t.eq(shownWhile(t, secret, function() { return signinError(t) !== null }), [], "the token shows in")
    t.eq(signinError(t).text, "We couldn't log you in - the access token is not valid. Copy it again, or make a new one in Nord Account", "error")
    t.eq([leaks(t, secret), running(t)], [[], []], "texts with the token, logins left")
  } },
  { id: "SIGN-57", state: "signed-out", vars: ["LOGIN_SECONDS=999"], title: "A token login that hangs is stopped at its limit: NordVPN did not answer, the token shows nowhere, and no process is left", run: function(t) {
    t.check(signinShown(t), "no login card")
    t.vpn.signinLimitMs = 2500
    var secret = newToken()
    t.eq(shownWhile(t, secret, function() { return signinError(t) !== null }), [], "the token shows in")
    t.eq(signinError(t).text, "NordVPN did not answer. Try again", "error")
    t.eq([t.vpn.signingIn, t.vpn.loggedIn, leaks(t, secret)], [false, false, []], "logging in, logged in, texts with the token")
    t.check(t.until(function() { return running(t).length === 0 }, 1000), "left running: " + running(t))
    // The next try is a login of its own.
    t.setVar("LOGIN_SECONDS=")
    paste(t, TOKEN)
    t.key(Qt.Key_Return)
    t.eq(C.seen(t, function() { return t.vpn.lastError }, function() { return t.panel.ready && t.vpn.loggedIn === true }, 3000), [""], "errors of the next try")
    t.check(t.panel.ready && t.vpn.loggedIn === true, "the next try did not log in")
  } },
  { id: "SIGN-58", state: "signed-out", title: "Consent undefined behind the panel's back: the question shows at once and never gets the pasted token; no login is left running", run: function(t) {
    t.check(signinShown(t), "no login card")
    C.pollSlowly(t)
    // Its first letter would be the answer yes.
    var secret = "y" + TOKEN.slice(1)
    t.setVar("CONSENT=undefined", "VALID_TOKENS=" + secret)
    t.clearCalls()
    paste(t, secret)
    t.key(Qt.Key_Return)
    t.check(t.until(function() { return t.panel.screen === "consent" && !t.vpn.signingIn }, 1500), "no consent step, or the login still runs: " + t.panel.screen)
    t.eq(tokenLogins(t), 1, "logins")
    t.wait(300)
    t.eq([t.vpn.lastError, t.vpn.vpnSettings.consent, t.vpn.loggedIn, running(t)], ["", "undefined", false, []], "error, consent, logged in, logins left")
  } },
  { id: "SIGN-59", state: "signed-out", title: "Logged in elsewhere meanwhile: a pasted token gets no prompt, and 'already logged in' counts as logged in", run: function(t) {
    t.check(signinShown(t), "no login card")
    C.pollSlowly(t)
    t.setVar("LOGIN=yes")
    t.clearCalls()
    paste(t, TOKEN)
    t.key(Qt.Key_Return)
    t.check(t.until(function() { return t.panel.ready && t.vpn.loggedIn === true }, 3000), "still logged out")
    t.eq([tokenLogins(t), t.vpn.lastError, running(t)], [1, "", []], "logins, error, logins left")
  } },
  { id: "SIGN-60", state: "signed-out", vars: ["LATEST=9.9.9"], title: "A pasted token and no internet, or an error the panel does not know: the panel's sentence, or the client's line, not the newer NordVPN that a client names in a terminal; with that line a token still logs in", run: function(t) {
    t.check(signinShown(t), "no login card")
    var said = [["You’re offline.", "You're offline. Please check your internet connection and try again"], ["Something went wrong.", "Something went wrong."]].map(function(e) {
      t.setVar("LOGIN_FAIL=" + e[0])
      C.say(t, { error: "" })
      paste(t, TOKEN)
      t.key(Qt.Key_Return)
      t.check(t.until(function() { return signinError(t) !== null && !t.vpn.signingIn }, 3000), "no error line for " + e[0])
      return signinError(t).text === e[1] ? "" : signinError(t).text
    })
    t.eq(said, ["", ""], "other words")
    t.setVar("LOGIN_FAIL=")
    paste(t, TOKEN)
    t.key(Qt.Key_Return)
    t.check(t.until(function() { return t.panel.ready && t.vpn.loggedIn === true }, 3000), "the token did not log in")
  } },
  { id: "SIGN-61", state: "signed-out", vars: ["LOGIN_SECONDS=0.6"], title: "The panel closes right after Enter: the login goes on, and the next open shows the normal panel with no error", run: function(t) {
    t.check(signinShown(t), "no login card")
    t.clearCalls()
    paste(t, TOKEN)
    t.key(Qt.Key_Return)
    t.panel.close()
    t.check(t.until(function() { return t.vpn.loggedIn === true && !t.vpn.signingIn }, 5000), "not logged in with the panel closed")
    t.panel.open()
    t.check(t.until(function() { return t.panel.ready && t.panel.screen !== "signin" }, 2000), "the login shows: " + t.panel.screen)
    t.eq([tokenLogins(t), t.vpn.lastError, running(t)], [1, "", []], "logins, error, logins left")
  } },

  // In the real bar, by hand (`bar`: the steps; tests/README.md)
  { id: "SIGN-12", p: 2, bar: "The maintainer only: on a NordVPN client with the consent undefined (a fresh install, see docs/nordvpn-cli.md), open the panel, press `Enter`",
    expected: "The consent step shows, as tall as its text, with the cursor on `Don't allow`. `Enter` runs `nordvpn set analytics off`; `nordvpn settings` says `User Consent: disabled`; the login card shows and `Enter` on it starts the login",
    why: "the real client's consent state needs its settings file removed as root; the fake stands in for it in SIGN-01 to SIGN-11" },
  { id: "SIGN-21", p: 1, bar: "Logged out (`nordvpn logout`), consent given, Kill Switch off: open the panel, press `Enter` on `Log in to NordVPN`, log in on Nord's page, press Continue and allow the browser to open NordVPN",
    expected: "The panel closes and the default browser shows Nord's login page; no terminal opens for the press. After Continue, a small terminal runs `nordvpn click` and says Welcome; note whether it closes by itself. Opened again, the panel is the normal one within 3 s of the Welcome",
    why: "the real browser, the desktop portal's nordvpn:// handler and a real Nord Account" },
  { id: "SIGN-22", p: 2, bar: "Logged out, consent given: `nordvpn set killswitch on`, open the panel, press `Enter` on `Turn off Kill Switch`, then on the card, and log in in the browser",
    expected: "With Kill Switch on, the line `Kill Switch is blocking the login...` and its button show, the card and `Get an access token` are dimmed and a click on them does nothing. `Turn off Kill Switch` runs `nordvpn set killswitch off`, the line `Kill Switch is off, and stays off after you log in` and `Turn on Kill Switch` show, and the card logs in through the browser. After the login, `nordvpn settings` says `Kill Switch: disabled`",
    why: "the real firewall of Kill Switch and the real client's login call to Nord; the fake has neither" },
  { id: "SIGN-32", p: 2, bar: "Logged out, consent given. First a made-up token: `dir=$(mktemp -d); od -An -vtx1 -N32 /dev/urandom | tr -d ' \\n' >$dir/secret; wl-copy <$dir/secret`, and start `tests/integration/watch-secret.sh $dir`. Open the panel and press `Ctrl+V` at once, then `Enter`. Then `touch $dir/stop`. Then a real one, which goes into no file: make an access token on Nord Account (`Get an access token`), copy it, and press `Ctrl+V` and `Enter` in the panel",
    expected: "The field takes `Ctrl+V` with no click and shows dots only; the line under it says `Logging in…`. NordVPN refuses the made-up token, and the file `found` in the folder is empty: delete the folder. The real one brings the normal panel. Take it out of the clipboard history, and revoke it in Nord Account at the end, after SIGN-33 when that runs too",
    why: "the real layer shell's keyboard and clipboard, and a real Nord Account token" },
  { id: "SIGN-33", p: 3, bar: "Logged out with Kill Switch on (`nordvpn set killswitch on`): paste a valid access token, the real one of SIGN-32, and press `Enter`",
    expected: "The token logs in with Kill Switch on, and Kill Switch stays on (NordVPN's source lets the daemon's own calls to Nord through Kill Switch). If it fails instead, note the panel's error. At the end revoke the token in Nord Account",
    why: "the real firewall and Nord's token check; seen live once, see docs/nordvpn-cli.md" }
]

// The texts of `keys` fit one line in the buttons that show them.
function buttonsFit(t, keys) {
  var bad = []
  keys.forEach(function(key) {
    var text = t.panel.strings.t(key)
    var button = t.button(text)
    var label = button && C.textItem(t, text, button)
    if (!label) { bad.push(key + ": no button"); return }
    var width = Math.max(label.implicitWidth, label.contentWidth)
    if (label.truncated || label.lineCount !== 1 || width > label.width + 0.01 || !C.inside(button))
      bad.push(key + " " + JSON.stringify(text) + " (" + label.lineCount + " lines, " + width + " of " + label.width + " px)")
  })
  return bad
}

// Every language: the consent step's and the login's buttons keep one line.
function languageCases(language) {
  return [{ id: "SIGN-13-" + language, language: language, state: "consent",
    title: "The consent step's link and buttons fit one line",
    run: function(t) {
      t.check(consentShown(t), "no consent step")
      t.eq(buttonsFit(t, ["consent.deny", "consent.allow"]), [], "text that does not fit")
      t.check(policy(t) && policy(t).lineCount === 1 && C.inside(policy(t)), "the link does not fit")
    }
  }, { id: "SIGN-23-" + language, language: language, state: "signed-out", vars: ["KILLSWITCH=enabled"],
    title: "The login's buttons fit one line, Log in beside the paste field and Turn on Kill Switch too",
    run: function(t) {
      t.check(signinShown(t), "no login card")
      // Text in the field shows its Log in button.
      paste(t, TOKEN)
      t.eq(buttonsFit(t, ["signin.killSwitchOff", "signin.submit", "signin.tokens"]), [], "text that does not fit")
      var f = field(t)
      t.check(f.width >= f.implicitHeight * 3, "the paste field is squeezed: " + f.width + " px")
      t.click(t.button(t.panel.strings.t("signin.killSwitchOff")))
      t.check(t.until(function() { return t.shows(t.panel.strings.t("signin.killSwitchStaysOff")) }, 3000), "Kill Switch not turned off")
      // The button is laid out for its new text a moment later.
      t.until(function() { return buttonsFit(t, ["signin.killSwitchOn"]).length === 0 }, 1000)
      t.eq(buttonsFit(t, ["signin.killSwitchOn"]), [], "text that does not fit")
    }
  }]
}
