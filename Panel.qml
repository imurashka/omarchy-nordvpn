import QtQuick
import QtQuick.Controls
import QtQuick.Layouts
import Quickshell
import qs.Commons
import qs.Commons as Commons
import qs.Ui
import "Model.js" as Model

// NordVPN in the Omarchy bar: an icon that shows the connection, and a
// keyboard-driven panel with a live world map, the connection's numbers,
// favorites as tiles, and every country and city Nord has.
Panel {
  id: root
  moduleName: "imurashka.nordvpn"
  ipcTarget: "imurashka.nordvpn"
  manageIpc: false

  Commons.Translations { id: strings; directory: Qt.resolvedUrl("i18n") }

  readonly property Item keyCatcher: panel.loadedContent
  readonly property Item searchField: panel.loadedContent ? panel.loadedContent.searchField : null
  readonly property Item locationList: panel.loadedContent ? panel.loadedContent.locationList : null
  readonly property Item settingsFlick: panel.loadedContent ? panel.loadedContent.settingsFlick : null
  readonly property Item specialtyFlick: panel.loadedContent ? panel.loadedContent.specialtyFlick : null
  readonly property Item panelFlick: panel.loadedContent ? panel.loadedContent.panelFlick : null

  // The tab on show, and where the keyboard cursor is: the power switch
  // ("hero"), the pause chips, the favorite tiles, the tabs, or the tab.
  property string view: "locations"
  property string area: "content"
  property bool cursorActive: false
  property int pauseIndex: 0
  property int favIndex: 0
  property int locIndex: 0
  property int groupIndex: 0
  property int settingIndex: 0
  property int protocolCursor: 0
  property string query: ""
  property string expandedCode: ""

  readonly property color foreground: bar ? bar.foreground : Commons.Color.foreground
  readonly property color urgent: bar ? bar.urgent : Commons.Color.urgent
  readonly property color accent: Commons.Color.accent
  readonly property color dim: Qt.darker(foreground, 1.55)
  readonly property color label: Qt.darker(foreground, 1.5)
  readonly property string fontFamily: bar ? bar.fontFamily : Style.font.family
  readonly property color hoverFill: bar ? Style.hoverFillFor(bar.foreground, Commons.Color.accent) : "transparent"
  readonly property color selectedFill: bar ? Style.selectedFillFor(bar.foreground, Commons.Color.accent) : "transparent"

  readonly property var favorites: arrayOf(setting("favorites", []))
  readonly property var recents: arrayOf(setting("recent", []))
  readonly property string lastTargetKey: String(setting("lastTarget", "r"))
  readonly property bool showCountry: setting("showCountry", true) !== false

  readonly property bool ready: vpn.installed && vpn.loggedIn !== false
  readonly property bool showPause: ready && (vpn.connected || vpn.paused)
  readonly property var rows: Model.locationRows(vpn.catalog, query, favorites, recents, expandedCode)
  readonly property var favTiles: Model.favoriteRows(vpn.catalog, favorites)
  readonly property int favColumns: 4
  readonly property var settingIds: ["killswitch", "autoconnect", "lan-discovery", "protection", "post-quantum", "notify", "tray", "protocol", "account"]
  readonly property var toggleIds: ["killswitch", "autoconnect", "lan-discovery", "protection", "post-quantum", "notify", "tray"]
  readonly property var protocols: [
    { value: "nordlynx", label: "NordLynx", tooltip: strings.t("protocol.nordlynx") },
    { value: "openvpn_udp", label: "UDP", tooltip: strings.t("protocol.udp") },
    { value: "openvpn_tcp", label: "TCP", tooltip: strings.t("protocol.tcp") },
    { value: "nordwhisper", label: "Whisper", tooltip: strings.t("protocol.whisper") }
  ]
  readonly property var pauseOptions: vpn.paused
    ? [{ value: "resume", label: strings.t("pause.resume"), icon: "\u{F040C}" }]
    : [{ value: "5m", label: strings.t("pause.5m") }, { value: "15m", label: strings.t("pause.15m") }, { value: "30m", label: strings.t("pause.30m") }, { value: "1h", label: strings.t("pause.1h") }]
  readonly property var tabOptions: [
    { value: "locations", label: strings.t("tab.locations"), icon: "\u{F01E7}" },
    { value: "specialty", label: strings.t("tab.specialty"), icon: "\u{F0F58}" },
    { value: "settings", label: strings.t("tab.settings"), icon: "\u{F0493}" }
  ]
  readonly property var areas: {
    if (!vpn.installed) return []
    if (vpn.loggedIn === false) return ["signin"]
    var list = ["hero"]
    if (showPause) list.push("pause")
    if (favTiles.length > 0) list.push("favorites")
    list.push("tabs", "content")
    return list
  }

  readonly property var lastTarget: Model.targetFromKey(lastTargetKey, vpn.catalog) || { kind: "recommended" }
  readonly property var pendingTarget: vpn.pendingKey !== "" ? Model.targetFromKey(vpn.pendingKey, vpn.catalog) : null

  // Places for the map.
  readonly property var homePlace: Model.homeFromZone(vpn.zonePath, vpn.catalog)
  readonly property var serverPlace: {
    var s = vpn.status
    if ((vpn.connected || vpn.paused || vpn.connecting) && s.country !== "") return Model.placeOf(vpn.catalog, s.country, s.city)
    if (vpn.connecting && pendingTarget) return Model.placeOfTarget(vpn.catalog, pendingTarget)
    return null
  }
  readonly property var favoritePlaces: {
    var out = []
    for (var i = 0; i < favTiles.length; i++) {
      var p = Model.placeOfTarget(vpn.catalog, favTiles[i].target)
      if (p) out.push(p)
    }
    return out
  }
  readonly property string mapMode: vpn.connecting ? "connecting" : (vpn.connected ? "on" : (vpn.paused ? "paused" : "off"))

  readonly property string barGlyph: {
    if (vpn.blocked) return "\u{F0ECC}"
    if (vpn.connecting) return "\u{F11A2}"
    if (vpn.paused) return "\u{F199B}"
    if (vpn.connected) return "\u{F099D}"
    return "\u{F099C}"
  }
  readonly property string barLabel: {
    if (!showCountry || !vpn.connected) return ""
    var c = Model.findCountryByName(vpn.catalog, vpn.status.country)
    return c && c.code !== "" ? c.code : ""
  }

  function arrayOf(value) { return value instanceof Array ? value : [] }

  function targetLabel(t) {
    if (!t || t.kind === "recommended") return strings.t("quick.title")
    if (t.kind === "country") return t.name
    if (t.kind === "city") return strings.t("cityInCountry").arg(t.city).arg(t.name)
    if (t.kind === "group") return Model.groupLabel(t.group)
    return ""
  }

  function targetFlag(t) {
    if (!t || t.kind === "recommended") return "\u{F140B}"
    if (t.kind === "group") return Model.groupIcon(t.group)
    var c = Model.findCountry(vpn.catalog, t.code)
    return c ? Model.flag(c.code) || "\u{F01E7}" : "\u{F01E7}"
  }

  function stateText() {
    if (!vpn.installed) return strings.t("state.notInstalled")
    if (vpn.loggedIn === false) return strings.t("state.signedOut")
    if (vpn.connecting) return strings.t("state.connecting")
    if (vpn.paused) return vpn.status.pauseLeft >= 0 ? strings.t("state.pausedLeft").arg(Model.formatClock(vpn.status.pauseLeft)) : strings.t("state.paused")
    if (vpn.connected) return strings.t("state.connected")
    if (vpn.blocked) return strings.t("state.blocked")
    return strings.t("state.disconnected")
  }

  // The big line under the map: where you are, where you're going, or
  // where the switch will take you.
  readonly property var place: {
    var s = vpn.status
    if ((vpn.connected || vpn.paused || (vpn.connecting && s.country !== "")) && s.country !== "") {
      var c = Model.findCountryByName(vpn.catalog, s.country)
      var first = []
      if (s.city !== "") first.push(s.country)
      if (s.group !== "") first.push(s.group)
      // The server and its address go on a line of their own, so a pause
      // box beside them never cuts them off.
      var second = []
      if (s.server !== "") second.push(s.server.replace(/^.*?(#\d+)$/, "$1"))
      if (s.ip !== "") second.push(s.ip)
      return { flag: c ? Model.flag(c.code) : "\u{F01E7}", title: s.city !== "" ? s.city : s.country, caption: first.join(" · "), detail: second.join(" · ") }
    }
    if (vpn.connecting && pendingTarget) return { flag: targetFlag(pendingTarget), title: targetLabel(pendingTarget), caption: strings.t("place.connecting"), detail: "" }
    return { flag: targetFlag(lastTarget), title: targetLabel(lastTarget), caption: strings.t("place.next"), detail: "" }
  }

  readonly property var stats: {
    var s = vpn.status
    var v = vpn.vpnSettings
    if (vpn.connected || vpn.paused) return [
      { label: strings.t("stat.uptime"), value: s.uptime >= 0 ? Model.formatClock(s.uptime) : "—" },
      { label: strings.t("stat.down"), value: s.received || "—" },
      { label: strings.t("stat.up"), value: s.sent || "—" },
      { label: strings.t("stat.load"), value: vpn.serverLoad >= 0 ? Commons.I18n.formatNumber(vpn.serverLoad) + "%" : "—", meter: vpn.serverLoad >= 0 ? vpn.serverLoad / 100 : -1 }
    ]
    return [
      { label: strings.t("stat.killswitch"), value: v.killSwitch ? strings.t("on") : strings.t("off"), hot: v.killSwitch },
      { label: strings.t("stat.autoconnect"), value: v.autoConnect ? strings.t("on") : strings.t("off"), hot: v.autoConnect },
      { label: strings.t("stat.protection"), value: v.protection ? strings.t("on") : strings.t("off"), hot: v.protection },
      { label: strings.t("stat.lan"), value: v.lanDiscovery ? strings.t("on") : strings.t("off"), hot: v.lanDiscovery }
    ]
  }

  function protocolName(value) {
    for (var i = 0; i < protocols.length; i++) if (protocols[i].value === value) return protocols[i].label
    return "—"
  }

  readonly property string tooltip: vpn.connected ? strings.t("tooltip.connected").arg(place.title) : stateText()

  function rowIsCurrent(row) {
    if (!row || !row.target) return false
    if (vpn.connecting) return row.key === vpn.pendingKey
    return Model.targetMatchesStatus(row.target, vpn.status)
  }

  function saveSettings(patch) {
    if (!root.bar || !root.bar.shell || typeof root.bar.shell.updateEntryInline !== "function") return
    var entry = { id: root.moduleName }
    for (var key in settings) if (key !== "id") entry[key] = settings[key]
    for (var p in patch) entry[p] = patch[p]
    root.bar.shell.updateEntryInline(root.moduleName, entry)
  }

  function toggleFavorite(key) {
    if (!key || key === "r") return
    saveSettings({ favorites: Model.toggleKey(favorites, key) })
  }

  // Drops a place from Recent; the next older one takes its row.
  function forgetRecent(key) {
    saveSettings({ recent: recents.filter(function(k) { return k !== key }) })
  }

  // x, Delete or Shift+Delete on a Recent row.
  function forgetCursor() {
    var row = rows[locIndex]
    if (cursorActive && area === "content" && view === "locations" && row && row.recent) forgetRecent(row.key)
  }

  // A click on the connection already up turns it off.
  function chooseRow(row) {
    if (!row || !row.target) return
    if (rowIsCurrent(row) && !vpn.connecting) vpn.disconnect()
    else vpn.connectTo(row.target)
  }

  function powerToggle() {
    if (vpn.connected || vpn.connecting) vpn.disconnect()
    else vpn.connectTo(root.lastTarget)
  }

  function choosePause(value) {
    if (value === "resume") vpn.connectTo(root.lastTarget)
    else vpn.pause(value)
  }

  function setView(next) {
    if (view === next) return
    view = next
    if (next === "locations") Qt.callLater(focusSearch)
    else if (keyCatcher) keyCatcher.forceActiveFocus()
  }

  function focusSearch() {
    if (searchField && searchField.visible) searchField.forceActiveFocus()
  }

  function toggleExpand(code) {
    expandedCode = expandedCode === code ? "" : code
  }

  // --- keyboard cursor ---------------------------------------------------

  function hot(name, index) {
    return cursorActive && area === name && (index === undefined || index === true)
  }

  function stepArea(delta) {
    var i = areas.indexOf(area)
    if (i < 0) { area = areas.length > 0 ? areas[areas.length - 1] : "content"; return }
    area = areas[Math.max(0, Math.min(areas.length - 1, i + delta))]
    if (area === "content") enterContent(delta)
    if (area === "favorites") favIndex = Math.max(0, Math.min(favTiles.length - 1, favIndex))
    scrollAreaIntoView()
  }

  function enterContent(delta) {
    if (view === "locations") locIndex = delta < 0 ? lastSelectable() : Math.max(0, Model.firstSelectable(rows))
    else if (view === "specialty") groupIndex = 0
    else settingIndex = 0
    scrollToCursor()
  }

  function lastSelectable() {
    for (var i = rows.length - 1; i >= 0; i--) if (Model.isSelectable(rows[i])) return i
    return 0
  }

  function moveCursor(dx, dy) {
    if (!cursorActive) { cursorActive = true; if (areas.indexOf(area) < 0) area = "content"; return }
    if (areas.indexOf(area) < 0) area = areas.length > 0 ? areas[0] : "content"
    if (area === "content") { moveInContent(dx, dy); return }
    if (area === "favorites") {
      if (dx !== 0) { favIndex = Math.max(0, Math.min(favTiles.length - 1, favIndex + dx)); return }
      var next = favIndex + dy * favColumns
      if (next >= 0 && next < favTiles.length) { favIndex = next; return }
      if (dy > 0 && Math.floor(favIndex / favColumns) < Math.floor((favTiles.length - 1) / favColumns)) { favIndex = favTiles.length - 1; return }
      stepArea(dy)
      return
    }
    if (dy !== 0) { stepArea(dy); return }
    if (area === "pause") pauseIndex = Math.max(0, Math.min(pauseOptions.length - 1, pauseIndex + dx))
    else if (area === "tabs") {
      var t = tabOptions.map(function(o) { return o.value }).indexOf(view)
      setView(tabOptions[Math.max(0, Math.min(tabOptions.length - 1, t + dx))].value)
    }
  }

  function moveInContent(dx, dy) {
    if (view === "locations") {
      var row = rows[locIndex]
      if (dx > 0 && row && row.type === "country" && row.expandable && !row.expanded) { expandedCode = row.target.code; return }
      if (dx < 0 && row && row.type === "country" && row.expanded) { expandedCode = ""; return }
      if (dx < 0 && row && row.type === "city" && row.nested) {
        for (var i = locIndex; i >= 0; i--) if (rows[i].type === "country") { locIndex = i; break }
        expandedCode = ""
        return
      }
      if (dy === 0) return
      var next = Model.stepIndex(rows, locIndex, dy)
      if (next === locIndex && dy < 0) { stepArea(-1); return }
      locIndex = next
    } else if (view === "specialty") {
      if (dy < 0 && groupIndex <= 0) { stepArea(-1); return }
      groupIndex = Math.max(0, Math.min(vpn.groups.length - 1, groupIndex + dy))
    } else {
      if (settingIds[settingIndex] === "protocol" && dx !== 0) {
        protocolCursor = Math.max(0, Math.min(protocols.length - 1, protocolCursor + dx))
        return
      }
      if (dy < 0 && settingIndex <= 0) { stepArea(-1); return }
      settingIndex = Math.max(0, Math.min(settingIds.length - 1, settingIndex + dy))
      if (settingIds[settingIndex] === "protocol") protocolCursor = protocolIndexOf(vpn.vpnSettings.protocol)
    }
    scrollToCursor()
  }

  function protocolIndexOf(value) {
    for (var i = 0; i < protocols.length; i++) if (protocols[i].value === value) return i
    return 0
  }

  function activateCursor() {
    if (!cursorActive) return
    if (area === "signin") vpn.login()
    else if (area === "hero") powerToggle()
    else if (area === "pause") choosePause(pauseOptions[Math.min(pauseIndex, pauseOptions.length - 1)].value)
    else if (area === "favorites") chooseRow(favTiles[favIndex])
    else if (area === "content") {
      if (view === "locations") chooseRow(rows[locIndex])
      else if (view === "specialty") { if (vpn.groups.length > 0) chooseRow(groupRow(vpn.groups[groupIndex])) }
      else activateSetting(settingIds[settingIndex])
    }
  }

  function favoriteCursor() {
    if (area === "favorites" && favTiles[favIndex]) toggleFavorite(favTiles[favIndex].key)
    else if (area !== "content") return
    else if (view === "locations" && rows[locIndex]) toggleFavorite(rows[locIndex].key)
    else if (view === "specialty" && vpn.groups.length > 0) toggleFavorite(groupRow(vpn.groups[groupIndex]).key)
  }

  function scrollAreaIntoView() {
    if (!panelFlick) return
    var target = area === "hero" ? 0 : (area === "content" ? panelFlick.contentHeight : -1)
    if (target < 0) return
    Qt.callLater(function() { if (panelFlick) panelFlick.contentY = Math.max(0, Math.min(target, panelFlick.contentHeight - panelFlick.height)) })
  }

  function scrollToCursor() {
    if (view === "locations" && locationList && locIndex >= 0 && locIndex < rows.length)
      Qt.callLater(function() { if (locationList) locationList.positionViewAtIndex(locIndex, ListView.Contain) })
    else if (view === "settings") scrollCardIntoView(settingsFlick, settingIndex)
    else if (view === "specialty") scrollCardIntoView(specialtyFlick, groupIndex)
  }

  // Scrolls a list of cards (Settings, Specialty) just enough to show the
  // card at the keyboard cursor.
  function scrollCardIntoView(list, index) {
    Qt.callLater(function() {
      var item = list ? list.rowAt(index) : null
      if (!item) return
      var y = item.mapToItem(list.contentItem, 0, 0).y
      if (y < list.contentY) list.contentY = y
      else if (y + item.height > list.contentY + list.height) list.contentY = y + item.height - list.height
    })
  }

  function groupRow(group) {
    var t = { kind: "group", group: group }
    var key = Model.targetKey(t)
    return { type: "group", key: key, target: t, title: Model.groupLabel(group), icon: Model.groupIcon(group), favorite: favorites.indexOf(key) !== -1 }
  }

  function settingChecked(id) {
    var s = vpn.vpnSettings
    if (id === "killswitch") return s.killSwitch
    if (id === "autoconnect") return s.autoConnect
    if (id === "lan-discovery") return s.lanDiscovery
    if (id === "protection") return s.protection
    if (id === "post-quantum") return s.postQuantum
    if (id === "notify") return s.notify
    if (id === "tray") return s.tray
    return false
  }

  function activateSetting(id) {
    if (id === "protocol") { vpn.setProtocol(protocols[protocolCursor].value); return }
    if (id === "account") { vpn.logout(); return }
    if (id === "autoconnect") { vpn.setAutoConnect(!vpn.vpnSettings.autoConnect, root.lastTarget); return }
    vpn.setOption(id, !settingChecked(id))
  }

  function autoConnectDescription() {
    var s = vpn.vpnSettings
    if (s.autoConnect) {
      var place = s.autoConnectCity !== "" ? strings.t("cityInCountry").arg(s.autoConnectCity).arg(s.autoConnectCountry) : (s.autoConnectCountry || s.autoConnectGroup.replace(/_/g, " "))
      return place !== "" ? strings.t("setting.autoconnect.to").arg(place) : strings.t("setting.autoconnect.fastest")
    }
    return strings.t("setting.autoconnect.off").arg(targetLabel(root.lastTarget))
  }

  implicitWidth: button.implicitWidth
  implicitHeight: button.implicitHeight

  onOpenedChanged: {
    if (opened) {
      cursorActive = false
      area = "content"
      vpn.refreshDetails()
      if (panelFlick) panelFlick.contentY = 0
      if (locationList) locationList.positionViewAtBeginning()
      Qt.callLater(function() {
        if (view === "locations" && ready) focusSearch()
        else if (keyCatcher) keyCatcher.forceActiveFocus()
      })
    } else {
      // A query or an open country must not survive the panel: reopening to
      // a filtered list looks like countries are missing.
      if (searchField) searchField.text = ""
      expandedCode = ""
    }
  }

  onQueryChanged: {
    locIndex = Math.max(0, Model.firstSelectable(rows))
    area = "content"
    cursorActive = query.trim() !== ""
    if (locationList) locationList.positionViewAtBeginning()
  }
  onRowsChanged: if (locIndex >= rows.length || !Model.isSelectable(rows[locIndex])) locIndex = Math.max(0, Model.firstSelectable(rows))
  onAreasChanged: if (areas.indexOf(area) < 0) area = areas.length > 0 ? areas[areas.length - 1] : "content"
  onFavTilesChanged: if (favIndex >= favTiles.length) favIndex = Math.max(0, favTiles.length - 1)

  Service {
    id: vpn
    settings: root.settings
    panelOpen: root.opened
    onConnectedTarget: function(key, ok) {
      if (!ok || key === "") return
      root.saveSettings({ lastTarget: key, recent: Model.pushRecent(root.recents, key, 6) })
    }
  }

  ShellIpc {
    target: root.ipcTarget
    function open(): void { root.open() }
    function close(): void { root.close() }
    function show(): void { root.open() }
    function hide(): void { root.close() }
    function toggle(): void { root.toggle() }
    function connect(key: string): string {
      var t = key === "" ? root.lastTarget : Model.targetFromKey(key, vpn.catalog)
      if (!t) return "unknown target"
      vpn.connectTo(t)
      return "ok"
    }
    function disconnect(): string { vpn.disconnect(); return "ok" }
    function toggleVpn(): string { root.powerToggle(); return "ok" }
    // Opens the panel on a tab: locations, specialty or settings.
    function openView(name: string): string {
      if (["locations", "specialty", "settings"].indexOf(name) === -1) return "unknown view"
      root.setView(name)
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
    labelText: root.barLabel
    active: vpn.blocked
    tooltipText: root.tooltip
    onPressed: function(buttonCode) {
      if (buttonCode === Qt.RightButton) root.powerToggle()
      else if (buttonCode === Qt.MiddleButton) vpn.refreshDetails()
      else root.toggle()
    }
  }

  // Layout tokens: every gap and inset of the panel, like the custom
  // properties on a stylesheet's :root. Values come from the shell's own
  // spacing scale, so a theme that changes it changes this panel too.
  QtObject {
    id: metrics
    readonly property int section: Style.spacing.xxl     // between the page's blocks
    readonly property int group: Style.spacing.lg        // between the items of a block: tiles, tabs, stat columns
    readonly property int row: Style.spacing.sm          // between the rows of a list
    readonly property int line: Style.spacing.labelGap   // between the lines of one item
    readonly property int inset: Style.spacing.rowPaddingX // from a row's or card's edge to its content
    readonly property int nest: Style.space(22)          // how far a country's cities sit in from it
    readonly property int tabHeight: Style.space(250)    // the body of every tab; its list scrolls inside
    // How far a scroll box's clip sits outside its content. At a fractional
    // scale (1.25) a clip on the content's own edge eats the outer pixel of
    // a bordered row.
    readonly property int gutter: 2
  }

  // The panel. Every block is a component below, and the page lists them in
  // order, like the sections of an HTML page:
  //
  //   page
  //     hero          the state and the power switch
  //     MapCard       the world map
  //     PlaceRow      where you are, and pause
  //     StatGrid      the connection's numbers, or the switches that matter
  //     message       an error or what is going on
  //     sign-in       a tile while signed out
  //     FavoriteGrid  favorites as tiles
  //     TabBar        Locations, Specialty, Settings
  //     the tab       LocationsView, SpecialtyView or SettingsView
  //     KeyHints      the keys of the tab
  KeyboardPanel {
    id: panel
    anchorItem: button
    owner: root
    bar: root.bar
    open: root.opened
    focusTarget: panel.loadedContent
    contentWidth: panel.fittedContentWidth(Style.space(420))
    contentHeight: panel.fittedContentHeight(panel.loadedContentHeight, Style.space(860))

    content: PanelKeyCatcher {
      id: keyCatcher
      readonly property Item searchField: locationsView.searchField
      readonly property Item locationList: locationsView.list
      readonly property Item settingsFlick: settingsView
      readonly property Item specialtyFlick: specialtyView.list
      readonly property Item panelFlick: pageScroll
      implicitHeight: page.implicitHeight
      anchors.fill: parent
      onMoveRequested: function(dx, dy) { root.moveCursor(dx, dy) }
      onActivateRequested: root.activateCursor()
      onCloseRequested: root.close()
      onDeleteRequested: root.forgetCursor()
      onTabRequested: function(direction) { root.switchPanel(direction) }
      onTextKey: function(t) {
        if (t === "/") { root.setView("locations"); Qt.callLater(root.focusSearch) }
        else if (t === "f" || t === "F") root.favoriteCursor()
        else if (t === "1") root.setView("locations")
        else if (t === "2") root.setView("specialty")
        else if (t === "3") root.setView("settings")
        else if (t === "d" || t === "D") vpn.disconnect()
        else if (t === "c" || t === "C") vpn.connectTo(root.lastTarget)
        else if (t === "r" || t === "R") vpn.refreshDetails()
      }

      // The whole page scrolls on a short screen; on a tall one it fits.
      ScrollBox {
        id: pageScroll
        anchors.fill: parent
        anchors.leftMargin: -metrics.gutter
        anchors.rightMargin: -metrics.gutter
        contentHeight: page.implicitHeight

        ColumnLayout {
          id: page
          width: parent.width
          spacing: metrics.section

          PanelHero {
            id: hero
            Layout.fillWidth: true
            title: "NordVPN"
            meta: root.stateText()
            detail: root.ready && vpn.vpnSettings.known ? root.protocolName(vpn.vpnSettings.protocol) : ""
            foreground: root.foreground
            fontFamily: root.fontFamily
            iconOpacity: vpn.connected ? 1.0 : 0.6
            iconComponent: Component {
              Text {
                id: heroGlyph
                textFormat: Text.PlainText
                text: root.barGlyph
                color: vpn.blocked ? root.urgent : (vpn.connected ? root.accent : root.foreground)
                font.family: root.fontFamily
                font.pixelSize: Style.font.display
                SequentialAnimation on opacity {
                  running: vpn.connecting && !Style.reduceMotion
                  loops: Animation.Infinite
                  NumberAnimation { to: 0.35; duration: Style.duration(520); easing.type: Easing.InOutQuad }
                  NumberAnimation { to: 1.0; duration: Style.duration(520); easing.type: Easing.InOutQuad }
                  onRunningChanged: if (!running) heroGlyph.opacity = 1
                }
              }
            }
            trailingControl: Component {
              ToggleSwitch {
                id: powerSwitch
                visible: root.ready
                checked: vpn.connected || vpn.connecting
                busy: vpn.connecting || vpn.busy
                hasCursor: root.hot("hero")
                foreground: hero.foreground
                onHovered: function(on) { if (on) { root.cursorActive = true; root.area = "hero" } }
                onToggled: root.powerToggle()

                PanelToolTip {
                  visible: powerSwitch.containsMouse
                  text: vpn.connected || vpn.connecting ? strings.t("power.off") : strings.t("power.on").arg(root.targetLabel(root.lastTarget))
                  fontFamily: hero.fontFamily
                }
              }
            }
          }

          MapCard { Layout.fillWidth: true; visible: vpn.installed }
          PlaceRow { Layout.fillWidth: true; visible: root.ready }
          StatGrid { Layout.fillWidth: true; visible: root.ready }

          Text {
            Layout.fillWidth: true
            visible: text !== ""
            textFormat: Text.PlainText
            text: vpn.lastError !== "" ? vpn.lastError : vpn.actionStatus
            color: vpn.lastError !== "" ? root.urgent : root.dim
            font.family: root.fontFamily
            font.pixelSize: Style.font.bodySmall
            wrapMode: Text.WordWrap
            maximumLineCount: 3
            elide: Text.ElideRight
          }

          Text {
            Layout.fillWidth: true
            visible: !vpn.installed
            textFormat: Text.PlainText
            text: strings.t("notInstalled")
            color: root.dim
            font.family: root.fontFamily
            font.pixelSize: Style.font.body
            wrapMode: Text.WordWrap
          }

          // Signed out: one tile that opens the login in a terminal.
          Tile {
            Layout.fillWidth: true
            visible: vpn.installed && vpn.loggedIn === false
            glyph: "\u{F0009}"
            title: strings.t("signin.title")
            subtitle: strings.t("signin.help")
            hasCursor: root.hot("signin")
            onHovered: { root.cursorActive = true; root.area = "signin" }
            onClicked: vpn.login()
          }

          PanelSeparator { Layout.fillWidth: true; visible: favoriteGrid.visible; foreground: root.foreground }
          FavoriteGrid { id: favoriteGrid; Layout.fillWidth: true; visible: root.ready && root.favTiles.length > 0 }

          PanelSeparator { Layout.fillWidth: true; visible: root.ready; foreground: root.foreground }
          TabBar { Layout.fillWidth: true; visible: root.ready }

          // The tabs are one height, so the panel keeps its size from tab to tab.
          LocationsView { id: locationsView; Layout.fillWidth: true; Layout.preferredHeight: metrics.tabHeight; visible: root.ready && root.view === "locations" }
          SpecialtyView { id: specialtyView; Layout.fillWidth: true; Layout.preferredHeight: metrics.tabHeight; visible: root.ready && root.view === "specialty" }
          SettingsView { id: settingsView; Layout.fillWidth: true; Layout.preferredHeight: metrics.tabHeight; visible: root.ready && root.view === "settings" }

          KeyHints { Layout.fillWidth: true; visible: root.ready }
        }
      }
    }
  }

  // --- Building blocks ----------------------------------------------------

  // A box that scrolls: overflow-y: auto, with margin-inline: -gutter and
  // padding-inline: gutter, so its clip sits off the content's edge (see
  // metrics.gutter). Inside it, content is contentWidth wide.
  component ScrollBox: Flickable {
    Layout.leftMargin: -metrics.gutter
    Layout.rightMargin: -metrics.gutter
    leftMargin: metrics.gutter
    rightMargin: metrics.gutter
    contentWidth: width - leftMargin - rightMargin
    flickableDirection: Flickable.VerticalFlick
    boundsBehavior: Flickable.StopAtBounds
    interactive: contentHeight > height
    clip: true
    ScrollBar.vertical: ScrollBar { policy: ScrollBar.AsNeeded }
  }

  // The same box as a list.
  component ScrollList: ListView {
    Layout.leftMargin: -metrics.gutter
    Layout.rightMargin: -metrics.gutter
    leftMargin: metrics.gutter
    rightMargin: metrics.gutter
    contentWidth: width - leftMargin - rightMargin
    flickableDirection: Flickable.VerticalFlick
    boundsBehavior: Flickable.StopAtBounds
    interactive: contentHeight > height
    clip: true
    ScrollBar.vertical: ScrollBar { policy: ScrollBar.AsNeeded }
  }

  // --- Page sections --------------------------------------------------------

  // The map, on a card the color of the rest of the shell's cards.
  component MapCard: Rectangle {
    implicitHeight: map.implicitHeight + 2 * metrics.group
    radius: Style.cornerRadius
    color: Util.alpha(root.foreground, 0.04)

    WorldMap {
      id: map
      anchors.fill: parent
      anchors.margins: metrics.group
      foreground: root.foreground
      accent: vpn.blocked ? root.urgent : root.accent
      fontFamily: root.fontFamily
      home: root.homePlace
      server: root.serverPlace
      markers: root.favoritePlaces
      mode: root.mapMode
      live: root.opened
    }
  }

  // Where you are: a big flag, the place and what it is; at the far end,
  // pause (or resume while paused).
  component PlaceRow: RowLayout {
    spacing: Style.spacing.xxxl

    Text {
      Layout.alignment: Qt.AlignVCenter
      textFormat: Text.PlainText
      text: root.place.flag
      color: root.foreground
      font.family: root.fontFamily
      // A flag reads as a picture, so it goes past the type scale.
      font.pixelSize: 42
    }

    ColumnLayout {
      Layout.fillWidth: true
      Layout.alignment: Qt.AlignVCenter
      spacing: metrics.line

      Text {
        Layout.fillWidth: true
        textFormat: Text.PlainText
        text: String(root.place.title)
        color: root.foreground
        font.family: root.fontFamily
        font.pixelSize: Style.font.displayLarge
        font.bold: true
        // "Amsterdam" beside the pause chips shrinks to fit before it elides.
        fontSizeMode: Text.HorizontalFit
        minimumPixelSize: Style.font.title
        elide: Text.ElideRight
      }
      Text {
        Layout.fillWidth: true
        visible: text !== ""
        textFormat: Text.PlainText
        text: String(root.place.caption).toUpperCase()
        color: root.label
        font.family: root.fontFamily
        font.pixelSize: Style.font.bodySmall
        font.letterSpacing: 1
        elide: Text.ElideRight
      }
      Text {
        Layout.fillWidth: true
        visible: text !== ""
        textFormat: Text.PlainText
        text: String(root.place.detail || "")
        color: root.dim
        font.family: root.fontFamily
        font.pixelSize: Style.font.caption
        elide: Text.ElideRight
      }
    }

    ColumnLayout {
      visible: root.showPause
      Layout.alignment: Qt.AlignVCenter
      spacing: Style.spacing.md

      Text {
        Layout.alignment: Qt.AlignRight
        textFormat: Text.PlainText
        text: (vpn.paused ? strings.t("pause.pausedLabel") : strings.t("pause.label")).toUpperCase()
        color: root.label
        font.family: root.fontFamily
        font.pixelSize: Style.font.caption
        font.letterSpacing: 1
      }
      ButtonGroup {
        Layout.alignment: Qt.AlignRight
        options: root.pauseOptions
        value: ""
        focusable: false
        foreground: root.foreground
        fontFamily: root.fontFamily
        fontSize: Style.font.caption
        cursorIndex: root.hot("pause") ? root.pauseIndex : -1
        onHovered: function(index, on) { if (on) { root.cursorActive = true; root.area = "pause"; root.pauseIndex = index } }
        onChanged: function(value) { root.choosePause(value) }
      }
    }
  }

  // The numbers: uptime, traffic and load while connected; the switches that
  // matter while not. The columns are the favorites' columns, so each number
  // sits over a tile.
  component StatGrid: GridLayout {
    columns: Math.max(1, root.stats.length)
    uniformCellWidths: true
    columnSpacing: metrics.group

    // The model is the count, not the array: `nordvpn status` rebuilds the
    // array every second, and a new array would rebuild every column, so
    // the load's meter would grow from zero each time.
    Repeater {
      model: root.stats.length
      ColumnLayout {
        required property int index
        readonly property var modelData: root.stats[index] || ({})
        Layout.fillWidth: true
        // The load's meter makes its column taller; the labels stay on one line.
        Layout.alignment: Qt.AlignTop
        spacing: metrics.line

        // fillWidth on the texts lets the column fill its cell: a layout is
        // never wider than its children allow.
        Text {
          Layout.fillWidth: true
          horizontalAlignment: Text.AlignHCenter
          textFormat: Text.PlainText
          text: String(modelData.label).toUpperCase()
          color: root.label
          font.family: root.fontFamily
          font.pixelSize: Style.font.caption
          font.letterSpacing: 1
        }
        Text {
          Layout.fillWidth: true
          horizontalAlignment: Text.AlignHCenter
          textFormat: Text.PlainText
          text: String(modelData.value)
          color: modelData.hot === true ? root.accent : root.foreground
          font.family: root.fontFamily
          font.pixelSize: Style.font.title
          font.bold: modelData.hot === true
        }
        // The server's load as a meter under its number.
        Item {
          visible: modelData.meter !== undefined
          Layout.fillWidth: true
          Layout.leftMargin: metrics.group
          Layout.rightMargin: metrics.group
          implicitHeight: Style.space(4)
          Rectangle {
            anchors.fill: parent
            radius: height / 2
            color: Util.alpha(root.foreground, 0.12)
          }
          Rectangle {
            height: parent.height
            radius: height / 2
            width: parent.width * Math.max(0, Math.min(1, Number(modelData.meter)))
            color: Number(modelData.meter) > 0.8 ? root.urgent : root.foreground
            Behavior on width { NumberAnimation { duration: Style.duration(200); easing.type: Easing.OutCubic } }
          }
        }
      }
    }
  }

  // Favorites, as tiles: one click away. Fewer than a row's worth share the
  // row between them.
  component FavoriteGrid: GridLayout {
    columns: root.favColumns
    uniformCellWidths: true
    columnSpacing: metrics.group
    rowSpacing: metrics.group

    Repeater {
      model: root.favTiles
      FavoriteTile {
        required property var modelData
        required property int index
        Layout.fillWidth: true
        row: modelData
        tileIndex: index
      }
    }
  }

  // The tabs share the row equally.
  component TabBar: GridLayout {
    columns: root.tabOptions.length
    uniformCellWidths: true
    columnSpacing: metrics.group

    Repeater {
      model: root.tabOptions
      Button {
        required property var modelData
        Layout.fillWidth: true
        text: modelData.label
        iconText: modelData.icon
        selected: modelData.value === root.view
        hasCursor: root.hot("tabs") && selected
        bordered: true
        foreground: root.foreground
        fontFamily: root.fontFamily
        fontSize: Style.font.bodySmall
        onHovered: function(on) { if (on) { root.cursorActive = true; root.area = "tabs" } }
        onClicked: root.setView(modelData.value)
      }
    }
  }

  // The Locations tab: a search field over every country and city.
  component LocationsView: ColumnLayout {
    readonly property Item searchField: search
    readonly property Item list: locationList
    spacing: metrics.group

    TextField {
      id: search
      Layout.fillWidth: true
      foreground: root.foreground
      placeholderText: strings.t("search.placeholder")
      onTextChanged: root.query = text
      Keys.onPressed: function(event) {
        if (event.key === Qt.Key_Down || event.key === Qt.Key_Up) {
          var dy = event.key === Qt.Key_Down ? 1 : -1
          if (!root.cursorActive || root.area !== "content") {
            root.cursorActive = true
            root.area = "content"
            root.locIndex = Math.max(0, Model.firstSelectable(root.rows))
          } else {
            root.locIndex = Model.stepIndex(root.rows, root.locIndex, dy)
          }
          root.scrollToCursor()
          event.accepted = true
        } else if (event.key === Qt.Key_Return || event.key === Qt.Key_Enter) {
          if (!root.cursorActive) { root.cursorActive = true; root.area = "content"; root.locIndex = Math.max(0, Model.firstSelectable(root.rows)) }
          root.chooseRow(root.rows[root.locIndex])
          event.accepted = true
        } else if (event.key === Qt.Key_Escape) {
          if (text !== "") text = ""
          else root.keyCatcher.forceActiveFocus()
          event.accepted = true
        } else if (event.key === Qt.Key_Tab || event.key === Qt.Key_Backtab) {
          root.switchPanel(event.key === Qt.Key_Backtab ? -1 : 1)
          event.accepted = true
        } else if ((event.modifiers & Qt.ControlModifier) && event.key === Qt.Key_S) {
          if (root.rows[root.locIndex]) root.toggleFavorite(root.rows[root.locIndex].key)
          event.accepted = true
        } else if ((event.modifiers & Qt.ShiftModifier) && event.key === Qt.Key_Delete && root.cursorActive) {
          // A browser's address bar drops a suggestion the same way.
          root.forgetCursor()
          event.accepted = true
        }
      }
    }

    Text {
      Layout.fillWidth: true
      visible: root.query.trim() !== "" && root.rows.length === 0
      textFormat: Text.PlainText
      text: strings.t("search.none")
      color: root.dim
      font.family: root.fontFamily
      font.pixelSize: Style.font.bodySmall
      horizontalAlignment: Text.AlignHCenter
    }

    Text {
      Layout.fillWidth: true
      visible: root.query.trim() === "" && vpn.catalog.length === 0
      textFormat: Text.PlainText
      text: vpn.catalogLoading ? strings.t("catalog.loading") : strings.t("catalog.empty")
      color: root.dim
      font.family: root.fontFamily
      font.pixelSize: Style.font.bodySmall
      horizontalAlignment: Text.AlignHCenter
    }

    ScrollList {
      id: locationList
      Layout.fillWidth: true
      Layout.fillHeight: true
      spacing: metrics.row
      model: root.rows
      delegate: LocationRow {
        required property var modelData
        required property int index
        width: ListView.view.contentWidth
        row: modelData
        rowIndex: index
      }
    }
  }

  // The Specialty tab: the server groups the protocol offers, one card each.
  // A card connects through its group, or disconnects when it is the
  // connection, like a favorite tile. They are not switches: only one
  // connection is up at a time, so turning one on would turn the others off.
  component SpecialtyView: ColumnLayout {
    readonly property Item list: groupList
    spacing: metrics.group

    Text {
      Layout.fillWidth: true
      textFormat: Text.PlainText
      text: strings.t("specialty.help")
      color: root.dim
      font.family: root.fontFamily
      font.pixelSize: Style.font.caption
      wrapMode: Text.WordWrap
    }

    ScrollBox {
      id: groupList
      Layout.fillWidth: true
      Layout.fillHeight: true
      contentHeight: groupColumn.implicitHeight

      function rowAt(index) { return groupCards.itemAt(index) }

      ColumnLayout {
        id: groupColumn
        width: parent.width
        spacing: metrics.row

        Repeater {
          id: groupCards
          model: vpn.groups
          Card {
            id: groupCard
            required property var modelData
            required property int index
            readonly property var row: root.groupRow(modelData)
            Layout.fillWidth: true
            glyph: row.icon
            title: row.title
            description: strings.t("group." + modelData, "")
            current: root.rowIsCurrent(row)
            pulsing: current && vpn.connecting
            hasCursor: root.hot("content") && root.view === "specialty" && root.groupIndex === index
            onHovered: { root.cursorActive = true; root.area = "content"; root.groupIndex = index }
            onClicked: root.chooseRow(row)
            // A starred group keeps its star; the others show it under the cursor.
            trailing: Component {
              PanelActionButton {
                opacity: groupCard.row.favorite || groupCard.hasCursor ? 1.0 : 0.0
                enabled: opacity > 0
                Behavior on opacity { NumberAnimation { duration: Style.duration(120) } }
                iconText: groupCard.row.favorite ? "\u{F04CE}" : "\u{F04D2}"
                tooltipText: groupCard.row.favorite ? strings.t("favorite.remove") : strings.t("favorite.add")
                foreground: groupCard.row.favorite ? root.accent : root.foreground
                fontFamily: root.fontFamily
                onClicked: root.toggleFavorite(groupCard.row.key)
              }
            }
          }
        }
      }
    }
  }

  // The Settings tab: the client's switches, the protocol and the account,
  // one card each, in the order of root.settingIds.
  component SettingsView: ScrollBox {
    id: settingsBox
    contentHeight: settingsColumn.implicitHeight

    function rowAt(index) {
      if (index < root.toggleIds.length) return toggles.itemAt(index)
      return root.settingIds[index] === "protocol" ? protocolCard : (root.settingIds[index] === "account" ? accountCard : null)
    }
    function cursorOn(id) { return root.hot("content") && root.view === "settings" && root.settingIds[root.settingIndex] === id }
    function pointAt(id) { root.cursorActive = true; root.area = "content"; root.settingIndex = root.settingIds.indexOf(id) }

    ColumnLayout {
      id: settingsColumn
      width: parent.width
      spacing: metrics.row

      Repeater {
        id: toggles
        model: root.toggleIds
        Card {
          id: toggleCard
          required property string modelData
          Layout.fillWidth: true
          title: strings.t("setting." + modelData)
          description: modelData === "autoconnect" ? root.autoConnectDescription() : strings.t("setting." + modelData + ".help")
          hasCursor: settingsBox.cursorOn(modelData)
          onHovered: settingsBox.pointAt(modelData)
          onClicked: root.activateSetting(modelData)
          // The card owns the click; the switch only shows the state.
          trailing: Component {
            ToggleSwitch {
              checked: root.settingChecked(toggleCard.modelData)
              interactive: false
              foreground: root.foreground
            }
          }
        }
      }

      Card {
        id: protocolCard
        Layout.fillWidth: true
        title: strings.t("setting.protocol")
        hasCursor: settingsBox.cursorOn("protocol")
        onHovered: settingsBox.pointAt("protocol")
        below: Component {
          ButtonGroup {
            options: root.protocols
            value: vpn.vpnSettings.protocol
            focusable: false
            foreground: root.foreground
            fontFamily: root.fontFamily
            fontSize: Style.font.bodySmall
            cursorIndex: protocolCard.hasCursor ? root.protocolCursor : -1
            onHovered: function(index, on) { if (on) { settingsBox.pointAt("protocol"); root.protocolCursor = index } }
            onChanged: function(value) { vpn.setProtocol(value) }
          }
        }
      }

      Card {
        id: accountCard
        Layout.fillWidth: true
        title: strings.t("account.title")
        description: vpn.subscription !== "" ? strings.t("account.subscription").arg(vpn.subscription) : strings.t("account.unknown")
        hasCursor: settingsBox.cursorOn("account")
        onHovered: settingsBox.pointAt("account")
        trailing: Component {
          Button {
            text: strings.t("account.signOut")
            iconText: "\u{F0343}"
            foreground: root.foreground
            fontFamily: root.fontFamily
            fontSize: Style.font.bodySmall
            bordered: true
            onClicked: vpn.logout()
          }
        }
      }
    }
  }

  // A card: a title and a line under it on the shell's control surface (the
  // fill and border of its Toggle), with an optional glyph before them, a
  // control after them (`trailing`) and a control under them (`below`).
  // Every row of Settings and Specialty is one. The look follows the panel's
  // cursor: hovering moves the cursor here, and `hasCursor` paints it.
  component Card: BorderSurface {
    id: card
    signal clicked()
    signal hovered()
    property string glyph: ""
    property string title: ""
    property string description: ""
    property bool hasCursor: false
    // The connection goes through this card: accent title and selected fill.
    property bool current: false
    property bool pulsing: false
    property Component trailing: null
    property Component below: null

    implicitHeight: Math.max(Style.space(54), body.implicitHeight + Style.spacing.huge)
    radius: Style.cornerRadius
    color: current ? root.selectedFill : Style.controlFill(false, hasCursor, root.foreground, root.accent)
    borderSpec: Border.controlSpec(hasCursor ? "hover-cursor" : "normal", root.foreground, root.accent)
    Behavior on color { ColorAnimation { duration: Style.duration(100) } }

    // Under the content, so the controls in it take their own clicks.
    MouseArea {
      anchors.fill: parent
      hoverEnabled: true
      cursorShape: Qt.PointingHandCursor
      onEntered: card.hovered()
      onClicked: card.clicked()
    }

    RowLayout {
      id: body
      anchors.left: parent.left
      anchors.right: parent.right
      anchors.verticalCenter: parent.verticalCenter
      anchors.leftMargin: card.borderLeft + metrics.inset
      anchors.rightMargin: card.borderRight + metrics.inset
      spacing: metrics.inset

      Text {
        id: cardGlyph
        visible: card.glyph !== ""
        Layout.preferredWidth: Style.space(24)
        Layout.alignment: Qt.AlignVCenter
        horizontalAlignment: Text.AlignHCenter
        textFormat: Text.PlainText
        text: card.glyph
        color: card.current ? root.accent : root.dim
        font.family: root.fontFamily
        font.pixelSize: Style.font.heading
        SequentialAnimation on opacity {
          running: card.pulsing && !Style.reduceMotion
          loops: Animation.Infinite
          NumberAnimation { to: 0.3; duration: Style.duration(520); easing.type: Easing.InOutQuad }
          NumberAnimation { to: 1.0; duration: Style.duration(520); easing.type: Easing.InOutQuad }
          onRunningChanged: if (!running) cardGlyph.opacity = 1
        }
      }

      ColumnLayout {
        Layout.fillWidth: true
        Layout.alignment: Qt.AlignVCenter
        spacing: Style.spacing.xs

        Text {
          Layout.fillWidth: true
          textFormat: Text.PlainText
          text: card.title
          color: card.current ? root.accent : root.foreground
          font.family: root.fontFamily
          font.pixelSize: Style.font.body
          font.bold: true
          elide: Text.ElideRight
        }
        Text {
          Layout.fillWidth: true
          visible: text !== ""
          textFormat: Text.PlainText
          text: card.description
          color: root.label
          font.family: root.fontFamily
          font.pixelSize: Style.font.caption
          wrapMode: Text.WordWrap
        }
        Loader {
          active: card.below !== null
          visible: active
          Layout.topMargin: Style.spacing.xs
          sourceComponent: card.below
        }
      }

      Loader {
        active: card.trailing !== null
        visible: active
        Layout.alignment: Qt.AlignVCenter
        sourceComponent: card.trailing
      }
    }
  }

  // The keys of the tab on show, under everything.
  component KeyHints: Text {
    textFormat: Text.PlainText
    text: root.view === "locations" ? strings.t("keys.locations") : (root.view === "specialty" ? strings.t("keys.specialty") : strings.t("keys.settings"))
    color: root.dim
    font.family: root.fontFamily
    font.pixelSize: Style.font.caption
    horizontalAlignment: Text.AlignHCenter
    wrapMode: Text.WordWrap
  }

  // --- Items ------------------------------------------------------------------

  // A favorite: the flag over the name, filled in the accent while it's the
  // connection, like the agents panel's starter tiles.
  component FavoriteTile: Rectangle {
    id: favTile
    property var row: null
    property int tileIndex: 0
    readonly property bool isCurrent: root.rowIsCurrent(row)
    readonly property bool hot: root.hot("favorites") && root.favIndex === tileIndex || favMouse.containsMouse
    implicitHeight: favBody.implicitHeight + 2 * metrics.group
    radius: Style.cornerRadius
    color: isCurrent ? Util.alpha(root.accent, 0.22) : (hot ? Util.alpha(root.accent, 0.14) : Util.alpha(root.foreground, 0.05))
    border.width: isCurrent ? Math.max(1, Style.hoverBorderWidth) : 0
    border.color: root.accent

    ColumnLayout {
      id: favBody
      anchors.left: parent.left
      anchors.right: parent.right
      anchors.verticalCenter: parent.verticalCenter
      anchors.leftMargin: Style.spacing.md
      anchors.rightMargin: Style.spacing.md
      spacing: metrics.line

      Text {
        id: favLead
        Layout.alignment: Qt.AlignHCenter
        textFormat: Text.PlainText
        text: favTile.row ? (favTile.row.type === "group" ? favTile.row.icon : favTile.row.flag) : ""
        color: favTile.isCurrent ? root.accent : root.foreground
        font.family: root.fontFamily
        font.pixelSize: Style.font.displayLarge
        SequentialAnimation on opacity {
          running: favTile.isCurrent && vpn.connecting && !Style.reduceMotion
          loops: Animation.Infinite
          NumberAnimation { to: 0.3; duration: Style.duration(520); easing.type: Easing.InOutQuad }
          NumberAnimation { to: 1.0; duration: Style.duration(520); easing.type: Easing.InOutQuad }
          onRunningChanged: if (!running) favLead.opacity = 1
        }
      }
      Text {
        Layout.fillWidth: true
        horizontalAlignment: Text.AlignHCenter
        textFormat: Text.PlainText
        text: favTile.row ? String(favTile.row.title || "") : ""
        color: favTile.isCurrent || favTile.hot ? root.accent : root.foreground
        font.family: root.fontFamily
        font.pixelSize: Style.font.bodySmall
        // "United States" shrinks to fit the tile before it elides.
        fontSizeMode: Text.HorizontalFit
        minimumPixelSize: Style.font.caption - 1
        font.bold: true
        elide: Text.ElideRight
      }
    }

    MouseArea {
      id: favMouse
      anchors.fill: parent
      hoverEnabled: true
      acceptedButtons: Qt.LeftButton | Qt.RightButton
      cursorShape: Qt.PointingHandCursor
      onEntered: { root.cursorActive = true; root.area = "favorites"; root.favIndex = favTile.tileIndex }
      onClicked: function(mouse) {
        if (mouse.button === Qt.RightButton) root.toggleFavorite(favTile.row.key)
        else root.chooseRow(favTile.row)
      }
    }

    PanelToolTip {
      visible: favMouse.containsMouse
      text: favTile.isCurrent ? strings.t("tile.disconnect") : strings.t("tile.connect").arg(favTile.row && favTile.row.type === "city" ? strings.t("cityInCountry").arg(favTile.row.title).arg(favTile.row.country) : (favTile.row ? favTile.row.title : ""))
      fontFamily: root.fontFamily
    }
  }

  // A wide tile with a glyph, a title and a line under it.
  component Tile: Rectangle {
    id: tile
    signal clicked()
    signal hovered()
    property string glyph: ""
    property string title: ""
    property string subtitle: ""
    property bool hasCursor: false
    readonly property bool hot: hasCursor || tileMouse.containsMouse
    implicitHeight: tileBody.implicitHeight + 2 * metrics.inset
    radius: Style.cornerRadius
    color: hot ? Util.alpha(root.accent, 0.14) : Util.alpha(root.foreground, 0.05)

    RowLayout {
      id: tileBody
      anchors.left: parent.left
      anchors.right: parent.right
      anchors.verticalCenter: parent.verticalCenter
      anchors.leftMargin: metrics.inset
      anchors.rightMargin: metrics.inset
      spacing: metrics.inset
      Text {
        textFormat: Text.PlainText
        text: tile.glyph
        color: root.accent
        font.family: root.fontFamily
        font.pixelSize: Style.font.heading
      }
      ColumnLayout {
        Layout.fillWidth: true
        spacing: Style.spacing.xxs
        Text {
          Layout.fillWidth: true
          textFormat: Text.PlainText
          text: tile.title
          color: tile.hot ? root.accent : root.foreground
          font.family: root.fontFamily
          font.pixelSize: Style.font.body
          font.bold: true
        }
        Text {
          Layout.fillWidth: true
          textFormat: Text.PlainText
          text: tile.subtitle
          color: root.dim
          font.family: root.fontFamily
          font.pixelSize: Style.font.caption
          wrapMode: Text.WordWrap
        }
      }
    }

    MouseArea {
      id: tileMouse
      anchors.fill: parent
      hoverEnabled: true
      cursorShape: Qt.PointingHandCursor
      onEntered: tile.hovered()
      onClicked: tile.clicked()
    }
  }

  // One row of the Locations list: a header, the recommended server, a
  // country, a city, or a recent server group. The header's text starts
  // where the rows' glyphs do.
  component LocationRow: CursorSurface {
    id: locRow
    property var row: null
    property int rowIndex: 0
    readonly property bool isHeader: row && row.type === "header"
    readonly property bool isCurrent: root.rowIsCurrent(row)
    readonly property bool rowHot: locMouse.containsMouse || hasCursor
    readonly property string leadText: {
      if (!row) return ""
      if (row.type === "quick") return "\u{F140B}"
      if (row.type === "group") return row.icon
      if (row.flag) return row.flag
      if (row.type === "city") return "\u{F034E}"
      return row.type === "country" ? "\u{F01E7}" : ""
    }
    readonly property bool leadIsFlag: !!row && !!row.flag && (row.type === "country" || row.type === "city")
    readonly property string subtitle: {
      if (!row) return ""
      if (row.type === "quick") return strings.t("quick.help")
      if (row.type === "group") return ""
      var parts = []
      if (row.type === "city" && !row.nested) parts.push(row.country)
      if (row.servers > 0) parts.push(strings.tn("servers", row.servers).arg(Commons.I18n.formatNumber(row.servers)))
      if (row.type === "country" && row.cities > 1) parts.push(strings.tn("cities", row.cities).arg(Commons.I18n.formatNumber(row.cities)))
      return parts.join(" · ")
    }

    hasCursor: !isHeader && root.hot("content") && root.view === "locations" && root.locIndex === rowIndex
    current: !isHeader && isCurrent
    foreground: root.foreground
    fill: isHeader ? "transparent" : root.hoverFill
    currentFill: root.selectedFill
    implicitHeight: isHeader ? headerText.implicitHeight + 3 * metrics.row : Math.max(Style.space(40), rowContent.implicitHeight + 3 * metrics.row)

    Text {
      id: headerText
      visible: locRow.isHeader
      anchors.left: parent.left
      anchors.bottom: parent.bottom
      anchors.leftMargin: metrics.inset
      anchors.bottomMargin: Style.spacing.xxs
      textFormat: Text.PlainText
      text: {
        if (!locRow.isHeader) return ""
        if (locRow.row.label === "countries") return strings.tn("header.countries", locRow.row.count).arg(Commons.I18n.formatNumber(locRow.row.count)).toUpperCase()
        return strings.t("header." + locRow.row.label).toUpperCase()
      }
      color: root.label
      font.family: root.fontFamily
      font.pixelSize: Style.font.caption
      font.letterSpacing: 1
    }

    MouseArea {
      id: locMouse
      anchors.fill: parent
      enabled: !locRow.isHeader
      hoverEnabled: true
      cursorShape: Qt.PointingHandCursor
      onEntered: {
        root.cursorActive = true
        root.area = "content"
        root.locIndex = locRow.rowIndex
      }
      onClicked: root.chooseRow(locRow.row)
    }

    RowLayout {
      id: rowContent
      visible: !locRow.isHeader
      anchors.left: parent.left
      anchors.right: parent.right
      anchors.verticalCenter: parent.verticalCenter
      anchors.leftMargin: metrics.inset + (locRow.row && locRow.row.nested ? metrics.nest : 0)
      anchors.rightMargin: metrics.row
      spacing: Style.spacing.xl

      Text {
        id: lead
        Layout.preferredWidth: Style.space(28)
        Layout.alignment: Qt.AlignVCenter
        horizontalAlignment: Text.AlignHCenter
        textFormat: Text.PlainText
        text: locRow.leadText
        color: locRow.isCurrent ? root.accent : root.dim
        font.family: root.fontFamily
        // Flags are pictures and need the room; glyphs stay on the type scale.
        font.pixelSize: locRow.leadIsFlag ? Math.round(Style.font.display * 0.9) : Style.font.heading
        SequentialAnimation on opacity {
          running: locRow.isCurrent && vpn.connecting && !Style.reduceMotion
          loops: Animation.Infinite
          NumberAnimation { to: 0.3; duration: Style.duration(520); easing.type: Easing.InOutQuad }
          NumberAnimation { to: 1.0; duration: Style.duration(520); easing.type: Easing.InOutQuad }
          onRunningChanged: if (!running) lead.opacity = 1
        }
      }

      ColumnLayout {
        Layout.fillWidth: true
        spacing: Style.spacing.hairline
        Text {
          Layout.fillWidth: true
          textFormat: Text.PlainText
          text: locRow.row ? (locRow.row.type === "quick" ? strings.t("quick.title") : String(locRow.row.title || "")) : ""
          color: locRow.isCurrent ? root.accent : root.foreground
          font.family: root.fontFamily
          font.pixelSize: Style.font.body
          font.bold: locRow.isCurrent
          elide: Text.ElideRight
        }
        Text {
          Layout.fillWidth: true
          visible: text !== ""
          textFormat: Text.PlainText
          text: locRow.subtitle
          color: root.dim
          font.family: root.fontFamily
          font.pixelSize: Style.font.caption
          elide: Text.ElideRight
        }
      }

      PanelActionButton {
        // A starred row keeps its star; the others show it on hover.
        visible: locRow.row && locRow.row.type !== "quick"
        opacity: locRow.row && (locRow.row.favorite || locRow.rowHot) ? 1.0 : 0.0
        enabled: opacity > 0
        Behavior on opacity { NumberAnimation { duration: Style.duration(120) } }
        Layout.alignment: Qt.AlignVCenter
        iconText: locRow.row && locRow.row.favorite ? "\u{F04CE}" : "\u{F04D2}"
        tooltipText: locRow.row && locRow.row.favorite ? strings.t("favorite.remove") : strings.t("favorite.add")
        foreground: locRow.row && locRow.row.favorite ? root.accent : root.foreground
        fontFamily: root.fontFamily
        onClicked: root.toggleFavorite(locRow.row.key)
      }

      PanelActionButton {
        visible: locRow.row && locRow.row.type === "country" && locRow.row.expandable === true
        Layout.alignment: Qt.AlignVCenter
        iconText: locRow.row && locRow.row.expanded ? "\u{F0140}" : "\u{F0142}"
        tooltipText: locRow.row && locRow.row.expanded ? strings.t("cities.hide") : strings.t("cities.show")
        foreground: root.foreground
        fontFamily: root.fontFamily
        onClicked: root.toggleExpand(locRow.row.target.code)
      }

      // A Recent row can be dropped from Recent. The cross shows with the
      // star, on hover or under the cursor, at the far end like a dismiss.
      PanelActionButton {
        visible: locRow.row && locRow.row.recent === true
        opacity: locRow.rowHot ? 1.0 : 0.0
        enabled: opacity > 0
        Behavior on opacity { NumberAnimation { duration: Style.duration(120) } }
        Layout.alignment: Qt.AlignVCenter
        iconText: "\u{F0156}"
        tooltipText: strings.t("recent.remove")
        foreground: root.foreground
        fontFamily: root.fontFamily
        onClicked: root.forgetRecent(locRow.row.key)
      }
    }
  }
}
