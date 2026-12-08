.pragma library
.import "common.js" as C

// Signed out: NordVPN's analytics consent step and the sign-in. The fake's
// state `consent` is signed out with the consent not given (a fresh install,
// or signed out by a NordVPN update).

var POLICY_URL = "https://my.nordaccount.com/legal/privacy-policy/"

// The consent step is on show, with its buttons (in the language of the case).
function consentShown(t) {
  return t.until(function() { return t.panel.asksConsent && t.button(t.panel.strings.t("consent.allow")) !== null && t.button(t.panel.strings.t("consent.deny")) !== null }, 3000)
}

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

// The sign-in screen is on show, with the browser card (in the language of the case).
function signinShown(t) {
  return t.until(function() { return t.panel.screen === "signin" && t.card(t.panel.strings.t("signin.title")) !== null }, 3000)
}

function signinError(t) { return t.find(function(i) { return i.objectName === "signinError" && i.visible }) }

// The browser's Continue link of the last `login` or `register`, taken by the client.
function continueInBrowser(t) {
  var link = t.fake("browser-continue").trim()
  t.fake("login --callback " + JSON.stringify(link))
  return link
}

var cases = [
  { id: "SIGN-01", state: "consent", title: "Consent not given: the step stands in for the sign-in card, cursor on Don't allow, keyboard on the panel", run: function(t) {
    t.check(consentShown(t), "no consent step: " + JSON.stringify(t.texts().slice(0, 8)))
    t.check(t.shows("Allow NordVPN to collect app performance data?") && t.shows("Essential data") && t.shows("App performance data")
      && t.shows("You can change it later in Settings."), "texts: " + JSON.stringify(t.texts()))
    t.check(t.button("Privacy Policy") !== null, "no Privacy Policy link")
    t.check(!t.card("Sign in to NordVPN"), "the sign-in card shows too")
    t.check(!t.panel.searchField.visible && !t.shows("Favorites"), "search or tabs show")
    t.check(cursorOn(t, 0), "cursor not on Don't allow: " + t.panel.area + " " + t.panel.consentIndex)
    t.check(t.panel.keyCatcher.activeFocus, "the keyboard is not on the panel")
    t.eq(t.vpn.loggedIn, false, "signed in")
  } },
  { id: "SIGN-02", state: "signed-out", title: "No consent step when the consent is given, signed in, or the account is not known yet", run: function(t) {
    var bad = []
    t.wait(300)
    if (t.panel.asksConsent || !t.card("Sign in to NordVPN")) bad.push("signed-out")
    t.start("off")
    if (t.panel.asksConsent || t.button("Allow")) bad.push("off")
    t.start("consent")
    consentShown(t)
    // The account not known yet (no answer, the daemon busy): the full panel, as before the first answer.
    t.vpn.loggedIn = null
    t.wait(100)
    if (t.panel.asksConsent || !t.panel.ready || t.button("Don't allow")) bad.push("loggedIn null")
    t.eq(bad, [], "states with a consent step")
  } },
  { id: "SIGN-03", state: "consent", title: "The consent step is as tall as the normal panel, the buttons at its bottom", run: function(t) {
    consentShown(t)
    t.wait(200)
    var consent = panelHeight(t)
    var view = t.find(function(i) { return String(i).indexOf("ConsentView") === 0 && i.visible })
    var deny = t.button("Don't allow")
    t.check(view && deny && Math.abs(view.height - (deny.mapToItem(view, 0, 0).y + deny.height) - t.panel.metrics.group) < 1, "the buttons are not at the bottom")
    t.start("off")
    t.wait(200)
    t.eq(Math.round(consent), Math.round(panelHeight(t)), "consent panel height against off")
  } },
  { id: "SIGN-04", state: "consent", title: "Don't allow: set analytics off, then the sign-in card with the cursor and the keyboard on it", run: function(t) {
    consentShown(t)
    t.clearCalls()
    t.click(t.button("Don't allow"))
    t.check(C.called(t, "nordvpn set analytics off"), "calls " + t.calls())
    t.check(t.until(function() { return !t.panel.asksConsent && t.card("Sign in to NordVPN") !== null }, 3000), "no sign-in card: " + JSON.stringify(t.texts().slice(0, 8)))
    t.eq(t.vpn.vpnSettings.consent, "disabled", "consent")
    t.check(t.until(function() { return t.panel.hot("signin") && t.panel.keyCatcher.activeFocus }, 1000), "cursor or keyboard not on the sign-in card")
    // The keyboard follows: Enter presses the sign-in card at once.
    t.clearCalls()
    t.key(Qt.Key_Return)
    t.check(C.called(t, "nordvpn login"), "Enter did not sign in: " + t.calls())
  } },
  { id: "SIGN-05", state: "consent", title: "Allow: set analytics on, then the sign-in card", run: function(t) {
    consentShown(t)
    t.clearCalls()
    t.click(t.button("Allow"))
    t.check(C.called(t, "nordvpn set analytics on"), "calls " + t.calls())
    t.check(t.until(function() { return t.card("Sign in to NordVPN") !== null }, 3000), "no sign-in card")
    t.eq(t.vpn.vpnSettings.consent, "enabled", "consent")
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
  { id: "SIGN-08", state: "consent", title: "Arrows and hjkl: between the buttons, up to the Privacy Policy and back; Enter acts on the cursor", run: function(t) {
    consentShown(t)
    var steps = []
    function step(key, text) { if (text) t.type(text); else t.key(key); steps.push(t.panel.consentIndex) }
    step(Qt.Key_Right); step(Qt.Key_Right); step(Qt.Key_Left)
    step(0, "l"); step(0, "h")
    step(Qt.Key_Up); step(Qt.Key_Left); step(Qt.Key_Down)
    step(0, "k"); step(0, "j"); step(0, "l")
    t.eq(steps, [1, 1, 0, 1, 0, -1, -1, 0, -1, 0, 1], "cursor after each key")
    t.clearCalls()
    t.key(Qt.Key_Return)
    t.check(C.called(t, "nordvpn set analytics on"), "Enter on Allow: " + t.calls())
    t.check(t.until(function() { return t.card("Sign in to NordVPN") !== null }, 3000), "no sign-in card")
  } },
  { id: "SIGN-09", state: "consent", title: "Privacy Policy: a click and Enter on it open Nord's page; no answer is given", run: function(t) {
    consentShown(t)
    t.clearCalls()
    t.click(t.button("Privacy Policy"))
    t.check(C.called(t, "open " + POLICY_URL), "click: " + t.calls())
    t.clearCalls()
    t.key(Qt.Key_Up)
    t.check(cursorOn(t, -1), "cursor not on the link")
    t.key(Qt.Key_Return)
    t.check(C.called(t, "open " + POLICY_URL), "Enter: " + t.calls())
    t.eq(sets(t), [], "sets")
    t.check(t.panel.asksConsent, "the step went")
  } },
  { id: "SIGN-10", state: "consent", vars: ["SET_FAIL=Setting analytics failed. Please try again."], title: "A failed answer: the client's words in the step, urgent; the step stays", run: function(t) {
    consentShown(t)
    t.click(t.button("Allow"))
    t.check(t.until(function() { return t.vpn.lastError !== "" }, 3000), "no error")
    var line = t.find(function(i) { return i.objectName === "consentError" && i.visible })
    t.check(line && line.text === "Setting analytics failed. Please try again." && C.sameColor(line.color, t.panel.urgent), "no urgent line in the step")
    t.check(t.panel.asksConsent && t.button("Allow") !== null, "the step went")
  } },
  { id: "SIGN-11", state: "consent", title: "The whole way by keys: Enter refuses, Enter opens the browser, then, reopened, the normal panel with the cursor on Quick connect and the keyboard in the search", run: function(t) {
    consentShown(t)
    t.key(Qt.Key_Return)
    t.check(t.until(function() { return t.panel.hot("signin") }, 3000), "not on the sign-in card")
    t.clearCalls()
    t.key(Qt.Key_Return)
    t.check(C.called(t, "nordvpn login"), "no login: " + t.calls())
    t.check(t.until(function() { return !t.panel.opened }, 3000), "the panel did not make room for the browser")
    // Opened again while the browser signs in: the screen changes under the open panel.
    t.panel.open()
    t.check(t.until(function() { return t.panel.hot("signin") && t.panel.keyCatcher.activeFocus }, 2000), "reopened, not on the sign-in card")
    continueInBrowser(t)
    t.check(t.until(function() { return t.panel.ready && t.vpn.loggedIn === true }, 3500), "still signed out")
    t.check(t.until(function() { return t.panel.searchField.activeFocus }, 1000), "the keyboard is not in the search field")
    t.check(t.panel.hot("main") && t.panel.mainIndex === 0, "cursor not on the first button: " + t.panel.area + " " + t.panel.mainIndex)
    t.eq(C.mainTexts(t), ["Quick connect"], "buttons")
    t.type("ger")
    t.eq(t.panel.query, "ger", "typed text")
  } },

  { id: "SIGN-14", state: "signed-out", title: "Enter on the browser card: nordvpn login in the background, its page in the browser, the panel closes; no terminal; a second press is a second login", run: function(t) {
    t.check(signinShown(t), "no sign-in card")
    t.check(t.panel.hot("signin") && t.panel.signinIndex === 0, "cursor not on the card: " + t.panel.area + " " + t.panel.signinIndex)
    t.clearCalls()
    t.key(Qt.Key_Return)
    t.check(t.until(function() { return pages(t).length === 1 }, 3000), "no sign-in page opened: " + t.calls())
    t.eq(count(t, "nordvpn login"), 1, "logins")
    t.check(t.until(function() { return !t.panel.opened }, 2000), "the panel stayed open over the browser")
    t.check(t.vpn.waitingForBrowser && !t.vpn.signingIn, "not waiting for the browser")
    // The pulse and the waiting words when it opens again.
    t.panel.open()
    t.check(t.until(function() { return t.shows("Finish in the browser. Press to open the page again") }, 2000), "no waiting words: " + JSON.stringify(t.texts()))
    var first = pages(t)[0]
    t.click(t.card("Sign in to NordVPN"))
    t.check(t.until(function() { return pages(t).length === 2 }, 3000), "the second press opened no page: " + t.calls())
    t.eq(count(t, "nordvpn login"), 2, "logins")
    t.check(pages(t)[1] !== first, "the same attempt again: " + first)
    t.check(t.calls().every(function(c) { return c.indexOf("terminal ") !== 0 }), "a terminal ran: " + t.calls())
    t.eq(t.vpn.lastError, "", "error")
  } },
  { id: "SIGN-15", state: "signed-out", title: "Create an account by keys: nordvpn register, its page, the panel closes; the browser's sign-up link signs in", run: function(t) {
    t.check(signinShown(t), "no sign-in card")
    t.clearCalls()
    t.key(Qt.Key_Down)
    t.check(t.panel.signinItems[t.panel.signinIndex] === "register" && t.button("Create an account").hasCursor, "cursor not on Create an account")
    t.key(Qt.Key_Return)
    t.check(C.called(t, "nordvpn register"), "no register: " + t.calls())
    t.check(t.until(function() { return pages(t).length === 1 && !t.panel.opened }, 3000), "no page, or the panel stayed open: " + t.calls())
    t.eq(count(t, "nordvpn login"), 0, "logins")
    t.panel.open()
    var link = continueInBrowser(t)
    t.check(link.indexOf("action=signup") !== -1, "not a sign-up link: " + link)
    t.check(t.until(function() { return t.panel.ready && t.vpn.loggedIn === true }, 3500), "still signed out")
    t.eq(C.mainTexts(t), ["Quick connect"], "buttons")
  } },
  { id: "SIGN-16", state: "signed-out", title: "Consent undefined behind the panel's back: a press shows the consent step at once, the question is never answered and no login is left running", run: function(t) {
    t.check(signinShown(t), "no sign-in card")
    // The panel still believes the consent was given; the client asks first.
    t.setVar("CONSENT=undefined")
    t.clearCalls()
    t.click(t.card("Sign in to NordVPN"))
    t.check(C.called(t, "nordvpn login"), "no login: " + t.calls())
    t.check(t.until(function() { return t.panel.asksConsent && !t.vpn.signingIn }, 2000), "no consent step, or the login still runs")
    t.eq(t.vpn.lastError, "", "error")
    t.eq(pages(t), [], "pages opened")
    t.check(t.panel.opened, "the panel closed")
    t.eq(t.vpn.vpnSettings.consent, "undefined", "consent")
  } },
  { id: "SIGN-17", state: "signed-out", title: "Signed in elsewhere meanwhile: 'already logged in' counts as signed in, with no error and no page", run: function(t) {
    t.check(signinShown(t), "no sign-in card")
    // The portal's terminal signed the client in while the panel showed the card.
    t.setVar("LOGIN=yes")
    t.clearCalls()
    t.click(t.card("Sign in to NordVPN"))
    t.check(t.until(function() { return t.panel.ready && t.vpn.loggedIn === true }, 3000), "still signed out")
    t.eq(t.vpn.lastError, "", "error")
    t.eq(pages(t), [], "pages opened")
  } },
  { id: "SIGN-18", state: "signed-out", vars: ["LOGIN_FAIL=<b>x</b> <img src=x> &lt;"], title: "A failed login: the client's line as plain text, urgent, in the sign-in block; the panel stays open", run: function(t) {
    t.check(signinShown(t), "no sign-in card")
    t.clearCalls()
    t.click(t.card("Sign in to NordVPN"))
    t.check(t.until(function() { return signinError(t) !== null }, 3000), "no error line")
    var line = signinError(t)
    t.eq(line.text, "<b>x</b> <img src=x> &lt;", "error text")
    t.check(line.textFormat === 0 && C.sameColor(line.color, t.panel.urgent), "not plain (format 0) urgent text")
    t.check(t.panel.opened && t.panel.screen === "signin", "the panel closed or left the sign-in")
    t.eq(pages(t), [], "pages opened")
  } },
  { id: "SIGN-19", state: "signed-out", vars: ["LOGIN_FAIL=You’re offline."], title: "Offline: the panel's own words, not the client's", run: function(t) {
    t.check(signinShown(t), "no sign-in card")
    t.key(Qt.Key_Return)
    t.check(t.until(function() { return signinError(t) !== null }, 3000), "no error line")
    t.eq(signinError(t).text, "No internet connection. Check it and try again", "error text")
  } },
  { id: "SIGN-20", state: "signed-out", vars: ["KILLSWITCH=enabled"], title: "Kill Switch on: a line says the browser has no internet; its button turns Kill Switch off, then the line goes and the cursor is back on the card", run: function(t) {
    t.check(signinShown(t), "no sign-in card")
    t.check(t.shows("Kill Switch is on, so the browser has no internet"), "no Kill Switch line")
    t.eq(t.panel.signinItems, ["login", "killSwitchOff", "register"], "items")
    t.clearCalls()
    t.key(Qt.Key_Down)
    t.check(t.button("Turn off Kill Switch").hasCursor, "Down did not reach the button")
    t.key(Qt.Key_Return)
    t.check(C.called(t, "nordvpn set killswitch off"), "calls " + t.calls())
    t.check(t.until(function() { return !t.shows("Kill Switch is on") && t.button("Turn off Kill Switch") === null }, 3000), "the line stayed")
    t.check(t.panel.hot("signin") && t.panel.signinIndex === 0, "cursor not back on the card")
    t.eq(count(t, "nordvpn login"), 0, "logins")
  } },

  // In the real bar, by hand (`bar`: the steps; tests/README.md)
  { id: "SIGN-12", p: 2, bar: "The maintainer only: on a NordVPN client with the consent undefined (a fresh install, see docs/nordvpn-cli.md), open the panel, press `Enter`",
    expected: "The consent step shows, as tall as the normal panel, with the cursor on `Don't allow`. `Enter` runs `nordvpn set analytics off`; `nordvpn settings` says `User Consent: disabled`; the sign-in card shows and `Enter` on it starts the sign-in",
    why: "the real client's consent state needs its settings file removed as root; the fake stands in for it in SIGN-01 to SIGN-11" },
  { id: "SIGN-21", p: 1, bar: "Signed out (`nordvpn logout`), consent given, Kill Switch off: open the panel, press `Enter` on `Sign in to NordVPN`, sign in on Nord's page, press Continue and allow the browser to open NordVPN. Then sign out the same way and do it again with `Create an account`, up to Nord's sign-up page",
    expected: "The panel closes and the default browser shows Nord's sign-in page; no terminal opens for the press. After Continue, a small terminal runs `nordvpn click` and says Welcome; note whether it closes by itself. Opened again, the panel is the normal one within 3 s of the Welcome. `Create an account` opens Nord's sign-up page the same way",
    why: "the real browser, the desktop portal's nordvpn:// handler and a real Nord Account" },
  { id: "SIGN-22", p: 2, bar: "Signed out, consent given: `nordvpn set killswitch on`, open the panel, press `Enter` on the card, then `Turn off Kill Switch`, then the card again",
    expected: "The line `Kill Switch is on, so the browser has no internet` and its button show. With Kill Switch on, note what the press does (the page fails to load in the browser, or the panel shows the client's error). `Turn off Kill Switch` runs `nordvpn set killswitch off`, the line goes, and the next press signs in through the browser",
    why: "the real firewall of Kill Switch and the real client's sign-in call to Nord; the fake has neither" }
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
    if (label.truncated || label.lineCount !== 1 || width > label.width + 0.01)
      bad.push(key + " " + JSON.stringify(text) + " (" + label.lineCount + " lines, " + width + " of " + label.width + " px)")
  })
  return bad
}

// Every language: the consent step's and the sign-in's buttons keep one line.
function languageCases(language) {
  return [{ id: "SIGN-13-" + language, language: language, state: "consent",
    title: "The consent step's link and buttons fit one line",
    run: function(t) {
      t.check(consentShown(t), "no consent step")
      t.eq(buttonsFit(t, ["consent.deny", "consent.allow", "consent.policy"]), [], "text that does not fit")
    }
  }, { id: "SIGN-23-" + language, language: language, state: "signed-out", vars: ["KILLSWITCH=enabled"],
    title: "The sign-in's buttons fit one line",
    run: function(t) {
      t.check(signinShown(t), "no sign-in card")
      t.eq(buttonsFit(t, ["signin.killSwitchOff", "signin.register"]), [], "text that does not fit")
    }
  }]
}
