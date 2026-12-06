import QtQuick
import QtQuick.Layouts
import Quickshell
import qs.Commons
import qs.Commons as Commons
import qs.Ui
import "Catalog.js" as Catalog
import "Cli.js" as Cli
import "Cursor.js" as Cursor
import "Labels.js" as Labels
import "Rows.js" as Rows

// NordVPN in the Omarchy bar: an icon that shows the connection, and a
// keyboard-driven panel with a live world map, the connection's numbers,
// favorites as tiles, and every country and city Nord has.
Panel {
  id: root
  ipcTarget: "imurashka.nordvpn"
  // The ShellIpc below serves the target, with more calls than the base's.
  manageIpc: false

  Commons.Translations { id: translations; directory: Qt.resolvedUrl("../texts") }

  // What the view files (LocationsView.qml and the rest) read through their
  // `panel` property.
  property alias strings: translations
  property alias vpn: service
  property alias metrics: layoutMetrics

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
  readonly property Item locationList: panel.loadedContent ? panel.loadedContent.locationList : null
  readonly property Item settingsFlick: panel.loadedContent ? panel.loadedContent.settingsFlick : null
  readonly property Item specialtyFlick: panel.loadedContent ? panel.loadedContent.specialtyFlick : null
  readonly property Item panelFlick: panel.loadedContent ? panel.loadedContent.panelFlick : null

  // The keyboard cursor (Cursor.js): the area it is in, and in each area
  // the item it is on.
  property string view: "locations"
  property string area: "content"
  property bool cursorActive: false
  // Sign out waits for a yes in the dialog.
  property bool confirmingSignOut: false
  property int pauseIndex: 0
  property int favIndex: 0
  property int locIndex: 0
  property int groupIndex: 0
  property int settingIndex: 0
  property int protocolIndex: 0
  property string query: ""
  property string expandedCode: ""

  readonly property color foreground: bar ? bar.foreground : Commons.Color.foreground
  readonly property color urgent: bar ? bar.urgent : Commons.Color.urgent
  readonly property color accent: Commons.Color.accent
  readonly property color dim: Qt.darker(foreground, 1.55)
  readonly property color label: Qt.darker(foreground, 1.5)
  readonly property string fontFamily: bar ? bar.fontFamily : Style.font.family
  readonly property color selectedFill: bar ? Style.selectedFillFor(bar.foreground, Commons.Color.accent) : "transparent"

  readonly property var favorites: arrayOf(setting("favorites", []))
  readonly property var recents: arrayOf(setting("recent", []))
  readonly property string lastTargetKey: String(setting("lastTarget", "r"))

  readonly property string setupHelp: Labels.setupHelp(vpn, tr)
  readonly property bool ready: setupHelp === "" && vpn.loggedIn !== false
  readonly property bool showPause: ready && (vpn.connected || vpn.paused)
  // The catalog with the countries named and sorted in the UI language.
  readonly property var catalog: Catalog.localize(vpn.catalog, function(c) { return Labels.countryName(c.code, c.name, root.tr) })
  readonly property var rows: Rows.locationRows(catalog, query, favorites, recents, expandedCode, vpn.layoutKeys)
  // A query that finds nothing may be typed on the wrong layout: read them.
  readonly property bool searchMissed: query.trim() !== "" && rows.length === 0
  onSearchMissedChanged: if (searchMissed) vpn.readLayouts()
  readonly property var favTiles: Rows.favoriteRows(catalog, favorites)
  readonly property var groupRows: vpn.groups.map(function(g) { return Rows.groupRow(g, root.favorites) })
  readonly property int favColumns: 4
  readonly property var toggleIds: Object.keys(Cli.OPTIONS)
  readonly property var settingIds: toggleIds.concat(["protocol", "account"])
  readonly property var protocols: Labels.protocols(tr)
  readonly property var pauseOptions: Labels.pauseOptions(vpn.paused, tr)
  readonly property var tabOptions: Labels.tabs(tr)
  readonly property var areas: Cursor.areas(vpn, showPause, favTiles.length)

  readonly property var lastTarget: Catalog.targetFromKey(lastTargetKey, vpn.catalog) || { kind: "recommended" }
  readonly property var pendingTarget: vpn.pendingKey !== "" ? Catalog.targetFromKey(vpn.pendingKey, vpn.catalog) : null

  readonly property var place: Labels.place(vpn, pendingTarget, lastTarget, tr)
  readonly property var stats: Labels.stats(vpn, tr)
  readonly property string barGlyph: Labels.barGlyph(vpn)
  readonly property string tooltip: Labels.tooltip(vpn, place.title, tr)

  function arrayOf(value) { return value instanceof Array ? value : [] }

  function rowIsCurrent(row) { return Rows.isCurrent(row, vpn) }

  function saveSettings(patch) {
    if (!root.bar || !root.bar.shell || typeof root.bar.shell.updateEntryInline !== "function") return
    var entry = { id: root.moduleName }
    for (var key in settings) if (key !== "id") entry[key] = settings[key]
    for (var p in patch) entry[p] = patch[p]
    root.bar.shell.updateEntryInline(root.moduleName, entry)
  }

  function toggleFavorite(key) {
    if (!key || key === "r") return
    saveSettings({ favorites: Rows.toggleKey(favorites, key) })
  }

  // Drops a place from Recent; the next older one takes its row.
  function forgetRecent(key) {
    if (key) saveSettings({ recent: recents.filter(function(k) { return k !== key }) })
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

  function activateSetting(id) {
    if (id === "protocol") vpn.setProtocol(protocols[protocolIndex].value)
    else if (id === "account") confirmingSignOut = true
    else if (id === "autoconnect") vpn.setAutoConnect(!vpn.vpnSettings.autoConnect, root.lastTarget)
    else vpn.setOption(id, !Cli.optionOn(vpn.vpnSettings, id))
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

  // Mouse over an item puts the cursor on it: pointAt("favorites", { favIndex: 2 }).
  function pointAt(name, indexes) {
    cursorActive = true
    area = name
    for (var k in indexes) root[k] = indexes[k]
  }

  function cursorState() {
    return { active: cursorActive, area: area, view: view, pauseIndex: pauseIndex, favIndex: favIndex, locIndex: locIndex,
      groupIndex: groupIndex, settingIndex: settingIndex, protocolIndex: protocolIndex, expandedCode: expandedCode }
  }

  function cursorPage() {
    return { areas: areas, tabs: tabOptions.map(function(o) { return o.value }), pause: pauseOptions.map(function(o) { return o.value }),
      favTiles: favTiles, favColumns: favColumns, rows: rows, groups: groupRows, settingIds: settingIds,
      protocolCount: protocols.length, currentProtocol: Labels.protocolIndex(vpn.vpnSettings.protocol) }
  }

  // Takes a cursor from Cursor.js, then scrolls to it.
  function applyCursor(c) {
    var areaChanged = c.area !== area
    cursorActive = c.active
    area = c.area
    pauseIndex = c.pauseIndex
    favIndex = c.favIndex
    groupIndex = c.groupIndex
    settingIndex = c.settingIndex
    protocolIndex = c.protocolIndex
    expandedCode = c.expandedCode
    // After expandedCode, so the rows are the new ones.
    locIndex = c.locIndex
    setView(c.view)
    if (areaChanged) scrollAreaIntoView()
    if (area === "content") scrollToCursor()
  }

  function moveCursor(dx, dy) { applyCursor(Cursor.move(cursorState(), cursorPage(), dx, dy)) }

  function activateCursor() {
    var a = Cursor.activate(cursorState(), cursorPage())
    if (!a) return
    if (a.action === "setup") vpn.setup()
    else if (a.action === "login") vpn.login()
    else if (a.action === "power") powerToggle()
    else if (a.action === "pause") choosePause(a.value)
    else if (a.action === "choose") chooseRow(a.row)
    else if (a.action === "setting") activateSetting(a.id)
  }

  function favoriteCursor() { toggleFavorite(Cursor.favoriteKey(cursorState(), cursorPage())) }

  // Up, Down or Enter (dy 0) in the search field.
  function searchStep(dy) {
    applyCursor(Cursor.searchStep(cursorState(), cursorPage(), dy))
    // Up from the list's first row leaves the field for the rest of the page.
    if (area !== "content" && keyCatcher) keyCatcher.forceActiveFocus()
  }

  // x, Delete or Shift+Delete on a Recent row.
  function forgetCursor() { forgetRecent(Cursor.recentKey(cursorState(), cursorPage())) }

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
      confirmingSignOut = false
    }
  }

  onQueryChanged: {
    locIndex = Math.max(0, Rows.firstSelectable(rows))
    area = "content"
    cursorActive = query.trim() !== ""
    if (locationList) locationList.positionViewAtBeginning()
  }
  // After the page changes under the cursor. While the panel is being built,
  // one of these lists can change before the others have a value.
  function fitCursor() {
    if (!areas || !rows || !favTiles) return
    var c = Cursor.fit(cursorState(), cursorPage())
    area = c.area
    locIndex = c.locIndex
    favIndex = c.favIndex
  }
  onRowsChanged: fitCursor()
  onAreasChanged: fitCursor()
  onFavTilesChanged: fitCursor()

  Service {
    id: service
    settings: root.settings
    panelOpen: root.opened
    onConnectedTarget: function(key, ok) {
      if (!ok || key === "") return
      root.saveSettings({ lastTarget: key, recent: Rows.pushRecent(root.recents, key, 6) })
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
      var t = key === "" ? root.lastTarget : Catalog.targetFromKey(key, vpn.catalog)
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
    active: vpn.blocked || vpn.problem !== ""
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
    id: layoutMetrics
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

  // The panel. Every block is a file of its own (or a component at the end
  // of this one), and the page lists them in order, like the sections of an
  // HTML page. Each file gets this Panel as `panel`:
  //
  //   page
  //     hero          the state and the power switch
  //     MapCard       the world map
  //     PlaceRow      where you are, and pause
  //     StatGrid      the connection's numbers, or the switches that matter
  //     message       an error or what is going on
  //     setup         a tile while NordVPN cannot work: not installed, daemon down, no access
  //     sign-in       a tile while signed out
  //     FavoriteGrid  favorites as tiles
  //     Tabs          Locations, Specialty, Settings
  //     the tab       LocationsView, SpecialtyView or SettingsView
  //     KeyHints      the keys of the tab
  KeyboardPanel {
    id: panel
    anchorItem: button
    owner: root
    bar: root.bar
    open: root.opened
    // KeyboardPanel focuses this after every open, after our own code, so it
    // must be the search field whenever the Locations tab shows one.
    focusTarget: root.view === "locations" && root.ready && root.searchField ? root.searchField : panel.loadedContent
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
      blocked: root.confirmingSignOut

      ConfirmDialog {
        anchors.fill: parent
        z: 20
        opened: root.confirmingSignOut
        message: root.strings.t("account.signOutConfirm")
        confirmText: root.strings.t("account.signOut")
        foreground: root.foreground
        fontFamily: root.fontFamily
        onOpenedChanged: {
          selectedIndex = 1
          if (opened) forceActiveFocus()
          else keyCatcher.forceActiveFocus()
        }
        Keys.onPressed: function(event) {
          handleKey(event)
          event.accepted = true
        }
        onCanceled: root.confirmingSignOut = false
        onConfirmed: {
          root.confirmingSignOut = false
          vpn.logout()
        }
      }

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
        panel: root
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
            // The protocol goes on the state line: the hero's detail pill sits
            // high beside the switch and breaks the header's symmetry.
            meta: Labels.heroMeta(vpn, root.ready, root.tr)
            foreground: root.foreground
            fontFamily: root.fontFamily
            iconOpacity: vpn.connected ? 1.0 : 0.6
            iconComponent: Component {
              Text {
                id: heroGlyph
                textFormat: Text.PlainText
                text: root.barGlyph
                color: vpn.blocked || vpn.problem !== "" ? root.urgent : (vpn.connected ? root.accent : root.foreground)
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
                onHovered: function(on) { if (on) root.pointAt("hero") }
                onToggled: root.powerToggle()

                PanelToolTip {
                  visible: powerSwitch.containsMouse
                  text: Labels.powerTooltip(vpn, root.lastTarget, root.tr)
                  fontFamily: hero.fontFamily
                }
              }
            }
          }

          MapCard { panel: root; Layout.fillWidth: true; visible: vpn.installed }
          PlaceRow { panel: root; Layout.fillWidth: true; visible: root.ready }
          StatGrid { panel: root; Layout.fillWidth: true; visible: root.ready }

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

          // Not installed, daemon down or no access: one tile that runs
          // Omarchy's NordVPN installer in a terminal.
          Tile {
            Layout.fillWidth: true
            visible: root.setupHelp !== ""
            glyph: "\u{F0493}"
            title: strings.t("setup.title")
            subtitle: root.setupHelp
            hasCursor: root.hot("setup")
            onHovered: root.pointAt("setup")
            onClicked: vpn.setup()
          }

          // Signed out: one tile that opens the login in a terminal.
          Tile {
            Layout.fillWidth: true
            visible: root.setupHelp === "" && vpn.loggedIn === false
            glyph: "\u{F0009}"
            title: strings.t("signin.title")
            subtitle: strings.t("signin.help")
            hasCursor: root.hot("signin")
            onHovered: root.pointAt("signin")
            onClicked: vpn.login()
          }

          PanelSeparator { Layout.fillWidth: true; visible: favoriteGrid.visible; foreground: root.foreground }
          FavoriteGrid { panel: root; id: favoriteGrid; Layout.fillWidth: true; visible: root.ready && root.favTiles.length > 0 }

          PanelSeparator { Layout.fillWidth: true; visible: root.ready; foreground: root.foreground }
          Tabs { panel: root; Layout.fillWidth: true; visible: root.ready }

          // The tabs are one height, so the panel keeps its size from tab to tab.
          LocationsView { panel: root; id: locationsView; Layout.fillWidth: true; Layout.preferredHeight: metrics.tabHeight; visible: root.ready && root.view === "locations" }
          SpecialtyView { panel: root; id: specialtyView; Layout.fillWidth: true; Layout.preferredHeight: metrics.tabHeight; visible: root.ready && root.view === "specialty" }
          SettingsView { panel: root; id: settingsView; Layout.fillWidth: true; Layout.preferredHeight: metrics.tabHeight; visible: root.ready && root.view === "settings" }

          KeyHints { Layout.fillWidth: true; visible: root.ready }
        }
      }
    }
  }

  // The keys of the tab on show, under everything.
  component KeyHints: Text {
    textFormat: Text.PlainText
    text: Labels.keyHints(root.view, root.tr)
    color: root.dim
    font.family: root.fontFamily
    font.pixelSize: Style.font.caption
    horizontalAlignment: Text.AlignHCenter
    wrapMode: Text.WordWrap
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

}
