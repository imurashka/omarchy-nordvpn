import QtQuick
import Quickshell
import Quickshell.Io
import Quickshell.Networking
import qs.Commons
import "logic/Answer.js" as Answer
import "logic/Catalog.js" as Catalog
import "logic/Cli.js" as Cli
import "logic/Pause.js" as Pause
import "logic/Queue.js" as Queue
import "logic/Release.js" as Release
import "logic/Servers.js" as Servers

// Everything the panels know about NordVPN, read from the nordvpn CLI, plus
// the server catalog from Nord's public API. Every command runs as an argv
// list, never through a shell with interpolated values.
//
// Omarchy's shell runs one of these for the panels of all monitors
// (manifest.json).
Item {
  id: root

  // The panels that show this service, the oldest first. With none it rests:
  // it starts nothing by itself. A panel has `opened`, `settings` and close(),
  // and the first one also does what must happen once: rememberPlace() and
  // tellUpdate().
  property var panels: []
  function attach(panel) { if (panels.indexOf(panel) === -1) panels = panels.concat([panel]) }
  function detach(panel) {
    panels = panels.filter(function(p) { return p !== panel })
    // An unplugged monitor takes its panel away with no word of the keyboard.
    autoConnectPlace = ""
  }
  readonly property bool awake: panels.length > 0
  onAwakeChanged: if (awake) {
    // The cached catalog shows at once; a fresh one replaces it when it lands.
    cacheRead.running = true
    serversRead.running = true
    whichProcess.running = true
    zoneProcess.running = true
  }
  // The widget's entry in shell.json, the same for every panel.
  readonly property var settings: awake ? panels[0].settings : null
  // A panel is open, on any monitor: poll every second, so uptime and
  // transfer move.
  property bool panelOpen: panels.some(function(p) { return p.opened })

  property bool installed: true
  // Whether NordVPN answers, and what `nordvpn status` said last (Answer.js).
  property var answer: Answer.none()
  // Why nobody knows how the VPN is: "starting", "silent", "daemon",
  // "access", or "" while NordVPN answers.
  readonly property string problem: answer.problem
  readonly property var status: answer.status
  property var vpnSettings: Cli.parseSettings("")
  // The last read of them failed, or none has ended yet: what a switch would
  // delete now is not known, and Settings shows no value.
  property bool settingsOld: true
  // The last read failed while NordVPN answers: the line over the buttons and
  // the tooltip say so, since nobody knows then what protects the user.
  property bool _settingsFailed: false
  readonly property bool settingsUnread: problem === "" && _settingsFailed
  // The VPN is up, and nobody knows whether NordVPN sends traffic into it: the
  // shield and the map claim no protection. Also before the first read. A
  // routing that was off at the last read still warns (notRouted).
  readonly property bool protectionUnknown: connected && !connecting && settingsOld && !notRouted
  // true, false, or null until `nordvpn account` has said it once. A read that
  // fails changes nothing.
  property var loggedIn: null
  // In memory only: never saved.
  property string email: ""
  property string subscription: ""
  // The other lines of `nordvpn account`, by the id of their row (Cli.parseAccount).
  property var accountDetails: ({})
  property var groups: []
  property var catalog: []
  property bool catalogFromApi: false
  property bool catalogLoading: false
  // Every server with its groups (Servers.js), [] until its download has worked
  // once. It says where a server group has servers, and finds one server.
  property var servers: []

  // The commands the user asked for that run or wait (Queue.js).
  property var queue: Queue.none()
  // The key of the place the panel's own connect goes to, until the status
  // says how it ended.
  readonly property string pendingKey: Queue.connectKey(queue) || _landingKey
  // The way in of the panel's own connect (Catalog.wayInTarget): the key it
  // was made to, kept while the server stays the one it landed on, and
  // through a pause; a connect from a terminal to another server, or a
  // disconnect, ends it.
  property string wayInKey: ""
  property string wayInServer: ""
  property string _landingKey: ""
  // The status while last connected: the place a pause left, for the map and Resume.
  property var lastConnected: null
  // The first line of the last failed command, and that command's name
  // (Queue.js): the panel shows both over the map (Labels.notice).
  property string lastError: ""
  property string lastErrorOf: ""
  function _fail(name, error) {
    lastErrorOf = name
    lastError = error
  }
  // Did the VPN come back when the time of a pause was up (Pause.js)? The panel
  // says that it did not until the next press, or until the VPN is not off any
  // more; seen by a closed panel, it waits for the next opening.
  property var pauseWatch: Pause.none()
  readonly property bool pauseFailed: pauseWatch.failed
  onPauseFailedChanged: {
    if (pauseFailed) _fail("connect", "pause.failed")
    else if (lastError === "pause.failed") lastError = ""
  }
  // The last sign-out left the access token valid: the sign-in says so
  // until no panel is open or a sign-in starts.
  property bool tokenNote: false
  // A changed setting waits for a reconnect: the line over the buttons says so until the next
  // press, another tunnel or none, or until the panel that shows it closes.
  property bool reconnectNote: false
  // Routing has gone on under a VPN that is up. When NordVPN's service started
  // with routing off, nothing gets out before a reconnect, and NordVPN does not
  // say so (docs/nordvpn-cli.md, "set routing"). Said as long as reconnectNote.
  property bool routingNote: false
  // NordVPN has saved a firewall mark that its service uses only after a
  // restart: the panel says so until the next press, a restart that is seen, or
  // until the panel that shows it closes. NordVPN never says which mark is in use.
  property bool restartNote: false
  // The mark before Restore, which can put back another one, until the settings
  // after it are read.
  property string _markBefore: ""
  property bool _restored: false
  // NordVPN has added a subnet that it calls too large: the panel says so until
  // the next press, or until the panel that shows it closes.
  property bool subnetNote: false
  function _clearNotes() {
    reconnectNote = false
    routingNote = false
    restartNote = false
    subnetNote = false
  }

  // The place the panel has just given auto-connect, as a target's key, or ""
  // (Panel.autoConnectNames names it). NordVPN's command never says which place
  // is saved, and nothing tells the panel of a change made elsewhere. So this
  // is only what NordVPN has just taken, and it goes as soon as it can be old:
  // with the next change of auto-connect, and when the panel closes or loses
  // the keyboard (Panel.hasKeyboard) or is gone (detach), since the user can
  // then change it in another window.
  property string autoConnectPlace: ""
  readonly property bool autoConnect: vpnSettings.autoConnect
  onAutoConnectChanged: if (!autoConnect) autoConnectPlace = ""

  // The error and the note are about the VPN as the first status after their
  // command finds it (`_headRead`: that one is read). Once the VPN changes
  // after that, wherever the change was made, the note is old. So is an error
  // that no open panel has shown yet; an open one keeps it to be read. A
  // status with no answer says nothing of a change: the next one is compared
  // with the last that NordVPN gave.
  property bool _headRead: false
  property var _headStatus: null
  property bool _wasOpen: false
  onLastErrorChanged: _headRead = false
  onReconnectNoteChanged: _headRead = false
  onRoutingNoteChanged: _headRead = false
  function followHead() {
    if (_headRead && Answer.changed(_headStatus, status)) {
      reconnectNote = false
      routingNote = false
      if (!_wasOpen) lastError = ""
    }
    // With one more read to follow, this one began before the command ended.
    if (!statusRead.again) _headRead = true
    _headStatus = status
    _wasOpen = panelOpen
  }

  // "connected", "paused", "connecting", "disconnected", or "unknown" while
  // there is a problem. Nothing below is true then.
  readonly property string connectionState: status.state
  readonly property bool connected: connectionState === "connected"
  readonly property bool paused: connectionState === "paused"
  // The panel's own connect has ended well, and the next status says so: until
  // then the last one still says how the VPN was before it.
  readonly property bool connecting: problem === "" && (connectionState === "connecting" || Queue.pending(queue, "connect") || _landingKey !== "")
  // Cancel was pressed on a connect that is not the panel's: `nordvpn
  // disconnect` waits for its end.
  readonly property bool cancelWaits: connecting && !Queue.pending(queue, "connect") && Queue.pending(queue, "disconnect")
  readonly property bool busy: queue.commands.length > 0
  // Kill Switch with no tunnel up: the machine is offline on purpose.
  readonly property bool blocked: problem === "" && vpnSettings.killSwitch && !connected && !connecting
  // The VPN is up and NordVPN sends no traffic into it (Labels.routingWarning).
  readonly property bool notRouted: connected && !connecting && !vpnSettings.routing

  readonly property string catalogUrl: "https://api.nordvpn.com/v1/servers/countries"
  readonly property string cacheDir: (Quickshell.env("XDG_CACHE_HOME") || (Quickshell.env("HOME") + "/.cache")) + "/imurashka.nordvpn"
  readonly property string cachePath: cacheDir + "/countries.json"
  // When the last download that worked ended.
  property double catalogFetchedAt: 0
  // limit=0 is every server; only what servers.jq reads is asked for.
  readonly property string serversUrl: "https://api.nordvpn.com/v1/servers?limit=0&fields[servers.hostname]&fields[servers.status]"
    + "&fields[servers.locations.country.code]&fields[servers.locations.country.city.name]"
    + "&fields[servers.specifications.identifier]&fields[servers.specifications.values.value]"
    + "&fields[servers.groups.id]&fields[servers.technologies.id]&fields[servers.technologies.pivot.status]"
  readonly property string serversPath: cacheDir + "/servers.json"
  property double serversFetchedAt: 0
  readonly property bool serversLoading: serversProcess.running || serversRead.running

  // Nord's privacy policy, linked from the consent step.
  readonly property string privacyUrl: "https://my.nordaccount.com/legal/privacy-policy/"
  // Where Nord Account makes access tokens, linked from the sign-in.
  readonly property string tokensUrl: "https://my.nordaccount.com/dashboard/nordvpn/access-tokens"
  // The subscriptions in Nord Account, where Manage of NordVPN's app goes too.
  readonly property string subscriptionsUrl: "https://my.nordaccount.com/billing/my-subscriptions/"
  // The documents that `nordvpn account` links, by the id of their row in Settings.
  readonly property var legalUrls: ({
    terms: "https://my.nordaccount.com/legal/terms-of-service/",
    renewal: "https://my.nordaccount.com/legal/terms-of-service/subscription/",
    privacy: privacyUrl
  })

  // The plugin's own updates (Release.js): the code that runs, the files on
  // the disk, and the latest GitHub release.
  readonly property string supportUrl: "https://buymeacoffee.com/imurashka"
  readonly property string releasesUrl: "https://api.github.com/repos/imurashka/omarchy-nordvpn/releases/latest"
  readonly property string pluginVersion: Release.VERSION
  readonly property string installedVersion: Release.manifestVersion(manifestFile.text) || pluginVersion
  // A case gives it another manifest.
  property string manifestPath: decodeURIComponent(Qt.resolvedUrl("../manifest.json").toString().replace(/^file:\/\//, ""))
  property var latestRelease: null
  readonly property string updateVersion: latestRelease && Release.isNewer(latestRelease.version, installedVersion) ? latestRelease.version : ""
  readonly property string updateUrl: updateVersion !== "" ? latestRelease.url : ""
  // The installed version while an older (or newer) one still runs: only a
  // restart of the shell is left. An update that waits goes first, since it
  // ends with that restart.
  readonly property string restartVersion: updateVersion === "" && installedVersion !== pluginVersion ? installedVersion : ""
  // A newer release was found: the first panel tells the desktop, once per
  // version (notifyUpdate). It may be found before there is a panel.
  property string _toldVersion: ""
  function _tellUpdate() {
    if (!awake || updateVersion === "" || updateVersion === _toldVersion) return
    _toldVersion = updateVersion
    panels[0].tellUpdate(updateVersion)
  }
  onUpdateVersionChanged: _tellUpdate()
  onPanelsChanged: _tellUpdate()

  // One poll: what is read again and again, with the panel closed too, since
  // NordVPN's command tells nobody of a change made elsewhere (its app gets
  // each one from the daemon).
  function refresh() {
    // Not installed: look again, so the panel comes up once setup installs it.
    if (!installed) {
      whichProcess.running = true
      return
    }
    statusRead.ask()
    // Until NordVPN answers there is no more to ask; then onProblemChanged does.
    if (problem !== "") return
    settingsRead.ask()
    // Signed in, `account` makes the daemon ask Nord's API once a minute, so a
    // closed panel asks only while signed out, and in the poll after a new
    // state: a sign-out takes the VPN down first, and ends 0.5 s later.
    if (answer.soon || ((panelOpen || loggedIn !== true) && clock.elapsedMs() >= accountAt)) accountRead.ask()
  }

  // What the panel needs when it opens: a poll, the groups, the account, and
  // the catalog and the servers when they are a day old.
  function refreshDetails() {
    refresh()
    groupsRead.ask()
    accountRead.ask()
    if (Date.now() - catalogFetchedAt > 24 * 3600 * 1000) fetchCatalog()
    if (Date.now() - serversFetchedAt > 24 * 3600 * 1000) serversProcess.running = true
  }

  function fetchCatalog() {
    if (catalogProcess.running) return
    catalogLoading = true
    catalogProcess.running = true
  }

  function applyCatalogText(text) {
    var parsed = Catalog.parseCatalog(text)
    if (parsed.length > 0) {
      catalog = parsed
      catalogFromApi = true
    }
  }

  // Every command the user asks for goes through the queue: Queue.step says
  // what to start and what to signal. False when it cannot be pressed now.
  // `then` is a second command of the same press, `input` the answer to a
  // question of the command, `pair` what the server of a connect is chosen by
  // (Queue.step).
  function _press(args, key, then, input, pair) {
    if (!args) return false
    var accepted = _step({ press: args, key: key || "", pair: pair, then: then, input: input || "", connecting: connectionState === "connecting", limit: commandLimitMs })
    if (accepted) {
      lastError = ""
      _clearNotes()
      if (args[1] === "autoconnect" || args[1] === "defaults") autoConnectPlace = ""
    }
    return accepted
  }

  function _step(event) {
    var r = Queue.step(queue, event, clock.elapsedMs())
    // Before the queue, so `connecting` holds until the status says how it ended.
    if (r.done && r.done.landed) _landingKey = r.done.key
    queue = r.queue
    r.signal.forEach(function(s) { if (_processes[s.id]) _processes[s.id].stop(s.signal) })
    r.start.forEach(function(s) { s.pair ? _choose(s) : _run(s.id, s.args, s.input) })
    var at = Queue.wakeAt(queue)
    queueTimer.stop()
    if (at >= 0) {
      queueTimer.interval = Math.max(1, at - clock.elapsedMs())
      queueTimer.start()
    }
    if (r.done) _finished(r.done)
    return r.accepted
  }

  function _run(id, args, input) {
    if (Queue.movesVpn(args)) pauseWatch = Pause.wish(pauseWatch)
    _processes[id] = commandProcess.createObject(root, { commandId: id, input: input, command: ["nordvpn"].concat(args) })
    _processes[id].running = true
  }

  // A connect to a pair of Double VPN: NordVPN's API says which of its servers
  // is a good one now (Servers.chooseServer), and then `nordvpn` connects to it.
  // Until then the VPN stays as it is, also after Cancel.
  function _choose(s) {
    var url = Servers.recommendationsUrl(catalog, s.pair)
    // Later: the press is still under way here, and it clears the last error.
    if (url === "") {
      Qt.callLater(_chosen, s, "")
      return
    }
    _processes[s.id] = choiceProcess.createObject(root, { start: s, command: ["curl", "-sfg", "--proto", "=https", "--max-time", String(choiceLimitSec), "--max-filesize", "500000", url] })
    _processes[s.id].running = true
  }
  function _chosen(s, answer) {
    var name = Queue.stopped(queue, s.id) ? "" : Servers.chooseServer(answer, servers, catalog, s.pair, Math.random)
    if (name === "") _step({ end: s.id, code: 1, out: "", err: "pair.none" })
    else _run(s.id, Catalog.connectArgs(Object.assign(Catalog.targetFromKey(s.key, catalog), { server: name })), "")
  }
  // The API answers in 0.2 s. A case shortens the limit.
  property int choiceLimitSec: 3

  // The running commands of the queue, by id.
  property var _processes: ({})
  // The time limit of a command; a case shortens it.
  property int commandLimitMs: Queue.LIMIT_MS
  ElapsedTimer { id: clock }
  Timer { id: queueTimer; onTriggered: root._step({}) }

  Component {
    id: commandProcess
    Process {
      id: one
      required property int commandId
      required property string input
      // Without an answer the client would wait at its question.
      stdinEnabled: input !== ""
      onStarted: if (input !== "") write(input)
      property alias out: outText.answer
      property alias err: errText.answer
      function stop(signal) { one.signal(signal) }
      function end(code) {
        if (!root._processes[commandId]) return
        delete root._processes[commandId]
        // Too much is no answer, however the command ended.
        root._step({ end: commandId, code: outText.over || errText.over ? 1 : code, out: out, err: err })
        destroy()
      }
      stdout: Output { id: outText; onFlooded: one.signal(9) }
      stderr: Output { id: errText; onFlooded: one.signal(9) }
      onExited: function(exitCode) { end(exitCode) }
      // A client that does not start (uninstalled a moment ago) never exits.
      onRunningChanged: if (!running) Qt.callLater(one.end, 127)
    }
  }

  Component {
    id: choiceProcess
    Process {
      id: choice
      required property var start
      // Omarchy starts its shell in the background of a script. SIGINT is ignored there, and
      // so by curl, which would go on after Cancel. `nordvpn` listens for it by itself.
      function stop(signal) { choice.signal(signal === 2 ? 15 : signal) }
      function end(code) {
        if (root._processes[start.id] !== choice) return
        delete root._processes[start.id]
        root._chosen(start, code === 0 ? answer.answer : "")
        destroy()
      }
      stdout: Output { id: answer; onFlooded: choice.signal(9) }
      onExited: function(exitCode) { end(exitCode) }
      onRunningChanged: if (!running) Qt.callLater(choice.end, 127)
    }
  }

  function connectTo(target) {
    if (!target) return false
    var c = _connect(target, vpnSettings.protocol)
    if (!_press(c.args, c.key, null, "", c.pair)) return false
    _landingKey = ""
    return true
  }
  // The command that connects to a target with this protocol, as _press takes it.
  // That of a pair is whole when its server is chosen (_chosen).
  function _connect(target, protocol) {
    var pair = target.kind === "pair" ? { entry: target.entryCode, exit: target.code, protocol: protocol } : null
    return { args: pair ? ["connect"] : Catalog.connectArgs(target), key: Catalog.targetKey(target), pair: pair }
  }

  // Cancel: stops the panel's own connect; for one from elsewhere it runs
  // `nordvpn disconnect`, which waits for its end.
  function cancel() {
    lastError = ""
    _clearNotes()
    _step({ cancel: true, limit: commandLimitMs })
  }

  function disconnect() { _press(["disconnect"]) }

  function pause(duration) { _press(Cli.pauseArgs(duration)) }

  function setOption(name, enabled) { return _press(Cli.optionArgs(name, enabled)) }

  function setFirewallMark(text) { return _press(Cli.firewallMarkArgs(text)) }

  // One change of a list of the user's own: "dns" (Cli.dnsArgs) or "allowlist"
  // (Cli.allowlistArgs). The settings are read first: the command for DNS takes
  // the whole list, and a new subnet deletes those inside it, so what was added
  // in a terminal a moment ago must count. One change of a list at a time,
  // until the settings that show it are read too, since NordVPN can lose one of
  // two. False when it cannot be pressed now.
  property var _listChanges: ({})
  function changeList(list, change) {
    if (saving(list)) return false
    _listChanges = _with(_listChanges, list, change)
    settingsRead.askAfter()
    return true
  }
  function _with(map, name, value) {
    var out = {}
    for (var k in map) out[k] = map[k]
    out[name] = value
    return out
  }
  function _sendChange(list, change, read) {
    if (!read) {
      _fail(list, "signin.timeout")
      return
    }
    var sent = false
    // Real-time protection went on elsewhere: a server would turn it off, and
    // the user was not asked.
    if (list === "dns") sent = !(change.add && vpnSettings.protection) && _press(Cli.dnsArgs(vpnSettings.dns, change))
    // NordVPN asks before a subnet deletes others. The user has said yes in
    // the panel; without that it is a no, so one that has come to the list
    // since the read stays.
    else sent = _press(Cli.allowlistArgs(vpnSettings, change), "", undefined, change.kind === "subnet" && change.add ? ((change.told || []).length > 0 ? "y\n" : "n\n") : "")
    // An entry that is there already, or gone, is what the user wanted.
    if (!sent && change.add && !Cli.hasEntry(vpnSettings, list, change)) _fail(list, "list.changed")
  }

  // Turns auto-connect on, or gives it another place: NordVPN saves the place
  // and connects to it at the next startup, not now.
  function setAutoConnect(target) { return _press(Catalog.autoConnectArgs(target), Catalog.targetKey(target)) }

  // Is this setting ("protocol" and "defaults" too) or the "logout" being
  // saved? Its control is off until then, and until the settings after it are
  // read: before that it would take a press with the old value on show.
  function saving(name) { return Queue.saving(queue, name) || !!_listChanges[name] || !!_lands[name] || (name !== "logout" && !!_lands.defaults) }
  // The settings whose command has ended, by the name of the command, until the
  // next read shows them.
  property var _lands: ({})

  // Signed out, Kill Switch blocks the browser, so the sign-in can turn it
  // off, and on again until the user is signed in. As in NordVPN's own app,
  // nothing else turns it on again. True after it was turned off there: the
  // sign-in then says that it stays off. What Kill Switch is now, only
  // `nordvpn settings` says.
  property bool killSwitchOffHere: false
  function setKillSwitchAtSignIn(enabled) {
    if (setOption("killswitch", enabled) && !enabled) killSwitchOffHere = true
  }
  readonly property bool killSwitch: vpnSettings.killSwitch
  onKillSwitchChanged: if (killSwitch) killSwitchOffHere = false
  // Only a sign-in ends the wait for the browser: a daemon that blips says
  // "not logged in" while the browser is still out.
  onLoggedInChanged: {
    if (loggedIn === true) {
      killSwitchOffHere = false
      browserWait.stop()
      // That of a login that failed is over, also when no panel is open to see it.
      lastError = ""
    } else if (loggedIn === false) pauseWatch = Pause.none()
  }

  // With a target the VPN reconnects to it once NordVPN has taken the
  // protocol, and stays as it is when NordVPN refuses.
  function setProtocol(value, target) {
    if (_press(Cli.protocolArgs(value), "", target ? _connect(target, value) : null) && target) _landingKey = ""
  }

  // The server groups follow the protocol, whoever changed it.
  readonly property string protocol: vpnSettings.protocol
  onProtocolChanged: groupsRead.askAfter()

  // Every setting back to NordVPN's own; the client drops the VPN. Kill
  // Switch, the sign-in and the analytics consent stay (docs/nordvpn-cli.md).
  function restoreDefaults() {
    if (_press(["set", "defaults"])) _markBefore = vpnSettings.firewallMark
  }

  // Sign in in the browser: `nordvpn login` prints a page and exits; the
  // page opens, the panel closes, since it would cover the page and take its
  // first click, and the poll sees the sign-in NordVPN's nordvpn:// handler
  // finishes.
  // Never while the consent is not given (or not known yet): every `login`
  // asks it first.
  function signInBrowser() {
    _startSignin(["nordvpn", "login"], "")
  }

  // A pasted access token, checked before anything runs (Cli.accessToken). It
  // goes into NordVPN's hidden prompt (_signinRead) and nowhere else: every
  // user of the computer can read the arguments of a process. It is kept until
  // the login ends, and never shown or logged.
  function signInWith(text) {
    var r = Cli.accessToken(text)
    if (r.error) lastError = r.error
    else _startSignin(Cli.TOKEN_LOGIN, r.token)
  }

  function _startSignin(command, token) {
    if (signinProcess.running || vpnSettings.consent === "undefined") return
    // The consent is not known until `settings` answers: ask it again, and
    // say so, rather than drop the press (or a pasted secret) silently.
    if (!vpnSettings.known) {
      lastError = "signin.timeout"
      settingsRead.ask()
      return
    }
    lastError = ""
    tokenNote = false
    _signinOut = ""
    _consentAsked = false
    _signinTimedOut = false
    signinProcess.token = token
    signinProcess.waiting = token !== ""
    signinProcess.command = command
    signinProcess.running = true
    signinWatchdog.restart()
  }

  // What the login printed next: a part of a line too, as a prompt ends with
  // no line break.
  function _signinRead(text) {
    _signinOut += text
    var step = Cli.loginStep(_signinOut, signinProcess.waiting)
    // The consent changed behind the panel's back: finishSignin shows its step.
    if (step === "consent") _consentAsked = true
    if (step === "consent" || step === "flood") _stopSignin()
    else if (step === "token") {
      signinProcess.waiting = false
      signinProcess.write(signinProcess.token + "\n")
    }
  }

  // SIGKILL: on SIGTERM `script` waits two seconds for the client. Without
  // `script` the client has no terminal any more, and ends too.
  function _stopSignin() { signinProcess.signal(9) }

  function finishSignin(exitCode, secret) {
    signinWatchdog.stop()
    var r = _signinTimedOut ? { error: "signin.timeout" } : Cli.signinResult(exitCode, _signinOut, _consentAsked, secret)
    _signinOut = ""
    if (r.consent) settingsRead.askAfter()
    else if (r.signedIn) {
      // NordVPN's own word: an account that cannot be read now does not take it back.
      loggedIn = true
      accountRead.askAfter()
      settingsRead.askAfter()
    } else if (r.url) {
      openPage(r.url)
      panels.forEach(function(p) { p.close() })
      browserWait.restart()
    } else {
      lastError = r.error
      // A sign-in stopped or refused may still have reached the daemon.
      accountRead.askAfter()
    }
  }

  // Sign out in the background: no question, no terminal; the client drops
  // the VPN (docs/nordvpn-cli.md). _finished reads the account again.
  function logout() { _press(["logout"]) }

  // Omarchy's own installer, in a terminal where the user types their
  // password: it installs nordvpn-bin, starts nordvpnd and adds the user to
  // the `nordvpn` group, each step a no-op when already done. The status poll
  // sees the result.
  function setup() {
    Quickshell.execDetached(["omarchy-launch-floating-terminal-with-presentation", "omarchy-install-service-nordvpn"])
  }

  // NordVPN answers for the first time, or again: what was read before is stale.
  onProblemChanged: {
    if (problem === "daemon" || problem === "access") restartNote = false
    // They may be other ones when NordVPN answers again.
    if (problem !== "") {
      settingsOld = true
      _settingsFailed = false
      return
    }
    settingsRead.askAfter()
    accountRead.askAfter()
    groupsRead.askAfter()
  }

  // A command of the queue ended (Queue.finish).
  function _finished(done) {
    if (done.error !== "") _fail(done.name, done.error)
    // The command says it of a VPN that is up, NordVPN's app of a paused one
    // too. Not when the reconnect is on its way.
    if ((done.needsReconnect || (paused && done.changed && done.name === "post-quantum")) && !Queue.pending(queue, "connect")) reconnectNote = true
    if (done.name === "routing" && done.changed && connected && done.args[2] === "on" && !Queue.pending(queue, "connect")) routingNote = true
    if (done.needsRestart) restartNote = true
    if (done.largeSubnet) subnetNote = true
    if (done.name === "defaults") _restored = done.error === ""
    if (done.landed && done.key !== "" && awake) panels[0].rememberPlace(done.key)
    if (done.name === "autoconnect" && done.error === "" && panels.some(function(p) { return p.hasKeyboard })) autoConnectPlace = done.key
    if (done.rereadSettings) {
      _lands = _with(_lands, done.name, true)
      settingsRead.askAfter()
    }
    if (done.rereadAccount) accountRead.askAfter()
    // A sign-out that ends after the panel closed: its note would show days later.
    if (done.name === "logout") tokenNote = panelOpen && done.tokenStillValid
    statusRead.askAfter()
  }

  // After each answer: the way in lands, holds or ends (see wayInKey). A
  // status that fails says nothing about it.
  function followWayIn() {
    var s = status
    if (s.state === "connected") {
      if (_landingKey !== "") {
        wayInKey = _landingKey
        wayInServer = s.server
      } else if (wayInKey !== "" && s.server !== wayInServer) {
        wayInKey = ""
        wayInServer = ""
      }
      lastConnected = s
    } else if (s.state === "disconnected") {
      wayInKey = ""
      wayInServer = ""
      lastConnected = null
    }
    if (s.state !== "connecting") _landingKey = ""
  }

  // The system time zone, so the map can put home on it.
  property string zonePath: ""
  Process {
    id: zoneProcess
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
  // Whether the server the load was read for is a dedicated IP
  // (Catalog.connectionGroup). Kept through a pause.
  property var apiServer: ({ name: "", dedicatedIp: null })
  property string _loadName: ""
  property string _loadOut: ""
  readonly property string loadName: connected && Catalog.validServerName(status.server) ? status.server : ""
  onLoadNameChanged: {
    serverLoad = -1
    if (panelOpen) fetchLoad()
  }
  onPanelOpenChanged: {
    if (panelOpen) {
      fetchLoad()
      return
    }
    if (!layoutProcess.running) layoutKeys = null
    // The error and the notes this opening has shown are stale at the next.
    lastError = ""
    tokenNote = false
    _clearNotes()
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
      if (root._loadName !== root.loadName) {
        // The server changed while this ran, and fetchLoad() did not ask for the new one.
        if (root.panelOpen) root.fetchLoad()
        return
      }
      root.serverLoad = exitCode === 0 ? Catalog.parseServerLoad(root._loadOut, root._loadName) : -1
      if (exitCode === 0) root.apiServer = { name: root._loadName, dedicatedIp: Catalog.parseDedicatedIp(root._loadOut, root._loadName) }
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
    // It looks because a `nordvpn` did not start.
    property bool afterFailure: false
    command: ["sh", "-c", "command -v nordvpn >/dev/null"]
    onExited: function(exitCode) {
      var broken = afterFailure
      afterFailure = false
      root.installed = exitCode === 0
      if (!root.installed) {
        root.answer = Answer.none()
        return
      }
      // The first answer reads the rest (onProblemChanged). A client that is there
      // and does not start is asked by the next poll: here it would go round with no pause.
      if (!broken) root.refresh()
      if (root.catalog.length === 0) countriesRead.ask()
    }
  }

  WatchedFile {
    id: manifestFile
    path: root.manifestPath
  }

  // Asks GitHub every six hours, as Omarchy's own update icon does, and when
  // the network comes back. HTTPS only, 10 seconds, 200 KB at most.
  Timer {
    interval: 21600000
    running: root.awake
    repeat: true
    triggeredOnStart: true
    onTriggered: root.checkRelease()
  }
  readonly property bool online: Networking.connectivity === NetworkConnectivity.Full
  onOnlineChanged: if (online && awake) root.checkRelease()

  Process {
    id: releaseProcess
    property string out: ""
    command: ["curl", "-sfL", "--max-redirs", "0", "--proto", "=https", "--max-time", "10", "--max-filesize", "200000",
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

  // The start of a shell line that writes the cache's file $2: `part` is a new
  // file beside it, for `mv -T` to put in its place. So a file is replaced
  // whole, and nothing is written through a link with a name of the cache, nor
  // into a folder ($1) that is one. The parts of a write that was killed go; the
  // two downloads run at once, and either can find that the other took one.
  readonly property string cachePart: "[ ! -L \"$1\" ] && mkdir -p \"$1\" && find \"$1\" -ignore_readdir_race -name '*.part' -mmin +10 -delete && part=$(mktemp \"$2.XXXXXX.part\") && trap 'rm -f \"$part\"' EXIT && "

  // Sends Omarchy's notification for a new version once: the version told is
  // kept in the cache, so a restart or the next check does not repeat it.
  function notifyUpdate(version, title, body, action) {
    Quickshell.execDetached(["sh", "-c",
      "[ \"$(head -c 100 \"$2\" 2>/dev/null)\" = \"$3\" ] && exit 0; " + cachePart + "printf %s \"$3\" >\"$part\" && mv -T \"$part\" \"$2\" && " +
      "exec omarchy-notification-send --app-name NordVPN \"$4\" \"$5\" --action \"$6\" omarchy-launch-floating-terminal-with-presentation \"$7\"",
      "sh", root.cacheDir, root.cacheDir + "/notified-version", version, title, body, action, updateCommand])
  }

  function checkRelease() { if (!releaseProcess.running) releaseProcess.running = true }

  // A web page in the default browser.
  function openPage(url) { if (url !== "") Quickshell.execDetached(["xdg-open", url]) }

  // `omarchy plugin update` for a terminal: it shows the changes and asks, with
  // no pager, since git's hides the question until a `q` (omacom/omarchy#13345). When
  // it has brought another version the shell restarts, as at the end of
  // `omarchy update`: nothing else makes it run the new files. After a no it
  // ends well too, so the version on the disk tells the two apart.
  readonly property string updateCommand: "installed() { jq -r .version ~/.config/omarchy/plugins/imurashka.nordvpn/manifest.json; }; before=$(installed); GIT_PAGER=cat omarchy-plugin-update imurashka.nordvpn && { [[ $(installed) == \"$before\" ]] || omarchy-restart-shell; }"
  function update() {
    Quickshell.execDetached(["omarchy-launch-floating-terminal-with-presentation", updateCommand])
  }
  function restartShell() { Quickshell.execDetached(["omarchy-restart-shell"]) }

  // The cached catalog, up to the limit of its download: another file in its
  // place must not fill the memory of the shell.
  Process {
    id: cacheRead
    command: ["head", "-c", "2000000", root.cachePath]
    stdout: StdioCollector { onStreamFinished: root.applyCatalogText(text) }
  }

  Timer {
    id: statusTimer
    interval: Cli.pollInterval(root.panelOpen, root.connecting || root.busy || root.answer.soon, root.settings ? root.settings.refreshIntervalSec : undefined, root.paused ? Math.max(0, root.status.pauseLeft) : -1)
    repeat: true
    running: root.awake
    onTriggered: root.refresh()
  }

  // The sign-in says for 10 minutes that the browser has its page: time for a
  // password and MFA.
  readonly property bool waitingForBrowser: browserWait.running
  Timer { id: browserWait; interval: 600000 }

  // `nordvpn login` and `login --token`, run in the background. stdin stays
  // open, and nothing but a token goes into it: a consent question then waits
  // instead of repeating itself millions of times a second, as it does at EOF
  // (checked live, docs/nordvpn-cli.md). Not part of `busy`.
  property string _signinOut: ""
  property bool _consentAsked: false
  property bool _signinTimedOut: false
  readonly property bool signingIn: signinProcess.running
  readonly property bool tokenSigningIn: signingIn && signinProcess.token !== ""
  Process {
    id: signinProcess
    // The pasted token, "" for the browser's login, and whether the client has
    // not asked for it yet.
    property string token: ""
    property bool waiting: false
    stdinEnabled: true
    environment: Cli.LOGIN_ENV
    stdout: SplitParser { splitMarker: ""; onRead: function(text) { root._signinRead(text) } }
    stderr: SplitParser { splitMarker: ""; onRead: function(text) { root._signinRead(text) } }
    onExited: function(exitCode) { root.finishSignin(exitCode, token) }
    onRunningChanged: if (!running) token = ""
  }

  // The slowest real sign-in takes 3.5 s. A case shortens the limit.
  property int signinLimitMs: 30000
  Timer {
    id: signinWatchdog
    interval: root.signinLimitMs
    onTriggered: {
      if (!signinProcess.running) return
      root._signinTimedOut = true
      root._stopSignin()
    }
  }

  // NordVPN's app also gives the daemon 5 s for a question; a case shortens it.
  property int answerLimitMs: 5000

  Read {
    id: statusRead
    command: ["nordvpn", "status"]
    limitMs: root.answerLimitMs
    onEnded: function(code) {
      var now = clock.elapsedMs()
      root.answer = Answer.next(root.answer, { code: code, out: out + "\n" + err, late: late }, now)
      if (root.problem === "") root.followHead()
      root.pauseWatch = Pause.next(root.pauseWatch, root.answer.status, now)
      if (root.problem === "") root.followWayIn()
      if (code === 127) {
        whichProcess.afterFailure = true
        whichProcess.running = true
      }
    }
  }

  Read {
    id: settingsRead
    command: ["nordvpn", "settings"]
    // One that failed can still have printed a part.
    onEnded: function(code) {
      var parsed = Cli.parseSettings(out)
      var read = code === 0 && parsed.known
      if (read) root.vpnSettings = parsed
      root.settingsOld = !read
      // With one more read to follow, this one began before the change.
      if (again) return
      root._settingsFailed = !read && root.problem === ""
      // After a failed read the rows still show the list before the change.
      if (read) root._lands = {}
      if (read && root._restored) {
        root._restored = false
        if (parsed.firewallMark !== root._markBefore) root.restartNote = true
      }
      var changes = root._listChanges
      root._listChanges = {}
      for (var list in changes) root._sendChange(list, changes[list], read)
    }
  }

  // When the polls may ask for the account again after it has failed, and how
  // often it has failed in a row (Cli.accountWait). What has a reason of its
  // own asks at once: an opening, a new state of the VPN, a sign-in.
  property real accountAt: 0
  property int _accountFails: 0
  Read {
    id: accountRead
    command: ["nordvpn", "account"]
    onEnded: function(code) {
      // With one more read to follow, this one began before the login or logout.
      if (again) return
      var parsed = Cli.parseAccount(out + "\n" + err, code)
      root._accountFails = parsed.loggedIn === null ? root._accountFails + 1 : 0
      root.accountAt = parsed.loggedIn === null ? clock.elapsedMs() + Cli.accountWait(root._accountFails) : 0
      if (parsed.loggedIn === null) return
      root.loggedIn = parsed.loggedIn
      root.email = parsed.email
      root.subscription = parsed.subscription
      root.accountDetails = parsed.details
    }
  }

  Read {
    id: groupsRead
    command: ["nordvpn", "groups"]
    onEnded: function(code) { if (code === 0) root.groups = Cli.parseList(out) }
  }

  // Names only, for when the API catalog has never loaded.
  Read {
    id: countriesRead
    command: ["nordvpn", "countries"]
    onEnded: function(code) {
      if (code === 0 && !root.catalogFromApi) root.catalog = Catalog.catalogFromNames(Cli.parseList(out))
    }
  }

  // In a shell line: is the cache's file $2 under a day old (its mtime, so a
  // shell restart does not download it again)? A time in the future, from a
  // clock that was wrong, counts as old, or it would stay fresh until then.
  // A download also asks if this shell could read the file ($4 is "true"). It
  // asks in its own text: the Marketplace's scan leaves the properties out, and
  // takes a `sh -c` that starts with curl for one that runs what it downloads.
  readonly property string fresh: "[ -n \"$(find \"$2\" -type f -mmin -1440 ! -newermt '1 minute' 2>/dev/null)\" ]"

  // Downloads the catalog into the cache; the cacheRead above picks it up. HTTPS
  // only, 20 seconds, 2 MB at most, and no other host: with -L and no redirect
  // allowed one is a failure, while without -L curl would save its page as the
  // catalog. An answer that is no list of countries is one too, and the old
  // cache stays.
  Process {
    id: catalogProcess
    command: ["sh", "-c", "[ \"$4\" = true ] && " + root.fresh + " || { " + root.cachePart +
      "curl -sfL --max-redirs 0 --proto =https --max-time 20 --max-filesize 2000000 -o \"$part\" \"$3\" && jq -e '.[0].cities' \"$part\" >/dev/null && mv -T \"$part\" \"$2\"; }",
      "sh", root.cacheDir, root.cachePath, root.catalogUrl, String(root.catalogFromApi)]
    onExited: function(exitCode) {
      root.catalogLoading = false
      // One that failed is tried again when the panel opens next.
      if (exitCode === 0) {
        root.catalogFetchedAt = Date.now()
        cacheRead.running = true
      } else if (root.catalog.length === 0) countriesRead.ask()
    }
  }

  // Downloads the list of all servers as the catalog is downloaded, with one
  // step more: servers.jq makes it small outside the shell. curl counts its
  // limit of 10 MB after it has unpacked the answer, which has 3.6 MB. An answer
  // that breaks off or holds no server is an error of jq, and the old cache stays.
  Process {
    id: serversProcess
    command: ["sh", "-c", "[ \"$4\" = true ] && " + root.fresh + " || { " + root.cachePart +
      "curl -sfgL --compressed --max-redirs 0 --proto =https --max-time 20 --max-filesize 10000000 \"$3\" | jq -ce -f \"$5\" >\"$part\" && mv -T \"$part\" \"$2\"; }",
      "sh", root.cacheDir, root.serversPath, root.serversUrl, String(root.servers.length > 0), decodeURIComponent(Qt.resolvedUrl("logic/servers.jq").toString().replace(/^file:\/\//, ""))]
    onExited: function(exitCode) {
      // One that failed is tried again when the panel opens next.
      if (exitCode !== 0) return
      root.serversFetchedAt = Date.now()
      serversRead.running = true
    }
  }

  // The cached servers, 70 KB; a file over the limit is cut and counts as none.
  Process {
    id: serversRead
    command: ["head", "-c", "500000", root.serversPath]
    stdout: StdioCollector {
      onStreamFinished: {
        var parsed = Servers.parse(text)
        if (parsed.length > 0) root.servers = parsed
      }
    }
  }
}
