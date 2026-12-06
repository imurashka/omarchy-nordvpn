import QtQuick
import QtQuick.Controls
import QtQuick.Layouts
import Quickshell
import qs.Commons
import qs.Commons as Commons
import qs.Ui
import "Catalog.js" as Catalog
import "Cli.js" as Cli
import "Cursor.js" as Cursor
import "Geo.js" as Geo
import "Labels.js" as Labels
import "Rows.js" as Rows

// NordVPN in the Omarchy bar: an icon that shows the connection, and a
// keyboard-driven panel with a live world map, the connection's numbers,
// favorites as tiles, and every country and city Nord has.
Panel {
  id: root

  Commons.Translations { id: strings; directory: Qt.resolvedUrl("i18n") }

  // The translator the JS modules take (see Labels.js). Each call reads
  // `strings` inside the binding that makes it, so a language switch
  // re-renders the text.
  readonly property var tr: ({
    t: function(key) {
      var s = strings.t(key)
      for (var i = 1; i < arguments.length; i++) s = s.arg(arguments[i])
      return s
    },
    tn: function(key, count) {
      var s = strings.tn(key, count)
      for (var i = 2; i < arguments.length; i++) s = s.arg(arguments[i])
      return s
    },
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
  readonly property color hoverFill: bar ? Style.hoverFillFor(bar.foreground, Commons.Color.accent) : "transparent"
  readonly property color selectedFill: bar ? Style.selectedFillFor(bar.foreground, Commons.Color.accent) : "transparent"

  readonly property var favorites: arrayOf(setting("favorites", []))
  readonly property var recents: arrayOf(setting("recent", []))
  readonly property string lastTargetKey: String(setting("lastTarget", "r"))

  readonly property bool ready: vpn.installed && vpn.loggedIn !== false
  readonly property bool showPause: ready && (vpn.connected || vpn.paused)
  readonly property var rows: Rows.locationRows(vpn.catalog, query, favorites, recents, expandedCode)
  readonly property var favTiles: Rows.favoriteRows(vpn.catalog, favorites)
  readonly property var groupRows: vpn.groups.map(function(g) { return Rows.groupRow(g, root.favorites) })
  readonly property int favColumns: 4
  readonly property var settingIds: ["killswitch", "autoconnect", "lan-discovery", "protection", "post-quantum", "notify", "tray", "protocol", "account"]
  readonly property var toggleIds: ["killswitch", "autoconnect", "lan-discovery", "protection", "post-quantum", "notify", "tray"]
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
    else if (id === "account") vpn.logout()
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
    if (a.action === "login") vpn.login()
    else if (a.action === "power") powerToggle()
    else if (a.action === "pause") choosePause(a.value)
    else if (a.action === "choose") chooseRow(a.row)
    else if (a.action === "setting") activateSetting(a.id)
  }

  function favoriteCursor() { toggleFavorite(Cursor.favoriteKey(cursorState(), cursorPage())) }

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
    id: vpn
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
            onHovered: root.pointAt("signin")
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
      home: Geo.homeFromZone(vpn.zonePath, vpn.catalog)
      server: Geo.serverPlace(vpn, root.pendingTarget)
      markers: Geo.favoritePlaces(vpn.catalog, root.favTiles)
      mode: Geo.mapMode(vpn)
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
        onHovered: function(index, on) { if (on) root.pointAt("pause", { pauseIndex: index }) }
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
        onHovered: function(on) { if (on) root.pointAt("tabs") }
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
          root.applyCursor(Cursor.searchStep(root.cursorState(), root.cursorPage(), event.key === Qt.Key_Down ? 1 : -1))
          event.accepted = true
        } else if (event.key === Qt.Key_Return || event.key === Qt.Key_Enter) {
          if (!root.cursorActive) root.applyCursor(Cursor.searchStep(root.cursorState(), root.cursorPage(), 0))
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
            readonly property var row: root.groupRows[index]
            Layout.fillWidth: true
            glyph: row.icon
            title: row.title
            description: strings.t("group." + modelData, "")
            current: root.rowIsCurrent(row)
            pulsing: current && vpn.connecting
            hasCursor: root.hot("content") && root.view === "specialty" && root.groupIndex === index
            onHovered: root.pointAt("content", { groupIndex: index })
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
    function pointAt(id) { root.pointAt("content", { settingIndex: root.settingIds.indexOf(id) }) }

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
          description: modelData === "autoconnect" ? Labels.autoConnectText(vpn.vpnSettings, root.lastTarget, root.tr) : strings.t("setting." + modelData + ".help")
          hasCursor: settingsBox.cursorOn(modelData)
          onHovered: settingsBox.pointAt(modelData)
          onClicked: root.activateSetting(modelData)
          // The card owns the click; the switch only shows the state.
          trailing: Component {
            ToggleSwitch {
              checked: Cli.optionOn(vpn.vpnSettings, toggleCard.modelData)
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
            cursorIndex: protocolCard.hasCursor ? root.protocolIndex : -1
            onHovered: function(index, on) { if (on) { settingsBox.pointAt("protocol"); root.protocolIndex = index } }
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
    text: Labels.keyHints(root.view, root.tr)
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
      onEntered: root.pointAt("favorites", { favIndex: favTile.tileIndex })
      onClicked: function(mouse) {
        if (mouse.button === Qt.RightButton) root.toggleFavorite(favTile.row.key)
        else root.chooseRow(favTile.row)
      }
    }

    PanelToolTip {
      visible: favMouse.containsMouse
      text: Labels.tileTooltip(favTile.row, favTile.isCurrent, root.tr)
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
    readonly property string leadText: Rows.lead(row)
    readonly property bool leadIsFlag: Rows.leadIsFlag(row)
    readonly property string subtitle: Rows.subtitle(row, root.tr)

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
      text: locRow.isHeader ? Rows.title(locRow.row, root.tr).toUpperCase() : ""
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
      onEntered: root.pointAt("content", { locIndex: locRow.rowIndex })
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
          text: Rows.title(locRow.row, root.tr)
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
