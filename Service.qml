import QtQuick
import Quickshell
import Quickshell.Io
import qs.Commons
import "Model.js" as Model

// Everything the panel knows about NordVPN, read from the nordvpn CLI, plus
// the server catalog from Nord's public API. Every command runs as an argv
// list, never through a shell with interpolated values.
Item {
  id: root

  property var settings: ({})
  // The panel is open: poll every second, so uptime and transfer move.
  property bool panelOpen: false

  property bool installed: true
  property var status: Model.parseStatus("")
  property var vpnSettings: Model.parseSettings("")
  // true, false, or null while unknown (daemon down, no network).
  property var loggedIn: null
  property string subscription: ""
  property var groups: []
  property var catalog: []
  property bool catalogFromApi: false
  property bool catalogLoading: false

  // The action running right now ("connect", "disconnect", "pause", "set"),
  // and for a connect, the key of its target.
  property string action: ""
  property string pendingKey: ""
  property string actionStatus: ""
  property string lastError: ""

  readonly property string connectionState: status.state
  readonly property bool connected: connectionState === "connected"
  readonly property bool paused: connectionState === "paused"
  readonly property bool connecting: connectionState === "connecting" || action === "connect"
  readonly property bool busy: actionProcess.running || disconnectProcess.running
  // Kill Switch with no tunnel up: the machine is offline on purpose.
  readonly property bool blocked: vpnSettings.killSwitch && !connected && !connecting

  readonly property int refreshIntervalSec: {
    var n = parseInt(String(settings && settings.refreshIntervalSec !== undefined ? settings.refreshIntervalSec : 10), 10)
    return isFinite(n) ? Math.max(3, Math.min(600, n)) : 10
  }

  readonly property string catalogUrl: "https://api.nordvpn.com/v1/servers/countries"
  readonly property string cacheDir: (Quickshell.env("XDG_CACHE_HOME") || (Quickshell.env("HOME") + "/.cache")) + "/imurashka.nordvpn"
  readonly property string cachePath: cacheDir + "/countries.json"
  property double catalogFetchedAt: 0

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
    if (!statusProcess.running) statusProcess.running = true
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
    var parsed = Model.parseCatalog(text)
    if (parsed.length > 0) {
      catalog = parsed
      catalogFromApi = true
    }
  }

  function run(kind, args) {
    if (actionProcess.running) return false
    action = kind
    actionStatus = ""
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
    // A connect already running is replaced: disconnect cancels it, and the
    // new one starts once that answers.
    if (actionProcess.running && action === "connect") {
      _queued = target
      disconnect()
      return
    }
    pendingKey = Model.targetKey(target)
    run("connect", Model.connectArgs(target))
    delayedRefresh.restart()
  }

  property var _queued: null

  function disconnect() {
    if (disconnectProcess.running) return
    lastError = ""
    _disconnectOut = ""
    _disconnectErr = ""
    disconnectProcess.running = true
  }

  function pause(duration) {
    if (!/^(5m|15m|30m|1h|24h)$/.test(String(duration))) return
    run("pause", ["pause", duration])
  }

  function setOption(name, enabled) {
    var allowed = ["killswitch", "lan-discovery", "protection", "post-quantum", "notify", "tray", "autoconnect"]
    if (allowed.indexOf(name) === -1) return
    run("set", ["set", name, enabled ? "on" : "off"])
  }

  function setAutoConnect(enabled, target) {
    run("set", enabled ? ["set", "autoconnect", "on"].concat(Model.autoConnectArgs(target)) : ["set", "autoconnect", "off"])
  }

  function setProtocol(value) {
    if (["nordlynx", "openvpn_udp", "openvpn_tcp", "nordwhisper"].indexOf(value) === -1) return
    run("set", ["set", "protocol", value])
  }

  // Login and logout ask questions and open a browser, so they run in a
  // floating terminal instead of under the shell.
  function login() {
    Quickshell.execDetached(["omarchy-launch-floating-terminal-with-presentation", "nordvpn", "login"])
    loginWatch.ticks = 0
    loginWatch.restart()
  }

  function logout() {
    Quickshell.execDetached(["omarchy-launch-floating-terminal-with-presentation", "nordvpn", "logout"])
    loginWatch.ticks = 0
    loginWatch.restart()
  }

  function finishAction(exitCode) {
    var kind = action
    var out = Model.stripAnsi(_actionOut)
    var err = Model.stripAnsi(_actionErr)
    action = ""
    actionWatchdog.stop()
    if (exitCode !== 0) {
      lastError = Model.firstLine(err) || Model.firstLine(out) || "nordvpn exited with " + exitCode  // i18n: ignore
      if (kind === "connect") pendingKey = ""
    } else if (kind === "set") {
      // A connect speaks for itself in the hero; a setting says what it did.
      actionStatus = Model.firstLine(out)
      actionStatusTimer.restart()
    }
    if (kind === "connect") connectedTarget(pendingKey, exitCode === 0)
    if (kind === "set") settingsProcess.running = true
    if (kind === "set" && /protocol/.test(String(actionProcess.command))) groupsProcess.running = true
    refresh()
    if (_queued) {
      var next = _queued
      _queued = null
      connectTo(next)
    }
  }

  signal connectedTarget(string key, bool ok)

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

  // The load of the server in use, from Nord's public API: when the server
  // changes, and every minute while the panel is open.
  property int serverLoad: -1
  property string _loadName: ""
  property string _loadOut: ""
  readonly property string loadName: connected && Model.validServerName(status.server) ? status.server : ""
  onLoadNameChanged: {
    serverLoad = -1
    fetchLoad()
  }
  onPanelOpenChanged: if (panelOpen) fetchLoad()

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
      if (exitCode === 0 && root._loadName === root.loadName) root.serverLoad = Model.parseServerLoad(root._loadOut, root._loadName)
    }
  }

  Timer {
    interval: 60000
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
    id: cacheFile
    path: root.cachePath
    onTextChanged: root.applyCatalogText(text)
  }

  Timer {
    id: statusTimer
    interval: root.panelOpen ? 1000 : (root.connecting || root.busy ? 1500 : root.refreshIntervalSec * 1000)
    repeat: true
    running: root.installed
    onTriggered: root.refresh()
  }

  Timer {
    id: delayedRefresh
    interval: 400
    onTriggered: root.refresh()
  }

  Timer {
    id: actionStatusTimer
    interval: 3500
    onTriggered: root.actionStatus = ""
  }

  // A connect can hang on a network that is coming and going; give up on it
  // so the panel takes clicks again.
  Timer {
    id: actionWatchdog
    interval: 90000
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

  // After login or logout starts in a terminal, check the account every few
  // seconds for two minutes.
  Timer {
    id: loginWatch
    property int ticks: 0
    interval: 3000
    repeat: true
    onTriggered: {
      ticks += 1
      if (!accountProcess.running) accountProcess.running = true
      if (ticks >= 40) stop()
    }
  }

  Process {
    id: statusProcess
    command: ["nordvpn", "status"]
    stdout: StdioCollector { onStreamFinished: root._statusOut = text }
    onExited: function(exitCode) {
      var parsed = Model.parseStatus(root._statusOut)
      if (parsed.known) root.status = parsed
      else if (exitCode !== 0) root.status = Model.parseStatus("")
      if (root.pendingKey !== "" && !root.connecting && root.action === "") root.pendingKey = ""
    }
    onRunningChanged: if (running) root._statusOut = ""
  }

  Process {
    id: settingsProcess
    command: ["nordvpn", "settings"]
    stdout: StdioCollector { onStreamFinished: root._settingsOut = text }
    onExited: function(exitCode) {
      var parsed = Model.parseSettings(root._settingsOut)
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
      var parsed = Model.parseAccount(root._accountOut, exitCode)
      var was = root.loggedIn
      root.loggedIn = parsed.loggedIn
      root.subscription = parsed.subscription
      if (was !== parsed.loggedIn && parsed.loggedIn !== null && loginWatch.running) {
        loginWatch.stop()
        settingsProcess.running = true
      }
    }
    onRunningChanged: if (running) root._accountOut = ""
  }

  Process {
    id: groupsProcess
    command: ["nordvpn", "groups"]
    stdout: StdioCollector { onStreamFinished: root._groupsOut = text }
    onExited: function(exitCode) {
      if (exitCode === 0) root.groups = Model.parseList(root._groupsOut)
    }
    onRunningChanged: if (running) root._groupsOut = ""
  }

  // Names only, for when the API catalog has never loaded.
  Process {
    id: countriesProcess
    command: ["nordvpn", "countries"]
    stdout: StdioCollector { onStreamFinished: root._countriesOut = text }
    onExited: function(exitCode) {
      if (exitCode === 0 && !root.catalogFromApi) root.catalog = Model.catalogFromNames(Model.parseList(root._countriesOut))
    }
  }

  // Downloads the catalog into the cache; the WatchedFile above picks it up.
  // HTTPS only, 20 seconds, 2 MB at most, replaced in one rename.
  Process {
    id: catalogProcess
    command: ["sh", "-c", "mkdir -p \"$1\" && curl -sfL --proto =https --max-time 20 --max-filesize 2000000 -o \"$2.part\" \"$3\" && mv \"$2.part\" \"$2\"", "sh", root.cacheDir, root.cachePath, root.catalogUrl]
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
      if (exitCode !== 0) root.lastError = Model.firstLine(root._disconnectErr) || Model.firstLine(root._disconnectOut)
      root.refresh()
    }
  }
}
