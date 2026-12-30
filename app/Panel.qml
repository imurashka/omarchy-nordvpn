import QtQuick
import QtQuick.Layouts
import Quickshell
import qs.Commons
import qs.Commons as Commons
import qs.Ui
import "views"
import "logic/Catalog.js" as Catalog
import "logic/Cli.js" as Cli
import "logic/Cursor.js" as Cursor
import "logic/Labels.js" as Labels
import "logic/Rows.js" as Rows
import "logic/Servers.js" as Servers
import "logic/Settings.js" as Settings

// NordVPN in the Omarchy bar: an icon that shows the connection, and a
// keyboard-driven panel with a live world map, the buttons of the state,
// the connection's numbers, one search, and tabs for favorites and recent
// places, every country and city Nord has, specialty servers and settings.
Panel {
  id: root
  ipcTarget: "imurashka.nordvpn"
  // The ShellIpc below serves the target, with more calls than the base's.
  manageIpc: false

  Commons.Translations { id: translations; directory: Qt.resolvedUrl("../texts") }

  // What the view files (LocationsView.qml and the rest) read through their
  // `panel` property.
  property alias strings: translations
  // The one service of all monitors, or this panel's own (below); never null.
  readonly property var vpn: sharedService || ownService
  property alias metrics: layoutMetrics
  // The card's padding, for blocks that reach into it (the Support box).
  readonly property int cardPadding: panel.padding

  // The translator the JS modules take (see Labels.js). Each call reads
  // `strings` inside the binding that makes it, so a language switch
  // re-renders the text.
  readonly property var tr: ({
    t: function(key) { return Labels.fill(strings.t(key), Array.prototype.slice.call(arguments, 1)) },
    tn: function(key, count) { return Labels.fill(strings.tn(key, count), Array.prototype.slice.call(arguments, 2)) },
    num: function(n) { return Commons.I18n.formatNumber(n) }
  })

  readonly property Item keyCatcher: panel.loadedContent
  readonly property Item searchField: panel.loadedContent ? panel.loadedContent.searchField : null
  readonly property Item pasteField: panel.loadedContent ? panel.loadedContent.pasteField : null
  readonly property Item locationList: panel.loadedContent ? panel.loadedContent.locationList : null
  readonly property Item settingsFlick: panel.loadedContent ? panel.loadedContent.settingsFlick : null
  readonly property Item panelFlick: panel.loadedContent ? panel.loadedContent.panelFlick : null
  readonly property var pointer: panel.loadedContent ? panel.loadedContent.pointer : null
  // Where the mouse pointer was at the last key that moved the cursor, and
  // the item a hover asked for since then (pointAt).
  property point keyPointer: Qt.point(-1, -1)
  property var heldPoint: null
  // The panel has just opened, or another screen has come, maybe under a pointer
  // that rests: its first place counts as no move, as in the shell's own lists
  // (PointerMoveGate).
  property bool pointerUnseen: false
  // The mouse put the cursor where it is. The key hints then stay as they are.
  property bool pointed: false

  // The tab on show, and the keyboard cursor (Cursor.js): the area it is
  // in, and in each area the item it is on.
  property string view: "locations"
  property string area: "content"
  property bool cursorActive: false
  // The question in the dialog, or null (ask, endQuestion). What it says and
  // what its yes does are one object, so they are never of two questions:
  //   text()    the question, read again while it is open
  //   button    the key of the yes in texts/
  //   yes()     what the yes does
  //   waits()   true while it takes no yes; it may be left out
  //   stands()  false once there is nothing to ask any more; it may be left out
  property var question: null
  readonly property bool confirming: question !== null
  // The search field had the keyboard when the question took it.
  property bool askedInSearch: false
  // The row of Settings whose field had it, or "".
  property string askedInField: ""
  // The row whose field lost the keyboard with no word of the user, since it
  // went off or NordVPN did not answer: it gets it back (giveBack), unless the
  // user has moved on.
  property string lostField: ""
  // Pause has turned the buttons under the map into the pause lengths.
  property bool pauseOpen: false
  property int mainIndex: 0
  property int locIndex: 0
  property int settingIndex: 0
  property int protocolIndex: 0
  property int consentIndex: 0
  property int signinIndex: 0
  property string query: ""
  // The row that is open, a country or a server group: its path (Rows.js).
  property string openPath: ""
  // The one of the tab, which a search leaves as it was: a row of the results
  // that is opened is open in them only.
  property string tabPath: ""
  readonly property string openGroup: view === "specialty" ? Rows.openGroup(tabPath) : ""
  onOpenPathChanged: if (!searching) tabPath = openPath
  onSearchingChanged: if (!searching) openPath = tabPath
  // The list of places for auto-connect is open, in the place of Settings: the
  // rows and the search of the other lists, where a press saves the place and
  // never connects (chooseRow).
  readonly property bool picking: settingsPage === "autoconnect-place"
  // The page of Settings on show (Settings.js), "" for the tab itself. Every
  // way into and out of a page only sets it; onSettingsPageChanged does the rest.
  property string settingsPage: ""
  property string settingsPageBefore: ""
  // How far each page was scrolled when a row of it opened another one.
  property var settingsTops: ({})
  // The way back stands where the tabs are: over a page of Settings, unless a
  // search covers it. The places for auto-connect have a search of their own.
  readonly property bool deeper: settingsPage !== "" && (picking || !searching)
  // A click has just opened or closed one of them, and other things are under the
  // pointer now: the second click of a double click is meant for none of them.
  // A row or a tab asks at its press (secondClick), since the second press can
  // be held for longer than a double click takes. A press at another spot is a
  // click of its own.
  readonly property bool listSwapped: listSwap.running
  property point swapPoint: Qt.point(-1, -1)
  Timer { id: listSwap; interval: Qt.styleHints.mouseDoubleClickInterval }
  function clickSwapped() {
    swapPoint = pointer.point.scenePosition
    listSwap.restart()
  }
  function secondClick() {
    var p = pointer.point.scenePosition
    return listSwapped && Math.max(Math.abs(p.x - swapPoint.x), Math.abs(p.y - swapPoint.y)) <= metrics.rowHeight / 2
  }
  // Enter has just pressed a button under the map, and no other key came since.
  Timer { id: enterSwap; interval: listSwap.interval }
  // The panel is where the user works. In another window the place of
  // auto-connect can be changed, and nothing tells the panel of it.
  readonly property bool hasKeyboard: opened && keyCatcher !== null && keyCatcher.windowActive
  onHasKeyboardChanged: if (!hasKeyboard) vpn.autoConnectPlace = ""
  // The tab the next open shows (the openView call), or "" for the usual one.
  property string openOn: ""

  readonly property color foreground: bar ? bar.foreground : Commons.Color.foreground
  readonly property color urgent: bar ? bar.urgent : Commons.Color.urgent
  readonly property color accent: Commons.Color.accent
  readonly property color dim: Qt.darker(foreground, 1.55)
  readonly property color label: Qt.darker(foreground, 1.5)
  readonly property string fontFamily: bar ? bar.fontFamily : Style.font.family
  readonly property color selectedFill: bar ? Style.selectedFillFor(bar.foreground, Commons.Color.accent) : "transparent"

  // Text first: every save gives both lists anew, and the one that says the same must
  // not change the rows a second time, which loses the cursor after a Delete (takenKey).
  readonly property string favoriteText: Catalog.currentKeys(arrayOf(setting("favorites", [])), vpn.catalog).join("\n")
  readonly property string recentText: Catalog.currentKeys(arrayOf(setting("recent", [])), vpn.catalog).join("\n")
  readonly property var favorites: favoriteText === "" ? [] : favoriteText.split("\n")
  readonly property var recents: recentText === "" ? [] : recentText.split("\n")
  readonly property string lastTargetKey: String(setting("lastTarget", "r"))
  // The pause length picked last, lit when Pause opens the lengths; 5m at first.
  readonly property string pauseLast: Cli.PAUSES.indexOf(String(setting("pauseLast", ""))) !== -1 ? String(setting("pauseLast", "")) : Cli.PAUSES[0]

  readonly property string setupHelp: Labels.setupHelp(vpn, tr)
  readonly property string noAnswerHelp: Labels.noAnswerHelp(vpn, tr)
  // The normal panel: NordVPN answers and the user is signed in.
  readonly property bool ready: screen === "main"
  // The catalog with the countries named and sorted in the UI language.
  readonly property var catalog: Catalog.localize(vpn.catalog, function(c) { return Labels.countryName(c.code, c.name, root.tr) })
  // The server groups of the protocol in use, each with its places.
  readonly property var groups: Servers.withPlaces(vpn.groups, vpn.servers, catalog, vpn.protocol)
  // What the list of servers knows of one, by its name, and those a query means.
  function serverOf(name) { return Servers.server(vpn.servers, name, vpn.protocol) }
  function serversFor(query) { return Servers.find(vpn.servers, catalog, query, vpn.protocol, openGroup) }
  readonly property var favRows: Rows.favoriteRows(catalog, groups, serverOf, favorites)
  readonly property bool hasPlaces: favRows.length > 0 || Rows.recentRows(catalog, groups, serverOf, recents, favorites).length > 0
  // Saved places need the full catalog: a names-only list (no API, no cache)
  // has no codes, so the Favorites tab says the list is missing instead.
  readonly property bool placesWaiting: !vpn.catalogFromApi && favorites.concat(recents).some(function(k) { return /^([cpst]|g:[^:]+):/.test(String(k)) })
  // A query searches over every tab and hides the tabs.
  readonly property bool searching: query.trim() !== ""
  // The content is a list of `rows`: every tab but Settings, a search, or the
  // places for auto-connect.
  readonly property bool listView: searching || picking || view !== "settings"
  // `id` says which list it is: another tab or query is another list, a new
  // catalog or other server groups are not.
  readonly property var listing: ({
    id: searching ? "search " + query : picking ? "auto-connect" : view,
    rows: picking ? Rows.autoConnectRows(catalog, groups, openPath, query, vpn.layoutKeys)
      : searching ? Rows.searchRows(catalog, groups, serversFor, query, favorites, openPath, vpn.layoutKeys, view === "specialty", openGroup)
      : view === "favorites" ? Rows.favoritesTab(catalog, groups, serverOf, favorites, recents, openPath)
      : view === "specialty" ? Rows.specialtyRows(groups, favorites, openPath)
      : view === "locations" ? Rows.locationRows(catalog, favorites, openPath) : []
  })
  readonly property var rows: listing.rows
  // A query that finds nothing may be typed on the wrong layout: read them.
  readonly property bool searchMissed: searching && rows.length === 0
  onSearchMissedChanged: if (searchMissed) vpn.readLayouts()
  // Why a search has found nothing. It must not deny what exists: a list can be
  // missing, and another protocol can have the server group or the server.
  function searchNone() {
    if (!vpn.catalogFromApi || (!picking && vpn.servers.length === 0 && Servers.numbered(query)))
      return strings.t(vpn.catalogLoading || vpn.serversLoading ? "catalog.loading" : "catalog.empty")
    var lost = Servers.withPlaces(Catalog.lostGroups(vpn.protocol), vpn.servers, catalog, vpn.protocol === "nordwhisper" ? "nordlynx" : "nordwhisper")
    var found = Rows.searchRows(catalog, lost, function(q) { return picking ? [] : Servers.find(vpn.servers, catalog, q, "") }, query, [], "", vpn.layoutKeys, false)
    var first = found[Rows.firstSelectable(found)]
    return first && Cli.PROTOCOLS.indexOf(vpn.protocol) !== -1 ? Labels.notWith(first.target, vpn.protocol, tr) : strings.t(picking ? "search.nonePlaces" : "search.none")
  }
  // Of the page alone: every settings read makes new values, and the rows must
  // not be built again each second.
  readonly property var settingRowIds: Settings.rows(settingsPage)
  // And the entries of the page's list, built again only when NordVPN has
  // another list. They are rows of their own, so a half-typed field stays.
  readonly property string entryText: Settings.entries(settingsPage, vpn.vpnSettings).join("\n")
  readonly property var entryIds: entryText === "" ? [] : entryText.split("\n")
  readonly property var settingIds: settingRowIds.concat(entryIds)
  onSettingIdsChanged: fitSettings()

  // Custom DNS is on with servers of the user's own, and the allowlist with
  // entries. NordVPN knows no more, so on with none is only here, as in its
  // app: it opens the field for the first one, until the page closes (or for
  // DNS, until Real-time protection goes on).
  property bool listWanted: false
  readonly property bool customDns: vpn.vpnSettings.dns.length > 0 || (listWanted && settingsPage === "dns" && !protection)
  readonly property bool allowlistOn: vpn.vpnSettings.allowedPorts.length > 0 || vpn.vpnSettings.allowedSubnets.length > 0 || (listWanted && settingsPage === "allowlist")
  readonly property bool protection: vpn.vpnSettings.protection
  onProtectionChanged: if (protection && settingsPage === "dns") listWanted = false
  onCustomDnsChanged: if (customDns && listWanted) Qt.callLater(function() {
    if (root.settingsPage === "dns" && root.customDns && !root.question && root.entryText === "") root.editSetting("dns-add")
  })
  onAllowlistOnChanged: if (allowlistOn && listWanted) Qt.callLater(function() {
    if (root.settingsPage === "allowlist" && root.allowlistOn && !root.question && root.entryText === "") root.editSetting("allowlist-port")
  })
  // The protocols for the next port of the allowlist, one of Cli.PORT_PROTOCOLS.
  property string portProtocols: Cli.PORT_PROTOCOLS[0]
  // The place NordVPN has just saved for auto-connect: its names, the whole one
  // first (Labels.targetNames), or none while nobody knows it. Each can start with
  // the name or the icon of a server group, which are read from the left.
  readonly property var autoConnectTarget: located(Catalog.targetFromKey(vpn.autoConnectPlace, vpn.catalog))
  readonly property var autoConnectNames: autoConnectTarget ? Labels.targetNames(autoConnectTarget, tr).map(function(name) { return (I18n.rightToLeft ? "\u200F" : "") + name }) : []
  readonly property var protocols: Labels.protocols(tr)
  // While connected the one the VPN runs on, which a protocol set elsewhere
  // does not change before the next connect; else the setting.
  readonly property string protocolName: Labels.protocolName(vpn.connected && vpn.status.protocol !== "" ? vpn.status.protocol : vpn.vpnSettings.protocol)
  readonly property var pauseOptions: Labels.pauseOptions(tr)
  readonly property var tabOptions: Labels.tabs(tr)
  readonly property var areas: Cursor.areas(vpn, searching, deeper)
  // The screen on show: setup, waiting, consent, signin, or main (the normal panel).
  // Not from `areas`: a change of screen closes the places for auto-connect,
  // and that changes them.
  readonly property string screen: Cursor.areas(vpn)[0]
  // The sign-in screen's items, top to bottom (Cursor.signinItems). When
  // Kill Switch changes, the cursor goes back to where it starts, or to the
  // paste field while it has text; every settings read makes a new list, and
  // that must not move it.
  readonly property var signinItems: Cursor.signinItems(vpn)
  readonly property bool signinKillSwitch: vpn.killSwitch
  onSigninKillSwitchChanged: {
    var items = Cursor.signinItems(vpn)
    signinIndex = pasteField && pasteField.text !== "" ? items.indexOf("paste") : Cursor.signinStart(items)
  }

  readonly property var lastTarget: Catalog.targetFromKey(lastTargetKey, vpn.catalog) || { kind: "recommended" }
  // Where Reconnect and Resume now go, and the reconnect for a new protocol:
  // the way the connection was made, or its server group and the place it is or
  // was in (the status names none while paused), or the last place.
  readonly property var resumeTarget: Catalog.wayInTarget(vpn) || Catalog.reconnectTarget(root.lastTarget, vpn.lastConnected, vpn.catalog, vpn.apiServer) || root.lastTarget
  readonly property var pendingTarget: vpn.pendingKey !== "" ? located(Catalog.targetFromKey(vpn.pendingKey, vpn.catalog)) : null
  // A server's name does not say its city, which the map draws the way to.
  // Nor does a place in Double VPN say its entry, when it has only one.
  function located(t) {
    var known = t && t.kind === "server" ? serverOf(t.server) : null
    if (known) return Object.assign({}, t, { city: known.city })
    var entry = t && t.kind === "group" && t.name ? Rows.onlyEntry(groups, t) : null
    return entry ? Object.assign({}, t, { entryCode: entry.code, entryName: entry.name }) : t
  }

  // One layout in every state: only the words, glyphs and values change.
  readonly property var heroLine: ready ? Labels.heroLine(vpn, pendingTarget, tr) : { lead: "", text: Labels.stateText(vpn, tr) }
  // Over the map on the normal panel only; the other screens show their errors in place.
  readonly property var notice: ready ? Labels.notice(vpn, tr) : null
  function closeNotice() { vpn[notice.of] = notice.of === "lastError" ? "" : false }
  // NordVPN's page for the error, linked under it, or null.
  readonly property var errorPage: notice ? notice.page : null
  onErrorPageChanged: {
    // A hover held on the link goes with it (pointAt).
    if (!errorPage && heldPoint && heldPoint.indexes && heldPoint.indexes.mainIndex === Cursor.PAGE) heldPoint = null
    fitCursor()
  }
  readonly property var stateActions: Labels.mainActions(vpn, false)
  readonly property string firstStateAction: stateActions[0] || ""
  readonly property var mainActions: pauseOpen ? Cli.PAUSES : stateActions
  readonly property var mainCaptions: Labels.mainCaptions(vpn, pauseOpen, tr, located(resumeTarget))
  readonly property string mainCaption: mainCaptions[0]
  readonly property var stats: Labels.stats(vpn, tr)
  readonly property string barGlyph: Labels.barGlyph(vpn)
  readonly property bool urgentState: Labels.urgent(vpn)
  readonly property string tooltip: Labels.tooltip(vpn, tr) + (vpn.updateVersion !== "" ? "\n" + tr.t("update.toastTitle", vpn.updateVersion) : "")
    + (vpn.restartVersion !== "" ? "\n" + tr.t("update.installedTip", vpn.restartVersion) : "")

  function arrayOf(value) { return value instanceof Array ? value : [] }

  // The marked row: the connection, and among the places for auto-connect the
  // one just set. The connection is not marked there: it would read as the
  // place that is saved.
  function rowIsCurrent(row) {
    return picking ? !!row && row.key !== undefined && row.key === vpn.autoConnectPlace : Rows.isCurrent(row, vpn)
  }

  function saveSettings(patch) {
    if (!root.bar || !root.bar.shell || typeof root.bar.shell.updateEntryInline !== "function") return
    var entry = { id: root.moduleName }
    for (var key in settings) if (key !== "id") entry[key] = settings[key]
    for (var p in patch) entry[p] = patch[p]
    root.bar.shell.updateEntryInline(root.moduleName, entry)
  }

  function toggleFavorite(key) {
    if (!key || key === "r" || picking) return
    keepListScroll()
    takenKey = key
    saveSettings({ favorites: Rows.toggleKey(favorites, key) })
  }

  // Takes a place out of the Favorites tab: a favorite is unstarred, a
  // recent place dropped.
  function removePlace(list, key) {
    if (!key) return
    keepListScroll()
    if (list === "favorites") toggleFavorite(key)
    else {
      takenKey = key
      saveSettings({ recent: recents.filter(function(k) { return k !== key }) })
    }
  }

  // A press on a place always connects to it, as in NordVPN's app: on the
  // current one too, which takes another server there. While it connects the
  // places are off, as NordVPN takes no second connect. Among the places for
  // auto-connect a press saves the place and leaves the VPN alone, also while
  // it connects; they are off until the last one is saved.
  readonly property bool placesOff: picking ? vpn.saving("autoconnect") : vpn.connecting
  function chooseRow(row) {
    if (!row || !row.target || placesOff) return
    if (picking) vpn.setAutoConnect(row.target)
    else vpn.connectTo(row.target)
  }

  // Quick connect, the button and every other connect with no place, as in
  // NordVPN's app and tray: NordVPN picks the server. In a pause it is Resume
  // now, so the VPN goes back to where it goes by itself when the time is up.
  function quickConnect() {
    return vpn.paused ? reconnect() : vpn.connectTo({ kind: "recommended" })
  }

  // Reconnect and Resume now.
  function reconnect() {
    if (vpn.connecting) return false
    if (!lostWith(vpn.vpnSettings.protocol)) return vpn.connectTo(root.resumeTarget)
    // The protocol was changed elsewhere and does not have the group or the
    // server: NordVPN would refuse the connect, and that also ends a pause. So
    // it asks first, in the panel.
    open()
    askProtocol(vpn.vpnSettings.protocol)
    return true
  }

  // What a protocol does not have of the place that Reconnect and Resume now go
  // to: its server group, or the one server, with the place to go to in its
  // stead. Null when it has all of it. NordVPN is asked for a server that the
  // list does not know.
  //   { name, server, instead }
  function lostWith(protocol) {
    var t = root.resumeTarget
    var group = Catalog.groupLostWith(protocol, t)
    if (group !== "") return { name: Catalog.groupLabel(group), server: false, instead: vpn.lastConnected ? Catalog.statusPlace(vpn.lastConnected, vpn.catalog) : Catalog.placeOf(t) }
    var known = t.kind === "server" ? Servers.server(vpn.servers, t.server, protocol) : null
    if (!known || known.works) return null
    var city = { kind: "city", code: t.code, name: t.name, city: known.city }
    return { name: Labels.targetLabel(t, tr), server: true, instead: t.group ? Catalog.inGroup(t.group, city) : city }
  }

  // The bar icon's right click and the IPC call: off when on, else Quick
  // connect. While nobody knows which, it only asks NordVPN again.
  function powerToggle() {
    if (vpn.connectionState === "unknown") vpn.refresh()
    else if (vpn.connected || vpn.connecting) vpn.disconnect()
    else quickConnect()
  }

  // A press on a button under the map, by the pointer or by Enter. Other buttons
  // stand there right after it, so the second click of a double click and a second
  // Enter press none of them: it cancelled the connect, or made a pause a disconnect.
  function pressMain(id, byEnter) {
    if (byEnter ? enterSwap.running : secondClick()) return
    runMain(id)
    if (byEnter) enterSwap.restart()
    else clickSwapped()
  }

  // A button under the map (Labels.mainActions).
  function runMain(id) {
    if (Cli.PAUSES.indexOf(id) !== -1) {
      pauseOpen = false
      saveSettings({ pauseLast: id })
      vpn.pause(id)
    } else if (id === "pause") pauseOpen = true
    else if (id === "quick") quickConnect()
    else if (id === "reconnect" || id === "resume") reconnect()
    else if (id === "cancel") vpn.cancel()
    else vpn.disconnect()
  }
  onPauseOpenChanged: {
    // Other buttons come under a pointer that rests on the one just pressed.
    keyMoved()
    if (pauseOpen) mainIndex = Math.max(0, Cli.PAUSES.indexOf(pauseLast))
    else if (firstStateAction === "reconnect") mainIndex = stateActions.indexOf("pause")
  }
  // Each set of VPN buttons starts with a different action.
  onFirstStateActionChanged: {
    pauseOpen = false
    // Disconnect can come under a pointer that rests, and must not take the cursor.
    if (hot("main")) listChanged(function() { return true })
    fitCursor(true)
  }

  // Is the control of this row of Settings off (Settings.js)?
  function settingOff(id) { return Settings.off(id, vpn, { dns: customDns, allowlist: allowlistOn }) }

  // A press on a protocol. The VPN that is up or paused takes a new one only
  // with a reconnect, so that asks first; nothing is set before the yes. With
  // post-quantum encryption on NordVPN refuses every other one, so there is
  // nothing to ask, unless it is being turned off right now.
  function pickProtocol(value) {
    if (settingOff("protocol") || value === vpn.vpnSettings.protocol) return
    var refused = vpn.vpnSettings.postQuantum && !vpn.saving("post-quantum")
    if ((vpn.connected || vpn.paused) && !refused) askProtocol(value)
    else vpn.setProtocol(value)
  }

  // Opens a question, in place of the one that is open. The keyboard is its
  // own until it ends, and then goes back where it was, or to the field of the
  // row `next.field`.
  function ask(next) {
    endQuestion()
    askedInField = next.field || (settingsFlick && !listView ? settingsFlick.typedIn() : "")
    askedInSearch = listView || (searchField !== null && searchField.focus)
    question = next
    // Null before the first open (reconnect).
    if (pointer) clickSwapped()
  }
  function endQuestion() { question = null }
  readonly property bool questionStands: !question || !question.stands || question.stands()
  // Later, since a binding that reads `question` has just changed.
  onQuestionStandsChanged: if (!questionStands) Qt.callLater(function() { if (!root.questionStands) root.endQuestion() })

  // Kill Switch stays on after a sign-out and after the defaults, and both
  // drop the VPN: the computer is offline until the next connect. With no VPN
  // up they drop nothing, so the question does not say it (NordVPN's app does
  // the same for the defaults).
  function askSignOut() {
    ask({
      text: function() { return strings.t((vpn.connected ? "account.signOutConfirm" : "account.signOutConfirmOff") + (vpn.vpnSettings.killSwitch ? "KillSwitch" : "")) },
      button: "account.signOut",
      yes: function() { vpn.logout() }
    })
  }
  function askDefaults() {
    ask({
      text: function() {
        return strings.t(!vpn.connected ? "defaults.confirmOff" : "defaults.confirm" + (vpn.vpnSettings.killSwitch ? "KillSwitch" : ""))
          + (vpn.vpnSettings.dns.length > 0 ? "\n\n" + strings.t("defaults.dns") : "")
          + (vpn.vpnSettings.allowedPorts.length + vpn.vpnSettings.allowedSubnets.length > 0 ? "\n\n" + strings.t("defaults.allowlist") : "")
      },
      button: "defaults.restore",
      yes: function() { vpn.restoreDefaults() }
    })
  }
  // A switch that deletes something of the user's (Cli.deletesOwn).
  function askSwitch(id) {
    ask({
      text: function() { return strings.t("setting." + id + ".confirm") },
      button: "setting." + id + ".confirmYes",
      stands: function() { return Cli.deletesOwn(vpn.vpnSettings, id) },
      yes: function() { vpn.setOption(id, true) }
    })
  }
  // Custom DNS off deletes the servers, and on it turns Real-time protection
  // off. NordVPN's app asks before both.
  function askDnsOff() {
    ask({
      text: function() { return strings.t("setting.dns-use.confirmOff") },
      button: "setting.protection.confirmYes",
      stands: function() { return vpn.vpnSettings.dns.length > 0 },
      yes: function() {
        listWanted = false
        vpn.changeList("dns", { clear: true })
      }
    })
  }
  function askDnsOn() {
    ask({
      text: function() { return strings.t("setting.dns-use.confirmOn") },
      button: "setting.lan-discovery.confirmYes",
      stands: function() { return protection },
      yes: function() {
        listWanted = true
        vpn.setOption("protection", false)
      }
    })
  }
  function switchDns() {
    if (vpn.vpnSettings.dns.length > 0) askDnsOff()
    else if (customDns) listWanted = false
    else if (protection) askDnsOn()
    else listWanted = true
  }
  // The allowlist off deletes everything on it; NordVPN's app asks before.
  function switchAllowlist() {
    function filled() { return vpn.vpnSettings.allowedPorts.length + vpn.vpnSettings.allowedSubnets.length > 0 }
    if (!filled()) {
      listWanted = !listWanted
      return
    }
    ask({
      text: function() { return strings.t("setting.allowlist-use.confirmOff") },
      button: "setting.protection.confirmYes",
      stands: filled,
      yes: function() {
        listWanted = false
        vpn.changeList("allowlist", { clear: true })
      }
    })
  }
  // One more subnet of the allowlist. NordVPN refuses a private one while LAN
  // discovery is on, and its app then offers to turn that off and no more. A
  // subnet deletes those inside it: the app asks before, and so does the panel.
  // It asks before a very large one too, which takes much of the internet out
  // of the VPN and Kill Switch; NordVPN only warns when it is on the list.
  // After a yes and a Cancel the keyboard is in the field with the text.
  function addSubnet(value) {
    if (vpn.vpnSettings.lanDiscovery && Cli.isPrivateSubnet(value)) {
      ask({
        field: "allowlist-subnet",
        text: function() { return strings.t("setting.allowlist-subnet.confirmPrivate") },
        button: "setting.protection.confirmYes",
        stands: function() { return vpn.vpnSettings.lanDiscovery },
        yes: function() { vpn.setOption("lan-discovery", false) }
      })
      return
    }
    function covered() { return Cli.coveredSubnets(value, vpn.vpnSettings.allowedSubnets) }
    var told = covered(), large = Cli.largeRange(value)
    if (told.length === 0 && large === "") {
      vpn.changeList("allowlist", { kind: "subnet", add: value })
      return
    }
    ask({
      field: "allowlist-subnet",
      // Many of them would leave no room for the buttons.
      text: function() {
        told = covered()
        // Isolated left to right, for a language that is read from the right.
        return (large === "" ? [] : ["\u2066" + large + "\u2069", strings.t("setting.allowlist-subnet.confirmLarge")])
          .concat(told.length === 0 ? [] : [strings.t("setting.allowlist-subnet.confirmOverlap"), Labels.some(told, 6)]).join("\n\n")
      },
      button: large === "" ? "setting.allowlist-subnet.confirmYes" : "setting.dns-add.add",
      stands: function() { return large !== "" || covered().length > 0 },
      yes: function() { vpn.changeList("allowlist", { kind: "subnet", add: value, told: told }) }
    })
  }
  // Deletes an entry of a list. The row under it comes in its place, so the
  // cursor goes (fitSettings), and so does the second click of a double click.
  function removeEntry(entry) {
    if (entry.list === "dns") vpn.changeList("dns", { remove: entry.value })
    else vpn.changeList("allowlist", { kind: entry.list, remove: entry.value })
  }

  // A protocol with the VPN up or paused, or the one that is set already, when
  // it does not have the server group or the server of the connection
  // (reconnect). The yes goes to the same place, without what is lost.
  // While a connect from elsewhere runs NordVPN takes no other, so the
  // question waits for its end and says so. It ends with the VPN, and when the
  // protocol or the connection it asks about is another one.
  function askProtocol(value) {
    var set = vpn.vpnSettings.protocol
    ask({
      text: function() { return vpn.connecting ? strings.t("state.connecting") : Labels.protocolQuestion(value, lostWith(value), root.tr) },
      button: "protocol.reconnect",
      waits: function() { return vpn.connecting },
      stands: function() {
        if (vpn.vpnSettings.protocol !== set) return false
        return vpn.connecting || ((vpn.connected || vpn.paused) && (value !== set || lostWith(value) !== null))
      },
      yes: function() {
        var lost = lostWith(value)
        var target = lost ? lost.instead : root.resumeTarget
        if (value === set) vpn.connectTo(target)
        else vpn.setProtocol(value, target)
      }
    })
  }

  function activateSetting(id) {
    // Before settingOff: the next text can be typed while the last is saved.
    if (Settings.kind(id) === "field") {
      settingsFlick.edit(settingIds.indexOf(id))
      return
    }
    if (settingOff(id) || Settings.kind(id) === "info") return
    if (id === "protocol") pickProtocol(protocols[protocolIndex].value)
    else if (Settings.entry(id)) removeEntry(Settings.entry(id))
    else if (id === "dns-use") switchDns()
    else if (id === "allowlist-use") switchAllowlist()
    else if (id === "account") askSignOut()
    else if (id === "plan") openPage(vpn.subscriptionsUrl)
    else if (vpn.legalUrls[id]) openPage(vpn.legalUrls[id])
    else if (id === "defaults") askDefaults()
    else if (Settings.kind(id) === "opens") {
      settingsTops[settingsPage] = settingsFlick.contentY
      settingsPage = id
    }
    // On gives no place, as the switch in NordVPN's app: the fastest server.
    else if (id === "autoconnect" && !Cli.optionOn(vpn.vpnSettings, id)) vpn.setAutoConnect({ kind: "recommended" })
    else if (Cli.deletesOwn(vpn.vpnSettings, id)) askSwitch(id)
    else vpn.setOption(id, !Cli.optionOn(vpn.vpnSettings, id))
  }

  // Alt with 1 to 4 opens a tab from everywhere, also from the search field, where
  // a digit is typed, and out of a search. A keyboard can give another sign than
  // the digit there (the French one does), so the place of the key counts too: 10
  // to 13. As after a press on a tab, no row has the cursor.
  function tabKey(event) {
    if ((event.modifiers & ~Qt.KeypadModifier) !== Qt.AltModifier || !ready || question) return false
    var at = event.key >= Qt.Key_1 && event.key <= Qt.Key_9 ? event.key - Qt.Key_1 : event.nativeScanCode - 10
    if (at < 0 || at >= tabOptions.length) return false
    area = "content"
    settingIndex = 0
    setView(tabOptions[at].value)
    cursorActive = false
    return true
  }

  function setView(next) {
    if (searching) query = ""
    keyMoved()
    if (view === next && settingsPage === "") {
      if (ready && !listView && !question && keyCatcher) keyCatcher.forceActiveFocus()
      return
    }
    endQuestion()
    if (settingsPage !== "") {
      settingsTops = {}
      settingsPage = ""
      // An Enter meant for what was open must press no row of the tab.
      cursorActive = false
    }
    view = next
    // Each tab starts at its first row with nothing open: a group of 150
    // countries that is a favorite too would fill Favorites.
    openPath = ""
    tabPath = ""
    if (listView) Qt.callLater(focusSearch)
    else if (keyCatcher) keyCatcher.forceActiveFocus()
  }

  // Esc closes the pause lengths first, then what stands over the map, then goes
  // one level back, then closes the panel. Without an answer from NordVPN no level
  // shows, so it closes at once.
  function stepOut() {
    if (pauseOpen) pauseOpen = false
    else if (notice) closeNotice()
    else if (!ready || !goBack()) close()
  }

  // One level back, to the page with the row of this one. False on a tab,
  // where there is none.
  function goBack() {
    if (settingsPage === "") return false
    settingsPage = Settings.pageOf(settingsPage)
    return true
  }

  // A page opens at its first row with no cursor, so a second Enter presses
  // nothing on it. Back on the page before, the cursor is on the row it left by,
  // and the page is scrolled as it was.
  // `settingIds` and `picking` are not read here: they may not have caught up yet.
  onSettingsPageChanged: {
    // The first result of a search for a place to save would be one to connect to.
    query = ""
    openPath = ""
    lostField = ""
    listWanted = false
    portProtocols = Cli.PORT_PROTOCOLS[0]
    var left = Settings.rows(settingsPage).indexOf(settingsPageBefore)
    settingsPageBefore = settingsPage
    keyMoved()
    area = "content"
    settingIndex = Math.max(0, left)
    cursorActive = left !== -1
    if (settingsFlick) settingsFlick.contentY = left === -1 ? 0 : settingsTops[settingsPage] || 0
    scrollSettingIntoView(settingIndex)
    if (settingsPage === "autoconnect-place") {
      if (locationList) locationList.positionViewAtBeginning()
      focusSearch()
    } else if (!question && keyCatcher) keyCatcher.forceActiveFocus()
  }

  // Puts the keyboard into the field of a row, and the cursor on the row.
  function editSetting(id) {
    keyMoved()
    area = "content"
    settingIndex = settingIds.indexOf(id)
    cursorActive = true
    scrollSettingIntoView(settingIndex)
    settingsFlick.edit(settingIndex)
  }

  // A field that lost the keyboard gets it back once it can be typed in.
  function giveBack() {
    if (lostField === "" || question || !ready || listView || view !== "settings" || !keyCatcher || !keyCatcher.activeFocus) return
    if (fieldOff(lostField)) return
    var id = lostField
    lostField = ""
    editSetting(id)
  }
  function fieldOff(id) {
    var row = settingsFlick.rowAt(settingIds.indexOf(id))
    return !row || !row.controlItem || row.controlItem.off
  }

  // A letter, a digit or a sign is no command anywhere: what is typed starts a
  // search. Not on a page of Settings, where it may be meant for a field, and an
  // Enter after it would connect to what the search finds. "/" only goes to the
  // search. True when the key is used up: the shell's key catcher has keys of
  // its own among the letters (h, j, k, l and x).
  function typeKey(event) {
    // Below "!" are Enter, Esc, Space and the letters with Ctrl.
    if (event.text < "!" || event.text === "\u007f") return false
    if (ready && (listView || settingsPage === "") && !(event.modifiers & (Qt.AltModifier | Qt.ControlModifier | Qt.MetaModifier))) {
      focusSearch()
      if (event.text !== "/") searchField.text += event.text
    }
    return true
  }

  // The list on a page of Settings has changed under the cursor: it stays on
  // its row, and goes with it. Enter must delete no other entry.
  property var fittedSettings: ({ page: "", ids: [] })
  function fitSettings() {
    if (!settingIds) return
    var before = fittedSettings
    fittedSettings = { page: settingsPage, ids: settingIds }
    if (before.page !== settingsPage) return
    // A row that comes under a resting pointer does not get the cursor.
    listChanged(function(at) { return settingIds[at.settingIndex] === before.ids[at.settingIndex] })
    var at = settingIds.indexOf(before.ids[settingIndex])
    if (at < 0 && area === "content" && view === "settings" && !listView) cursorActive = false
    settingIndex = at < 0 ? Math.max(0, Math.min(settingIndex, settingIds.length - 1)) : at
  }

  function focusSearch() {
    if (!question && searchField && searchField.visible) searchField.forceActiveFocus()
  }

  // Empties the search. Settings has the keyboard again then: its keys are not
  // those of the field.
  function endSearch() {
    searchField.text = ""
    if (listView) focusSearch()
    else keyCatcher.forceActiveFocus()
  }

  // The chevron of a row.
  function toggleExpand(row) {
    keepListScroll(row.path)
    openPath = row.expanded ? Rows.parentPath(row.path) : row.path
  }

  // A new array of rows (a country opened or closed, a star, a new catalog)
  // resets the list to its top. This puts it back where it was. The row with this
  // path stays where it is on the screen when a row over it closes, and comes
  // back into sight when it closes itself, far down in its rows.
  property var keptScroll: null
  function keepListScroll(path) {
    // New rows can come in the moment of a press on a chevron: its row stays.
    if (!locationList || (keptScroll && (keptScroll.path || !path))) return
    var y = keptScroll ? keptScroll.y : locationList.contentY - locationList.originY
    // From its top the list is at the top again by itself.
    if (y <= 0 && !path) return
    keptScroll = { y: y, path: path || "", index: indexOfPath(path) }
    Qt.callLater(restoreListScroll)
  }
  function restoreListScroll() {
    var list = locationList, kept = keptScroll
    keptScroll = null
    if (!list || !kept) return
    var index = indexOfPath(kept.path)
    var y = kept.y + (index < 0 || kept.index < 0 ? 0 : (index - kept.index) * list.slot)
    list.contentY = list.originY + Math.max(0, Math.min(y, list.contentHeight - list.height))
    list.showRow(index)
  }
  function indexOfPath(path) {
    return path ? rows.findIndex(function(r) { return r.path === path }) : -1
  }

  // --- keyboard cursor ---------------------------------------------------

  function hot(name, index) {
    return cursorActive && area === name && (index === undefined || index === true)
  }

  // Mouse over an item puts the cursor on it: pointAt("main", { mainIndex: 1 }).
  // A new tab or a scroll puts other items under a pointer that did not
  // move, and Qt sends them a hover: that must not pull the cursor off the
  // place the keys put it. Such a hover is held until the pointer moves.
  function pointAt(name, indexes) {
    if (pointerStill()) { heldPoint = { name: name, indexes: indexes }; return }
    heldPoint = null
    pointed = true
    cursorActive = true
    area = name
    for (var k in indexes) root[k] = indexes[k]
  }

  function pointerStill() {
    if (!pointer) return false
    if (pointerUnseen) {
      if (pointer.hovered) {
        keyPointer = pointer.point.scenePosition
        pointerUnseen = false
      }
      return true
    }
    if (!pointer.hovered) return false
    var p = pointer.point.scenePosition
    return p.x === keyPointer.x && p.y === keyPointer.y
  }

  // The item under the pointer gets the hover before the panel's pointer
  // watch does, so a real move applies the hover held a moment ago.
  function pointerMoved() {
    if (heldPoint && !pointerStill()) pointAt(heldPoint.name, heldPoint.indexes)
  }

  function keyMoved() {
    keyPointer = pointer && pointer.hovered ? pointer.point.scenePosition : Qt.point(-1, -1)
    heldPoint = null
  }

  // The rows have changed under a pointer that may rest there. A held hover stays
  // while its row is still the same one (`isSame`): Qt sends no second hover to an
  // item that was not built again, as with an equal list.
  function listChanged(isSame) {
    var held = heldPoint
    keyMoved()
    if (held && (held.name !== "content" || isSame(held.indexes))) heldPoint = held
  }

  function cursorState() {
    return { active: cursorActive, area: area, view: view, mainIndex: mainIndex, locIndex: locIndex,
      settingIndex: settingIndex, protocolIndex: protocolIndex, consentIndex: consentIndex, signinIndex: signinIndex, openPath: openPath }
  }

  function cursorPage() {
    return { areas: areas, tabs: tabOptions.map(function(o) { return o.value }), main: mainActions, list: listView,
      rows: rows, settingIds: settingIds,
      protocolCount: protocols.length, currentProtocol: Labels.protocolIndex(vpn.vpnSettings.protocol), signin: signinItems,
      pasteText: !!pasteField && pasteField.text !== "", errorPage: errorPage !== null }
  }

  // Takes a cursor from Cursor.js, then scrolls to it.
  function applyCursor(c) {
    keyMoved()
    enterSwap.stop()
    pointed = false
    var areaChanged = c.area !== area
    cursorActive = c.active
    area = c.area
    mainIndex = c.mainIndex
    settingIndex = c.settingIndex
    protocolIndex = c.protocolIndex
    consentIndex = c.consentIndex
    signinIndex = c.signinIndex
    // Before openPath: it is a row of the list as it is now, and the cursor
    // stays on it when that changes (fitCursor).
    locIndex = c.locIndex
    if (c.openPath !== openPath) keepListScroll(rows[locIndex].path)
    openPath = c.openPath
    if (c.view !== view) setView(c.view)
    // In the content at every key: a query and the pointer go there with no scroll.
    if (areaChanged || area === "content") scrollAreaIntoView()
    if (area === "content") scrollToCursor()
  }

  function moveCursor(dx, dy) {
    lostField = ""
    // Left and right on the row of a port choose its protocols, as they do on
    // the row of the VPN's protocol.
    if (dx !== 0 && hot("content") && view === "settings" && !listView && settingIds[settingIndex] === "allowlist-port") {
      if (settingOff("allowlist-port")) return
      keyMoved()
      var at = Cli.PORT_PROTOCOLS.indexOf(portProtocols) + dx
      portProtocols = Cli.PORT_PROTOCOLS[Math.max(0, Math.min(at, Cli.PORT_PROTOCOLS.length - 1))]
      return
    }
    applyCursor(Cursor.move(cursorState(), cursorPage(), dx, dy))
  }

  // A key that presses or deletes, held down: every press after the first is the
  // keyboard's, not the user's.
  function heldKey(event) {
    return event.isAutoRepeat && [Qt.Key_Return, Qt.Key_Enter, Qt.Key_Space, Qt.Key_Delete].indexOf(event.key) !== -1
  }

  function activateCursor() {
    var a = Cursor.activate(cursorState(), cursorPage())
    if (!a) return
    if (a.action === "setup") setup()
    else if (a.action === "login") vpn.signInBrowser()
    else if (a.action === "killSwitchOff") vpn.setKillSwitchAtSignIn(false)
    else if (a.action === "killSwitchOn") vpn.setKillSwitchAtSignIn(true)
    else if (a.action === "paste") submitPaste()
    else if (a.action === "tokens") openPage(vpn.tokensUrl)
    else if (a.action === "consentDeny") vpn.setOption("analytics", false)
    else if (a.action === "consentAllow") vpn.setOption("analytics", true)
    else if (a.action === "policy") openPage(vpn.privacyUrl)
    else if (a.action === "main") pressMain(a.id, true)
    else if (a.action === "errorPage") openPage(errorPage.url)
    else if (a.action === "back") goBack()
    else if (a.action === "choose") chooseRow(a.row)
    else if (a.action === "setting") activateSetting(a.id)
  }

  // The paste field's token goes to the client and leaves the
  // field at once; an empty field does nothing, and one sign-in at a time.
  function submitPaste() {
    if (!pasteField || pasteField.text === "" || vpn.signingIn) return
    var text = pasteField.text
    pasteField.text = ""
    vpn.signInWith(text)
  }

  // An open panel covers the browser and the terminal and keeps the keyboard,
  // so it closes for them, as the shell's own panels do.
  function openPage(url) {
    vpn.openPage(url)
    close()
  }
  function setup() {
    vpn.setup()
    close()
  }
  function update() {
    vpn.update()
    close()
  }

  // The paste field got text, or lost it: the cursor follows (Cursor.followPaste).
  function pasteChanged(hasText) {
    var c = Cursor.followPaste(cursorState(), cursorPage(), hasText)
    cursorActive = c.active
    signinIndex = c.signinIndex
  }

  function favoriteCursor() { toggleFavorite(Cursor.favoriteKey(cursorState(), cursorPage())) }

  // Up or Down in the search field.
  function searchStep(dy) {
    applyCursor(Cursor.searchStep(cursorState(), cursorPage(), dy))
  }

  // Delete on a place of the Favorites tab, or on an entry of a list in Settings.
  function removeCursor() {
    var at = Cursor.activate(cursorState(), cursorPage())
    if (at && at.action === "setting" && Settings.entry(at.id)) {
      activateSetting(at.id)
      return
    }
    var r = Cursor.removal(cursorState(), cursorPage())
    if (!r) return
    keyMoved()
    removePlace(r.list, r.key)
  }

  function scrollAreaIntoView() {
    if (!panelFlick) return
    var target = area === "main" ? -panelFlick.topMargin : (area === "content" ? panelFlick.contentHeight : null)
    if (target === null) return
    Qt.callLater(function() { if (panelFlick) panelFlick.contentY = Math.max(-panelFlick.topMargin, Math.min(target, panelFlick.contentHeight - panelFlick.height)) })
  }

  function scrollToCursor() {
    if (!listView) scrollSettingIntoView(settingIndex)
    else if (locIndex >= 0 && locIndex < rows.length) Qt.callLater(function() { if (locationList) locationList.showRow(locIndex) })
  }

  // Scrolls Settings just enough to show the whole row at the cursor.
  function scrollSettingIntoView(index) {
    Qt.callLater(function() {
      var list = settingsFlick
      var item = list ? list.rowAt(index) : null
      if (!item) return
      var y = item.mapToItem(list.contentItem, 0, 0).y
      if (y < list.contentY) list.contentY = y
      else if (y + item.height > list.contentY + list.height) list.contentY = y + item.height - list.height
    })
  }

  implicitWidth: button.implicitWidth
  implicitHeight: button.implicitHeight

  onOpenedChanged: {
    if (opened) {
      // A query or an open country must not survive the panel: reopening to
      // a filtered list looks like countries are missing. Not at the close: the
      // shell fades the panel out, and it would show other rows then.
      if (searchField) searchField.text = ""
      openPath = ""
      settingsPage = ""
      pauseOpen = false
      // The cursor starts on the main button of the state (Reconnect, Quick
      // connect, Resume now, Cancel); the keyboard stays in the search field,
      // so typing searches at once.
      cursorActive = true
      pointed = false
      heldPoint = null
      // The tab openView asked for, else Favorites while there is a favorite
      // or a recent place.
      view = openOn !== "" ? openOn : (hasPlaces ? "favorites" : "locations")
      openOn = ""
      enterScreen()
      vpn.refreshDetails()
      if (panelFlick) panelFlick.contentY = -panelFlick.topMargin
      if (locationList) locationList.positionViewAtBeginning()
      if (settingsFlick) settingsFlick.contentY = 0
    } else {
      // A token must not wait in a closed panel.
      if (pasteField) pasteField.text = ""
      endQuestion()
    }
  }

  onQueryChanged: {
    // A query set from outside (tools/look-panel.sh --set query=...) shows in the field.
    if (searchField && searchField.text !== query) searchField.text = query
    // A key has changed the list, so a resting pointer points at nothing in it.
    keyMoved()
    pointed = false
    lostField = ""
    if (locationList) locationList.positionViewAtBeginning()
    // The cursor waits for the rows of this query. Here they may not be there
    // yet, and then they call fitCursor again.
    area = "content"
    cursorActive = false
    fitted = null
    fitCursor()
  }
  // The list the cursor's row number is of (`id` as in `listing`).
  property var fitted: null
  // The place the user has just starred, unstarred or taken out of a list.
  property string takenKey: ""
  // After the page changes under the cursor. While the panel is being built,
  // one of these lists can change before the others have a value.
  function fitCursor(resetMain) {
    if (!areas || !rows || !mainActions) return
    var before = fitted && fitted.id === listing.id ? { rows: fitted.rows, taken: takenKey } : null
    // `query` too: `listing` may be from the moment before it changed.
    var newQuery = !before && query.trim() !== "" && listing.id === "search " + query
    var page = cursorPage()
    page.rows = listing.rows
    var c = Cursor.fit(cursorState(), page, resetMain, before, newQuery)
    var moved = listView && locIndex !== c.locIndex
    var rebuilt = !fitted || fitted.rows !== listing.rows
    fitted = { id: listing.id, rows: listing.rows }
    if (rebuilt) {
      takenKey = ""
      // The same list stays where it is, another one starts at its top. When rows
      // over the one with the cursor come or go, that one stays where it is on the
      // screen: a click must go to the lit row. A new recent place moves by itself.
      if (before) {
        keepListScroll()
        var lit = before.rows[locIndex]
        if (keptScroll && keptScroll.path === "" && moved && c.active && c.area === "content" && lit && lit.list !== "recent")
          keptScroll = { y: keptScroll.y, path: listing.rows[c.locIndex].path, index: locIndex }
      } else keptScroll = null
    }
    // A row that comes under a resting pointer does not get the cursor.
    if (rebuilt || (hot("content") && (moved || !c.active))) {
      listChanged(function(at) { return !!before && Rows.follow(listing.rows, before.rows, at.locIndex) === at.locIndex })
    }
    cursorActive = c.active
    area = c.area
    locIndex = c.locIndex
    mainIndex = c.mainIndex
    if (moved && hot("content")) scrollToCursor()
  }
  onRowsChanged: fitCursor()
  onAreasChanged: fitCursor()

  // At the open, and when the screen changes under an open panel (the
  // consent answered, a sign-in or sign-out, NordVPN silent, stopped or back): the
  // cursor on the first area's first item (Don't allow on the consent
  // step), and the keyboard where that screen takes it: the search field,
  // the sign-in's paste field (Ctrl+V works at once), or the panel.
  // KeyboardPanel applies focusTarget only at the open.
  function enterScreen() {
    if (screen !== "main" && settingsPage !== "" && settingsFlick && settingsFlick.typedIn() !== "") lostField = settingsFlick.typedIn()
    pointerUnseen = true
    area = screen
    // The places for auto-connect, a page of Settings and a search outlive a
    // moment without an answer. Enter is meant for them, not for the first button.
    if ((deeper || searching) && screen === "main") {
      area = "content"
      cursorActive = false
    }
    mainIndex = 0
    consentIndex = 0
    signinIndex = Cursor.signinStart(signinItems)
    Qt.callLater(function() {
      if (question) return
      if (listView && ready) focusSearch()
      else if (screen === "signin" && pasteField && pasteField.visible) pasteField.forceActiveFocus()
      else if (keyCatcher) {
        keyCatcher.forceActiveFocus()
        giveBack()
      }
    })
  }
  // An error and a question belong to the screen they were made on.
  onScreenChanged: if (opened) {
    vpn.lastError = ""
    endQuestion()
    if (screen === "consent" || screen === "signin") {
      query = ""
      settingsPage = ""
      // What has just closed took the cursor with it.
      cursorActive = true
    }
    enterScreen()
  }

  // Omarchy builds a panel for each monitor and runs one Service for all of
  // them (manifest.json). Its bar hands that one over; a bar from a third
  // party gets none from the shell.
  readonly property var sharedService: bar && bar.shell && typeof bar.shell.serviceFor === "function" ? bar.shell.serviceFor(ipcTarget) : null
  onSharedServiceChanged: if (sharedService) attachTo(sharedService)

  // This panel's own service rests until the bar is there and gives none.
  Service { id: ownService }
  // Not at once: a plugin that is reloaded or turned off loses its service a
  // moment before its panels.
  Timer {
    interval: 500
    running: root.bar !== null && !root.sharedService
    onTriggered: root.attachTo(ownService)
  }

  // The service that knows this panel.
  property var attachedService: null
  function attachTo(service) {
    if (attachedService === service) return
    if (attachedService) attachedService.detach(root)
    attachedService = service
    if (service) service.attach(root)
  }
  Component.onDestruction: attachTo(null)

  // What the service asks of the first panel only.
  function rememberPlace(key) {
    saveSettings({ lastTarget: key, recent: Rows.pushRecent(recents, key, 6) })
  }
  function tellUpdate(version) {
    vpn.notifyUpdate(version, tr.t("update.toastTitle", version), tr.t("update.toastBody", vpn.installedVersion), tr.t("update.action"))
  }

  ShellIpc {
    target: root.ipcTarget
    function open(): void { root.open() }
    function close(): void { root.close() }
    function show(): void { root.open() }
    function hide(): void { root.close() }
    function toggle(): void { root.toggle() }
    function connect(key: string): string {
      var t = Catalog.targetFromKey(key, vpn.catalog)
      if (key !== "" && !t) return "unknown target"
      // No button to grey out here, so NordVPN's own answer.
      return (t ? vpn.connectTo(t) : root.quickConnect()) ? "ok" : "Connecting to NordVPN is already in progress."
    }
    function disconnect(): string { vpn.disconnect(); return "ok" }
    function toggleVpn(): string {
      root.powerToggle()
      return vpn.connectionState === "unknown" ? Labels.stateText(vpn, root.tr) : "ok"
    }
    // Opens the panel on a tab: favorites, locations, specialty or settings.
    function openView(name: string): string {
      if (["favorites", "locations", "specialty", "settings"].indexOf(name) === -1) return "unknown view"
      if (root.opened) root.setView(name)
      else root.openOn = name
      root.open()
      return "ok"
    }
    function status(): string { return vpn.connectionState }
  }

  BarIconButton {
    id: button
    anchors.fill: parent
    bar: root.bar
    text: root.barGlyph
    active: root.urgentState
    tooltipText: root.tooltip
    onPressed: function(buttonCode) {
      if (buttonCode === Qt.RightButton) root.powerToggle()
      else if (buttonCode === Qt.MiddleButton) vpn.refreshDetails()
      else root.toggle()
    }
  }

  // A dot in the accent color on the shield while a newer release waits, or
  // an installed one waits for the restart of the shell.
  Rectangle {
    objectName: "updateDot"
    visible: vpn.updateVersion !== "" || vpn.restartVersion !== ""
    width: Math.round(button.height * 0.26)
    height: width
    radius: width / 2
    color: root.accent
    border.width: 1.5
    border.color: Commons.Color.bar.background
    x: Math.round(button.width / 2 + button.height * 0.12)
    y: Math.round(button.height * 0.16)
  }

  // Layout tokens: every gap and inset of the panel, like the custom
  // properties on a stylesheet's :root. Values come from the shell's own
  // spacing scale, so a theme that changes it changes this panel too.
  QtObject {
    id: layoutMetrics
    readonly property int section: Style.spacing.md      // between the page's blocks
    readonly property int group: Style.spacing.lg        // between the items of a block: buttons, stat columns
    readonly property int row: Style.spacing.sm          // between the rows of a list
    readonly property int line: Style.spacing.labelGap   // between the lines of one item
    readonly property int inset: Style.spacing.rowPaddingX // from a row's or card's edge to its content
    readonly property int listRowInset: Style.space(14)   // from the cursor edge to the first glyph and last slot or control
    readonly property int listGlyphSlot: Style.space(24)   // room for a flag
    readonly property int settingGlyphSlot: listGlyphSlot + row - group
    readonly property int nest: Style.space(22)            // how far a row's text sits in from that of the row over it
    readonly property int rowHeight: Math.max(Style.space(40), Math.ceil(rowSample.naturalHeight))
    readonly property real buttonHeight: buttonSample.implicitHeight // one with an icon; without it a button is lower
    readonly property real offOpacity: 0.55                // a control that cannot be pressed now
    // Between the letters of the small labels. Arabic letters join, and those of Hindi and
    // Bengali hang on one line: a space tears the word.
    readonly property real tracking: I18n.rightToLeft || ["hi", "bn"].indexOf(I18n.language) !== -1 ? 0 : 1
    // The width of a rule: whole pixels of the screen, or two rules in a row differ by one.
    // Not from Screen, which says 2 at a scale of 1.25 on Wayland.
    readonly property real rule: {
      var window = root.QsWindow.window, ratio = window && window.devicePixelRatio > 0 ? window.devicePixelRatio : 1
      return Math.max(1, Math.round(ratio)) / ratio
    }
    readonly property int slots: 6
    readonly property int tabHeight: slots * rowHeight + (slots - 1) * row
    readonly property int leastTabHeight: 3 * rowHeight + 2 * row // on a screen too short for the panel
    // How far a scroll box's clip sits outside its content.
    // shortcut: at a fractional scale (1.25) a clip on the content's own edge
    // eats the outer pixel of a bordered row; drop this when the kit's
    // scroll boxes leave room for the border themselves.
    readonly property int gutter: Style.space(2)
    readonly property int scrollThumb: Style.space(3)
    readonly property int listScrollGutter: scrollThumb + Style.space(2)
    // Use the popup padding first so the rows keep their full width.
    readonly property int listScrollReach: Math.min(listScrollGutter, Math.max(0, panel.padding - gutter))
  }

  // Use real translated text so the row also fits taller fallback fonts.
  LocationRow {
    id: rowSample
    panel: root
    visible: false
    row: ({ type: "quick" })
  }

  Button { id: buttonSample; visible: false; text: "Ag"; iconText: "\u{F040A}"; bordered: true; fontFamily: root.fontFamily; fontSize: Style.font.bodySmall }

  // The panel. Every block is a file of its own (or a component at the end
  // of this one), and the page lists them in order, like the sections of an
  // HTML page. Each file gets this Panel as `panel`. The blocks are the same
  // in every state of the connection; only their words, glyphs and values
  // change:
  //
  //   page
  //     HeroBar       the state's glyph, "NordVPN" and the protocol; where you are, or the state
  //     MapCard       the map, or a Notice over it, and MainAction under it: the buttons of the state
  //     StatsCard     the numbers
  //     setup         a card while NordVPN cannot work: not installed, daemon down, no access
  //     no answer     a line while NordVPN does not answer; there is nothing to press
  //     ConsentView   signed out, NordVPN's analytics consent not given: its question
  //     SignInView    signed out, consent given: sign in in the browser, or paste an access token
  //     SearchBox     one search over places and specialty servers
  //     Tabs          Favorites, Locations, Specialty, Settings; hidden while searching
  //     PageHead      in the place of the tabs over a page of Settings and the places for auto-connect
  //     the tab       LocationsView (every list of places: Favorites, Locations, Specialty, a search, the places for auto-connect) or SettingsView
  //     KeyHints      the keys of the tab
  KeyboardPanel {
    id: panel
    anchorItem: button
    owner: root
    bar: root.bar
    open: root.opened
    // KeyboardPanel focuses this after every open, after our own code, so it
    // must be the question the panel opened with, the search field whenever a
    // list is on show, and the paste field on the sign-in.
    focusTarget: root.question && panel.loadedContent ? panel.loadedContent.dialog
      : root.listView && root.ready && root.searchField ? root.searchField
      : (root.screen === "signin" && root.pasteField ? root.pasteField : panel.loadedContent)
    // The spacing need not follow the size of the text (`scale-with-font` in Omarchy's shell.toml).
    contentWidth: panel.fittedContentWidth(Math.max(Style.space(420), Math.round(420 * Style.fontScale)))
    contentHeight: panel.fittedContentHeight(panel.loadedContentHeight, Math.max(Style.space(860), Math.round(860 * Style.fontScale)))

    content: PanelKeyCatcher {
      id: keyCatcher
      readonly property Item searchField: searchBox
      readonly property Item pasteField: signinView.pasteField
      readonly property Item locationList: locationsView.list
      readonly property Item settingsFlick: settingsView
      readonly property Item panelFlick: pageScroll
      readonly property var pointer: pointerWatch
      readonly property Item dialog: questionDialog
      readonly property bool windowActive: Window.active
      implicitHeight: page.implicitHeight
      anchors.fill: parent
      blocked: root.confirming

      // On top, so it sees a pointer move before the item under it does
      // (root.pointAt); it takes no clicks and hides no hover.
      HoverHandler { id: pointerWatch; onPointChanged: root.pointerMoved() }

      ConfirmDialog {
        id: questionDialog
        // The whole card, up to its round corners: the Support box and the list's
        // scrollbar are in its padding.
        anchors.fill: parent
        anchors.margins: Math.ceil(Style.cornerRadius * 0.3) - root.cardPadding
        z: 20
        opened: root.question !== null
        message: root.question ? root.question.text() : ""
        confirmText: root.question ? root.strings.t(root.question.button) : ""
        foreground: root.foreground
        fontFamily: root.fontFamily
        property bool byKey: false
        // The dialog selects the button under the pointer. Not when it opened
        // there and the pointer has not moved.
        onSelectedIndexChanged: if (selectedIndex !== 0 && !byKey && root.pointerStill()) selectedIndex = 0
        onOpenedChanged: {
          root.keyMoved()
          // Cancel first, unlike the shell's other confirm dialogs: Enter on
          // a row, then Enter again, must never change it all and drop the VPN.
          selectedIndex = 0
          if (opened) {
            forceActiveFocus()
            return
          }
          // First, since a field that is off now takes no keyboard.
          keyCatcher.forceActiveFocus()
          if (root.askedInField !== "" && root.settingIds.indexOf(root.askedInField) !== -1) root.editSetting(root.askedInField)
          else if (root.askedInSearch) root.focusSearch()
        }
        Keys.onPressed: function(event) {
          byKey = true
          if (!root.heldKey(event)) handleKey(event)
          byKey = false
          event.accepted = true
        }
        // What stood under the question is under the pointer again.
        onCanceled: {
          if (!byKey) root.clickSwapped()
          root.endQuestion()
        }
        onConfirmed: {
          var asked = root.question
          if (asked.waits && asked.waits()) return
          if (!byKey) root.clickSwapped()
          root.endQuestion()
          asked.yes()
        }
        // Takes the second click of the double click that asked.
        MouseArea {
          anchors.fill: parent
          onPressed: function(mouse) { mouse.accepted = root.secondClick() }
        }
      }

      onMoveRequested: function(dx, dy) { root.moveCursor(dx, dy) }
      onActivateRequested: root.activateCursor()
      onCloseRequested: root.stepOut()
      onDeleteRequested: root.removeCursor()
      onTabRequested: function(direction) { root.switchPanel(direction) }
      // Gets each key before the shell's handler above does.
      Keys.forwardTo: [firstKeys]
      Item {
        id: firstKeys
        Keys.onPressed: function(event) { event.accepted = !keyCatcher.blocked && (root.heldKey(event) || root.tabKey(event) || root.typeKey(event)) }
      }

      // On a short screen the tab gives up height, down to three rows; then the
      // whole page scrolls.
      ScrollBox {
        panel: root
        id: pageScroll
        anchors.fill: parent
        // Leave room for the tabs' scrollbar in the panel padding.
        anchors.leftMargin: -pageScroll.leftMargin
        anchors.rightMargin: -pageScroll.rightMargin
        // Both the same: a right-to-left language mirrors the anchors, and not these.
        leftMargin: rightMargin
        // At least as wide as the Support box reaches into the padding.
        rightMargin: Math.max(metrics.gutter + metrics.listScrollReach, root.cardPadding - metrics.section)
        // Room above for the Support box, which reaches into the panel padding.
        anchors.topMargin: -pageScroll.topMargin
        topMargin: root.cardPadding - metrics.section
        contentHeight: page.height

        ColumnLayout {
          id: page
          width: parent.width
          height: Math.max(Layout.minimumHeight, Math.min(implicitHeight, pageScroll.height - pageScroll.topMargin))
          spacing: metrics.section

          HeroBar { panel: root; Layout.fillWidth: true }
          MapCard { panel: root; id: mapCard; Layout.fillWidth: true; visible: vpn.installed }
          StatsCard { panel: root; id: statsCard; Layout.fillWidth: true; visible: root.ready }

          // Not installed, daemon down or no access: one card that runs
          // Omarchy's NordVPN installer in a terminal.
          Card {
            panel: root
            Layout.fillWidth: true
            visible: root.setupHelp !== ""
            glyph: "\u{F0493}"
            title: strings.t("setup.title")
            description: root.setupHelp
            hasCursor: root.hot("setup")
            onHovered: root.pointAt("setup")
            onClicked: root.setup()
          }

          // NordVPN does not answer: no state of the VPN and nothing to
          // press, as in NordVPN's app. The panel goes on asking.
          Text {
            Layout.fillWidth: true
            visible: root.noAnswerHelp !== ""
            textFormat: Text.PlainText
            horizontalAlignment: Text.AlignLeft
            wrapMode: Text.WordWrap
            text: root.noAnswerHelp
            color: root.label
            font.family: root.fontFamily
            font.pixelSize: Style.font.bodySmall
          }

          // Signed out, NordVPN's analytics consent not given: the question,
          // as tall as its text, like the sign-in screen after it.
          ConsentView {
            panel: root
            Layout.fillWidth: true
            visible: root.screen === "consent"
          }

          // Signed out, consent given: sign in in the browser, or paste an
          // access token.
          SignInView { panel: root; id: signinView; Layout.fillWidth: true; visible: root.screen === "signin" }

          SearchBox { panel: root; id: searchBox; Layout.fillWidth: true; visible: root.ready }
          Tabs { panel: root; id: tabRow; Layout.fillWidth: true; visible: root.ready && !root.searching && !root.deeper }
          PageHead { panel: root; Layout.fillWidth: true; Layout.preferredHeight: tabRow.implicitHeight; visible: root.ready && root.deeper }

          // The tabs are one height, so the panel keeps its size from tab to
          // tab; a search takes the tabs' row too.
          LocationsView {
            panel: root
            id: locationsView
            Layout.fillWidth: true
            Layout.fillHeight: true
            Layout.minimumHeight: metrics.leastTabHeight
            Layout.preferredHeight: metrics.tabHeight + (root.searching && !root.picking ? tabRow.implicitHeight + metrics.section : 0)
            Layout.maximumHeight: Layout.preferredHeight
            visible: root.ready && root.listView
          }
          SettingsView {
            panel: root
            id: settingsView
            Layout.fillWidth: true
            Layout.fillHeight: true
            Layout.minimumHeight: metrics.leastTabHeight
            Layout.preferredHeight: metrics.tabHeight
            Layout.maximumHeight: metrics.tabHeight
            visible: root.ready && !root.listView
          }

          KeyHints {
            id: keyHints
            Layout.fillWidth: true
            Layout.preferredHeight: hintSample.implicitHeight
            visible: root.ready
          }
          Text {
            id: hintSample
            visible: false
            textFormat: Text.PlainText
            font: keyHints.font
            text: ["main", "favorites", "locations", "settings", "page", "allowlist", "entries", "autoconnect"]
              .map(function(view) { return Labels.keyHints(view, root.tr) }).join(" ")
          }
        }
      }

      // While the pause lengths are open, a click away from the map card only
      // closes them (a row under it must not connect); the card takes its own.
      MouseArea {
        id: pauseCatcher
        anchors.fill: pageScroll
        z: 10
        enabled: root.pauseOpen
        onPressed: function(mouse) {
          if (mapCard.contains(mapCard.mapFromItem(pauseCatcher, mouse.x, mouse.y))) mouse.accepted = false
        }
        onReleased: {
          root.pauseOpen = false
          root.clickSwapped()
        }
      }
    }
  }

  // The keys of a page of Settings. On an entry of a list Enter deletes it, as
  // Delete does; elsewhere on the allowlist the arrows choose the protocols of a port.
  readonly property string pageKeys: cursorActive && area === "content" && settingIndex >= settingRowIds.length ? "entries"
    : settingsPage === "allowlist" ? "allowlist" : "page"

  // The keys of the tab on show, and what they do where the arrow keys have put
  // the cursor: over the list the way to the tabs, and on a row that opens the
  // key for it, in the place of the arrows that have just been used.
  readonly property bool overTabs: !pointed && cursorActive && !deeper && (area === "main" || area === "tabs")
  readonly property var keysHere: {
    if (overTabs) return area === "tabs" ? { "Enter": "" } : {}
    // No row of this page is a switch, so Enter opens there.
    if (pointed || !hot("content")) return settingsPage === "account-details" && !listView ? Labels.settingHints("terms", tr) : {}
    if (listView) return Labels.rowHints(rows[locIndex], I18n.rightToLeft, tr)
    return Labels.settingHints(settingIds[settingIndex] || "", tr)
  }

  // Under everything.
  component KeyHints: Text {
    objectName: "keyHints"
    textFormat: Text.PlainText
    text: Labels.keyHints(root.overTabs ? "main" : root.picking ? "autoconnect" : root.searching || root.view === "specialty" ? "locations" : root.deeper ? root.pageKeys : root.view, root.tr, root.keysHere, root.area === "tabs" ? "←→" : "")
    color: root.dim
    font.family: root.fontFamily
    font.pixelSize: Style.font.caption
    horizontalAlignment: Text.AlignHCenter
    verticalAlignment: Text.AlignVCenter
    clip: true
  }
}
