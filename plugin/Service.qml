import QtQuick
import Quickshell
import Quickshell.Io
import Quickshell.Networking
import qs.Commons
import "logic/Catalog.js" as Catalog
import "logic/Cli.js" as Cli
import "logic/Release.js" as Release

// Everything the panel knows about NordVPN, read from the nordvpn CLI, plus
// the server catalog from Nord's public API. Every command runs as an argv
// list, never through a shell with interpolated values.
Item {
  id: root

  property var settings: ({})
  // The panel is open: poll every second, so uptime and transfer move.
  property bool panelOpen: false

  property bool installed: true
  // Why `nordvpn status` fails: "daemon", "access" or "" (Cli.statusProblem).
  property string problem: ""
  property var status: Cli.parseStatus("")
  property var vpnSettings: Cli.parseSettings("")
  // true, false, or null while unknown (daemon down, no network).
  property var loggedIn: null
  // In memory only: never saved.
  property string email: ""
  property string subscription: ""
  property var groups: []
  property var catalog: []
  property bool catalogFromApi: false
  property bool catalogLoading: false

  // The action running right now ("connect", "disconnect", "pause", "set", "logout"),
  // and for a connect, the key of its target.
  property string action: ""
  property string pendingKey: ""
  // The way in of the panel's own connect (Catalog.wayInTarget): the key it
  // was made to, kept while the server stays the one it landed on, and
  // through a pause; a connect from a terminal to another server, or a
  // disconnect, ends it.
  property string wayInKey: ""
  property string wayInServer: ""
  property string _landingKey: ""
  // The status while last connected: the place a pause left, for the map and Resume.
  property var lastConnected: null
  // The first line of the last failed action; the panel's head shows it.
  property string lastError: ""
  // The last sign-out left the access token valid: the sign-in says so
  // until the panel closes or a sign-in starts.
  property bool tokenNote: false

  readonly property string connectionState: status.state
  readonly property bool connected: connectionState === "connected"
  readonly property bool paused: connectionState === "paused"
  readonly property bool connecting: connectionState === "connecting" || action === "connect"
  readonly property bool busy: actionProcess.running || disconnectProcess.running
  // Kill Switch with no tunnel up: the machine is offline on purpose.
  readonly property bool blocked: vpnSettings.killSwitch && !connected && !connecting

  readonly property string catalogUrl: "https://api.nordvpn.com/v1/servers/countries"
  readonly property string cacheDir: (Quickshell.env("XDG_CACHE_HOME") || (Quickshell.env("HOME") + "/.cache")) + "/imurashka.nordvpn"
  readonly property string cachePath: cacheDir + "/countries.json"
  property double catalogFetchedAt: 0

  // Nord's privacy policy, linked from the consent step.
  readonly property string privacyUrl: "https://my.nordaccount.com/legal/privacy-policy/"
  // Where Nord Account makes access tokens, linked from the sign-in.
  readonly property string tokensUrl: "https://my.nordaccount.com/dashboard/nordvpn/access-tokens"
  // Nord Account's plans, linked from the plan row in Settings.
  readonly property string plansUrl: "https://my.nordaccount.com/plans/"

  // The plugin's own updates: the latest GitHub release against manifest.json.
  readonly property string supportUrl: "https://buymeacoffee.com/imurashka"
  readonly property string releasesUrl: "https://api.github.com/repos/imurashka/omarchy-nordvpn/releases/latest"
  readonly property string pluginVersion: {
    try { return JSON.parse(manifestFile.text).version || "" } catch (e) { return "" }
  }
  property var latestRelease: null
  readonly property string updateVersion: latestRelease && Release.isNewer(latestRelease.version, pluginVersion) ? latestRelease.version : ""
  readonly property string updateUrl: updateVersion !== "" ? latestRelease.url : ""
  // A newer release was found; the panel tells the desktop once per version (notifyUpdate).
  signal updateFound(string version)
  onUpdateVersionChanged: if (updateVersion !== "") updateFound(updateVersion)

  property string _statusOut: ""
  property string _settingsOut: ""
  property string _accountOut: ""
  property string _groupsOut: ""
  property string _countriesOut: ""
  property string _actionOut: ""
  property string _actionErr: ""
  property string _disconnectOut: ""
  property string _disconnectErr: ""

  function refresh() {
    // Not installed: look again, so the panel comes up once setup installs it.
    if (!installed) whichProcess.running = true
    else if (!statusProcess.running) statusProcess.running = true
  }

  // What the panel needs when it opens: settings, groups, login state, and
  // the catalog when it is a day old.
  function refreshDetails() {
    refresh()
    if (!settingsProcess.running) settingsProcess.running = true
    if (!groupsProcess.running) groupsProcess.running = true
    if (!accountProcess.running) accountProcess.running = true
    if (Date.now() - catalogFetchedAt > 24 * 3600 * 1000) fetchCatalog()
  }

  function fetchCatalog() {
    if (catalogProcess.running) return
    catalogLoading = true
    catalogFetchedAt = Date.now()
    catalogProcess.running = true
  }

  function applyCatalogText(text) {
    var parsed = Catalog.parseCatalog(text)
    if (parsed.length > 0) {
      catalog = parsed
      catalogFromApi = true
    }
  }

  property var _actionArgs: []

  function run(kind, args) {
    if (!args || actionProcess.running) return false
    action = kind
    _actionArgs = args
    lastError = ""
    _actionOut = ""
    _actionErr = ""
    actionProcess.command = ["nordvpn"].concat(args)
    actionProcess.running = true
    actionWatchdog.restart()
    return true
  }

  function connectTo(target) {
    if (!target) return
    // A connect already running is replaced: it is cancelled, and the new
    // one starts once the cancelled one exits.
    if (cancel()) {
      _queued = target
      _disconnectAfter = false
      return
    }
    pendingKey = Catalog.targetKey(target)
    run("connect", Catalog.connectArgs(target))
  }

  property var _queued: null
  property bool _canceled: false
  property bool _disconnectAfter: false

  // Stops a connect the panel started. `nordvpn disconnect` cannot: in 6.1.1
  // it waits for the connect to finish, then drops the tunnel. The CLI
  // cancels on SIGINT ("Connection to ... canceled.", exit 0). False when no
  // connect of the panel's runs (one from a terminal cannot be cancelled).
  function cancel() {
    if (!actionProcess.running || action !== "connect") return false
    _canceled = true
    actionProcess.signal(2)
    return true
  }

  function disconnect() {
    // A connect of the panel's is cancelled first, then the tunnel it may
    // have switched away from is dropped.
    if (cancel()) {
      _queued = null
      _disconnectAfter = true
      return
    }
    if (disconnectProcess.running) return
    lastError = ""
    _disconnectOut = ""
    _disconnectErr = ""
    disconnectProcess.running = true
  }

  function pause(duration) {
    run("pause", Cli.pauseArgs(duration))
  }

  function setOption(name, enabled) {
    return run("set", Cli.optionArgs(name, enabled))
  }

  // Signed out, Kill Switch blocks the browser. The sign-in turns it off
  // only until the sign-in: it comes back on once the account reads signed
  // in, with the panel open or not. Nord's own app leaves it off.
  // shortcut: kept in memory, so a shell restart before the sign-in leaves
  // Kill Switch off; keep it in the widget's settings if users hit that.
  property bool killSwitchBack: false
  function killSwitchOffForSignIn() {
    if (setOption("killswitch", false)) killSwitchBack = true
  }
  onLoggedInChanged: {
    if (loggedIn !== true || !killSwitchBack) return
    killSwitchBack = false
    setOption("killswitch", true)
  }

  function setAutoConnect(enabled, target) {
    run("set", enabled ? ["set", "autoconnect", "on"].concat(Catalog.autoConnectArgs(target)) : ["set", "autoconnect", "off"])
  }

  function setProtocol(value) {
    run("set", Cli.protocolArgs(value))
  }

  // Every setting back to NordVPN's own; the client drops the VPN. Kill
  // Switch, the sign-in and the analytics consent stay (docs/nordvpn-cli.md).
  function restoreDefaults() {
    run("set", ["set", "defaults"])
  }

  // Sign in in the browser: `nordvpn login` prints a page and exits; the
  // page opens, browserOpened() tells the panel to make room for it, and
  // loginWatch sees the sign-in NordVPN's nordvpn:// handler finishes.
  // Never while the consent is not given (or not known yet): every `login`
  // asks it first.
  function signInBrowser() {
    _startSignin(["login"])
  }

  // A pasted access token, checked before anything runs
  // (Cli.signinArgs). It reaches the client only as an argument: without a
  // terminal the client takes no token on stdin (docs/nordvpn-cli.md). It is
  // kept nowhere else, and never shown or logged.
  function signInWith(text) {
    var r = Cli.signinArgs(text)
    if (r.error) lastError = r.error
    else _startSignin(r.args)
  }

  function _startSignin(args) {
    if (signinProcess.running || vpnSettings.consent === "undefined") return
    // The consent is not known until `settings` answers: ask it again, and
    // say so, rather than drop the press (or a pasted secret) silently.
    if (!vpnSettings.known) {
      lastError = "signin.timeout"
      if (!settingsProcess.running) settingsProcess.running = true
      return
    }
    lastError = ""
    tokenNote = false
    _signinOut = ""
    _signinLines = 0
    _consentAsked = false
    _signinTimedOut = false
    signinProcess.command = ["nordvpn"].concat(args)
    signinProcess.running = true
    signinWatchdog.restart()
  }

  signal browserOpened()

  function _signinLine(line) {
    _signinLines += 1
    _signinOut += line + "\n"
    // The consent question was asked after all (it changed behind the
    // panel's back): stop at its first line, never answer it. And a client
    // that words it otherwise must not fill the shell's memory.
    if (Cli.isConsentLine(line)) _consentAsked = true
    if ((_consentAsked || _signinLines > 100) && signinProcess.running) signinProcess.running = false
  }

  function finishSignin(exitCode, secret) {
    signinWatchdog.stop()
    var r = _signinTimedOut ? { error: "signin.timeout" } : Cli.signinResult(exitCode, _signinOut, _consentAsked, secret)
    _signinOut = ""
    if (r.consent) settingsProcess.running = true
    else if (r.signedIn) {
      readAccount()
      settingsProcess.running = true
    } else if (r.url) {
      openPage(r.url)
      browserOpened()
      loginWatch.ticks = 0
      loginWatch.restart()
    } else {
      lastError = r.error
      // A sign-in stopped or refused may still have reached the daemon.
      readAccount()
    }
  }

  // `nordvpn account` again. A read already running may have started
  // before the change it must see (a sign-out ends in 0.3 s, a signed-in
  // read takes 1.4 s): one more read follows it.
  property bool _accountAgain: false
  function readAccount() {
    if (accountProcess.running) _accountAgain = true
    else accountProcess.running = true
  }

  // Sign out in the background: no question, no terminal; the client drops
  // the VPN (docs/nordvpn-cli.md). finishAction reads the account again.
  function logout() {
    run("logout", ["logout"])
  }

  // Omarchy's own installer, in a terminal where the user types their
  // password: it installs nordvpn-bin, starts nordvpnd and adds the user to
  // the `nordvpn` group, each step a no-op when already done. The status poll
  // sees the result.
  function setup() {
    Quickshell.execDetached(["omarchy-launch-floating-terminal-with-presentation", "omarchy-install-service-nordvpn"])
  }

  // The daemon answers again: what was read while it was down is stale.
  onProblemChanged: {
    if (problem !== "") return
    if (!settingsProcess.running) settingsProcess.running = true
    readAccount()
    if (!groupsProcess.running) groupsProcess.running = true
  }

  function finishAction(exitCode) {
    var kind = action
    var canceled = kind === "connect" && _canceled
    _canceled = false
    var result = Cli.actionResult(_actionArgs, exitCode, _actionOut, _actionErr)
    action = ""
    actionWatchdog.stop()
    // A cancelled connect is no error and no place to remember.
    lastError = canceled ? "" : result.error
    if (kind === "connect" && (canceled || result.error !== "")) pendingKey = ""
    if (kind === "connect" && !canceled) {
      if (exitCode === 0) _landingKey = pendingKey
      connectedTarget(pendingKey, exitCode === 0)
    }
    if (result.rereadSettings) settingsProcess.running = true
    if (result.rereadGroups) groupsProcess.running = true
    if (result.rereadAccount) readAccount()
    // A sign-out that ends after the panel closed: its note would show days later.
    if (kind === "logout") tokenNote = panelOpen && result.tokenStillValid
    refresh()
    if (_disconnectAfter) {
      _disconnectAfter = false
      disconnect()
    }
    if (_queued) {
      var next = _queued
      _queued = null
      connectTo(next)
    }
  }

  signal connectedTarget(string key, bool ok)

  // After each status: the way in lands, holds or ends (see wayInKey).
  function followWayIn() {
    var s = status
    if (s.state === "connected") {
      if (_landingKey !== "") {
        wayInKey = _landingKey
        wayInServer = s.server
        _landingKey = ""
      } else if (wayInKey !== "" && s.server !== wayInServer) {
        wayInKey = ""
        wayInServer = ""
      }
      lastConnected = s
    } else if (s.state === "disconnected") {
      wayInKey = ""
      wayInServer = ""
      _landingKey = ""
      lastConnected = null
    }
  }

  Component.onCompleted: {
    // The cached catalog shows at once; a fresh one replaces it when it lands.
    applyCatalogText(cacheFile.text)
    whichProcess.running = true
  }

  // The system time zone, so the map can put home on it.
  property string zonePath: ""
  Process {
    id: zoneProcess
    running: true
    command: ["readlink", "/etc/localtime"]
    stdout: StdioCollector { onStreamFinished: root.zonePath = String(text || "").trim().slice(0, 200) }
  }

  // What each key types on every configured keyboard layout (layout_keys.py),
  // for a search typed on the wrong one. Read the first time a search finds
  // nothing, kept while the panel is open, and read again after it closes,
  // so a layout added meanwhile counts. One layout reads as [].
  property var layoutKeys: null
  property string _layoutOut: ""

  function readLayouts() {
    if (layoutKeys === null && !layoutProcess.running) layoutProcess.running = true
  }

  Process {
    id: layoutProcess
    command: ["python3", String(Qt.resolvedUrl("logic/layout_keys.py")).replace(/^file:\/\//, "")]
    stdout: StdioCollector { onStreamFinished: root._layoutOut = text }
    onExited: function(exitCode) {
      var rows = []
      if (exitCode === 0) try { rows = JSON.parse(root._layoutOut) } catch (e) { rows = [] }
      root.layoutKeys = rows instanceof Array ? rows : []
    }
  }

  // The load of the server in use, from Nord's public API: only while the
  // panel is open, when it opens, when the server changes and every minute.
  property int serverLoad: -1
  // How often the load is read again; a case shortens it.
  property int loadIntervalMs: 60000
  property string _loadName: ""
  property string _loadOut: ""
  readonly property string loadName: connected && Catalog.validServerName(status.server) ? status.server : ""
  onLoadNameChanged: {
    serverLoad = -1
    if (panelOpen) fetchLoad()
  }
  onPanelOpenChanged: {
    if (panelOpen) fetchLoad()
    else if (!layoutProcess.running) layoutKeys = null
  }

  function fetchLoad() {
    if (loadName === "" || loadProcess.running) return
    _loadName = loadName
    _loadOut = ""
    // -g: the brackets in filters[servers.name] are literal, not a curl glob.
    loadProcess.command = ["curl", "-sfg", "--proto", "=https", "--max-time", "10", "--max-filesize", "500000",
      "https://api.nordvpn.com/v1/servers?filters[servers.name]=" + encodeURIComponent(loadName) + "&limit=1"]
    loadProcess.running = true
  }

  Process {
    id: loadProcess
    stdout: StdioCollector { onStreamFinished: root._loadOut = text }
    onExited: function(exitCode) {
      if (exitCode === 0 && root._loadName === root.loadName) root.serverLoad = Catalog.parseServerLoad(root._loadOut, root._loadName)
    }
  }

  Timer {
    interval: root.loadIntervalMs
    repeat: true
    running: root.panelOpen && root.loadName !== ""
    onTriggered: root.fetchLoad()
  }

  Process {
    id: whichProcess
    command: ["sh", "-c", "command -v nordvpn >/dev/null"]
    onExited: function(exitCode) {
      root.installed = exitCode === 0
      if (!root.installed) return
      root.refresh()
      accountProcess.running = true
      settingsProcess.running = true
      if (root.catalog.length === 0) countriesProcess.running = true
    }
  }

  WatchedFile {
    id: manifestFile
    path: decodeURIComponent(Qt.resolvedUrl("../manifest.json").toString().replace(/^file:\/\//, ""))
  }

  // Asks GitHub every six hours, as Omarchy's own update icon does, and when
  // the network comes back. HTTPS only, 10 seconds, 200 KB at most.
  Timer {
    interval: 21600000
    running: true
    repeat: true
    triggeredOnStart: true
    onTriggered: root.checkRelease()
  }
  readonly property bool online: Networking.connectivity === NetworkConnectivity.Full
  onOnlineChanged: if (online) root.checkRelease()

  Process {
    id: releaseProcess
    property string out: ""
    command: ["curl", "-sfL", "--proto", "=https", "--max-time", "10", "--max-filesize", "200000",
      "-H", "Accept: application/vnd.github+json", root.releasesUrl]
    stdout: StdioCollector { onStreamFinished: releaseProcess.out = text }
    onExited: function(exitCode) {
      // A failed check keeps what the last good one found.
      if (exitCode === 0) {
        var release = Release.parseLatest(releaseProcess.out)
        if (release) root.latestRelease = release
      }
    }
  }

  // Sends Omarchy's notification for a new version once: the version told is
  // kept in the cache, so a restart or the next check does not repeat it.
  function notifyUpdate(version, title, body, action) {
    Quickshell.execDetached(["sh", "-c",
      "[ \"$(cat \"$2\" 2>/dev/null)\" = \"$3\" ] && exit 0; mkdir -p \"$1\" && printf %s \"$3\" >\"$2\" && " +
      "exec omarchy-notification-send --app-name NordVPN \"$4\" \"$5\" --action \"$6\" omarchy-launch-floating-terminal-with-presentation omarchy-plugin-update imurashka.nordvpn",
      "sh", root.cacheDir, root.cacheDir + "/notified-version", version, title, body, action])
  }

  function checkRelease() { if (!releaseProcess.running) releaseProcess.running = true }

  // A web page in the default browser.
  function openPage(url) { if (url !== "") Quickshell.execDetached(["xdg-open", url]) }

  // `omarchy plugin update` in a terminal: it shows the changes, asks, and
  // reloads the plugin.
  function update() {
    Quickshell.execDetached(["omarchy-launch-floating-terminal-with-presentation", "omarchy-plugin-update", "imurashka.nordvpn"])
  }

  WatchedFile {
    id: cacheFile
    path: root.cachePath
    onTextChanged: root.applyCatalogText(text)
  }

  Timer {
    id: statusTimer
    interval: Cli.pollInterval(root.panelOpen, root.connecting || root.busy, root.settings ? root.settings.refreshIntervalSec : undefined)
    repeat: true
    running: true
    onTriggered: root.refresh()
  }

  // A connect can hang on a network that is coming and going; give up on it
  // so the panel takes clicks again. A case shortens the time.
  property int actionTimeoutMs: 90000
  Timer {
    id: actionWatchdog
    interval: root.actionTimeoutMs
    onTriggered: if (actionProcess.running) actionProcess.running = false
  }

  Timer {
    id: pollWatchdog
    interval: 10000
    running: statusProcess.running || settingsProcess.running || accountProcess.running || groupsProcess.running
    onTriggered: {
      statusProcess.running = false
      settingsProcess.running = false
      accountProcess.running = false
      groupsProcess.running = false
    }
  }

  // After the sign-in page opens, check the account every 3 s for 10
  // minutes: time for a password and MFA.
  // While signed out the answer takes about 0.02 s.
  readonly property bool waitingForBrowser: loginWatch.running
  Timer {
    id: loginWatch
    property int ticks: 0
    property int limit: 200
    interval: 3000
    repeat: true
    onTriggered: {
      ticks += 1
      if (!accountProcess.running) accountProcess.running = true
      if (ticks >= limit) stop()
    }
  }

  // `nordvpn login` and `login --token`, run in the background. stdin stays
  // open and is never written: a consent question then waits instead of
  // repeating itself millions of times a second, as it does at EOF
  // (checked live, docs/nordvpn-cli.md). Not part of `busy`.
  property string _signinOut: ""
  property int _signinLines: 0
  property bool _consentAsked: false
  property bool _signinTimedOut: false
  readonly property bool signingIn: signinProcess.running
  Process {
    id: signinProcess
    stdinEnabled: true
    stdout: SplitParser { onRead: function(line) { root._signinLine(line) } }
    stderr: SplitParser { onRead: function(line) { root._signinLine(line) } }
    onExited: function(exitCode) {
      // The pasted token, the 4th word of `nordvpn login --token <it>`.
      var secret = command.length > 3 ? String(command[3]) : ""
      command = []
      root.finishSignin(exitCode, secret)
    }
  }

  // The slowest real sign-in takes 3.5 s.
  Timer {
    id: signinWatchdog
    interval: 30000
    onTriggered: {
      if (!signinProcess.running) return
      root._signinTimedOut = true
      signinProcess.running = false
    }
  }

  Process {
    id: statusProcess
    command: ["nordvpn", "status"]
    stdout: StdioCollector { onStreamFinished: root._statusOut += text }
    stderr: StdioCollector { onStreamFinished: root._statusOut += "\n" + text }
    onExited: function(exitCode) {
      root.problem = exitCode !== 0 ? Cli.statusProblem(root._statusOut) : ""
      var parsed = Cli.parseStatus(root._statusOut)
      if (parsed.known) root.status = parsed
      else if (exitCode !== 0) root.status = Cli.parseStatus("")
      if (root.pendingKey !== "" && !root.connecting && root.action === "") root.pendingKey = ""
      root.followWayIn()
    }
    onRunningChanged: if (running) root._statusOut = ""
  }

  Process {
    id: settingsProcess
    command: ["nordvpn", "settings"]
    stdout: StdioCollector { onStreamFinished: root._settingsOut = text }
    onExited: function(exitCode) {
      var parsed = Cli.parseSettings(root._settingsOut)
      if (parsed.known) root.vpnSettings = parsed
    }
    onRunningChanged: if (running) root._settingsOut = ""
  }

  Process {
    id: accountProcess
    command: ["nordvpn", "account"]
    stdout: StdioCollector { onStreamFinished: root._accountOut = text }
    stderr: StdioCollector { onStreamFinished: if (text !== "") root._accountOut += "\n" + text }
    onExited: function(exitCode) {
      var parsed = Cli.parseAccount(root._accountOut, exitCode)
      root.loggedIn = parsed.loggedIn
      root.email = parsed.email
      root.subscription = parsed.subscription
      // Only a sign-in ends the wait: a daemon that blips answers null, then
      // "not logged in", while the browser is still out.
      if (parsed.loggedIn === true && loginWatch.running) {
        loginWatch.stop()
        settingsProcess.running = true
      }
      if (root._accountAgain) {
        root._accountAgain = false
        accountProcess.running = true
      }
    }
    onRunningChanged: if (running) root._accountOut = ""
  }

  Process {
    id: groupsProcess
    command: ["nordvpn", "groups"]
    stdout: StdioCollector { onStreamFinished: root._groupsOut = text }
    onExited: function(exitCode) {
      if (exitCode === 0) root.groups = Cli.parseList(root._groupsOut)
    }
    onRunningChanged: if (running) root._groupsOut = ""
  }

  // Names only, for when the API catalog has never loaded.
  Process {
    id: countriesProcess
    command: ["nordvpn", "countries"]
    stdout: StdioCollector { onStreamFinished: root._countriesOut = text }
    onExited: function(exitCode) {
      if (exitCode === 0 && !root.catalogFromApi) root.catalog = Catalog.catalogFromNames(Cli.parseList(root._countriesOut))
    }
  }

  // Downloads the catalog into the cache, unless the cache is under a day old
  // (its mtime, so a shell restart does not download it again); the
  // WatchedFile above picks it up. HTTPS only, 20 seconds, 2 MB at most,
  // replaced in one rename.
  Process {
    id: catalogProcess
    command: ["sh", "-c", "mkdir -p \"$1\" && { [ -n \"$(find \"$2\" -mmin -1440 2>/dev/null)\" ] || { curl -sfL --proto =https --max-time 20 --max-filesize 2000000 -o \"$2.part\" \"$3\" && mv \"$2.part\" \"$2\"; }; }", "sh", root.cacheDir, root.cachePath, root.catalogUrl]
    onExited: function(exitCode) {
      root.catalogLoading = false
      if (exitCode === 0) cacheFile.reread()
      else if (root.catalog.length === 0) countriesProcess.running = true
    }
  }

  Process {
    id: actionProcess
    stdout: StdioCollector { onStreamFinished: root._actionOut = text }
    stderr: StdioCollector { onStreamFinished: root._actionErr = text }
    onExited: function(exitCode) { root.finishAction(exitCode) }
  }

  Process {
    id: disconnectProcess
    command: ["nordvpn", "disconnect"]
    stdout: StdioCollector { onStreamFinished: root._disconnectOut = text }
    stderr: StdioCollector { onStreamFinished: root._disconnectErr = text }
    onExited: function(exitCode) {
      if (exitCode !== 0) root.lastError = Cli.firstLine(root._disconnectErr) || Cli.firstLine(root._disconnectOut)
      root.refresh()
    }
  }
}
