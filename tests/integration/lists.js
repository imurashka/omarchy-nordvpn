.pragma library
.import "common.js" as C

// The Favorites and Locations tabs and the search. A row is the fastest
// server, a country, a city or a server group; a current row is the
// connection (accent glyph, bold title). The rows come from Rows.js
// and Catalog.js.

function row(t, title) { return t.panel.rows[C.rowIndex(t, title)] }
function sub(t, title) { var r = row(t, title); return r ? C.subtitle(t, r) : "<no row>" }
function search(t, q) { t.type(q) }
var FRANKFURT = ["SERVER=Germany #1234", "HOST=de1234.nordvpn.com", "COUNTRY=Germany", "CITY=Frankfurt"]

var cases = [
  // Favorites tab
  { id: "FAV-01", state: "off", title: "Fastest server, the favorites, Recent, the recent places", run: function(t) {
    t.eq(C.rowTitles(t), ["Fastest server", "Poland", "United Kingdom", "New York", "# recent", "Netherlands", "Double VPN", "Germany", "Sweden", "Tokyo"], "rows")
    t.check(["Poland", "United Kingdom", "New York"].every(function(s) { return row(t, s) && row(t, s).favorite }), "favorites not starred")
  } },
  { id: "FAV-03", state: "off", settings: { favorites: ["c:PL"], recent: [] }, title: "Favorites only: no Recent header", run: function(t) {
    t.check(C.rowTitles(t).indexOf("# recent") === -1, "Recent header")
  } },
  { id: "FAV-04", state: "off", settings: { favorites: [], recent: ["c:DE"] }, title: "Recent only", run: function(t) {
    C.setView(t, "favorites")
    var rows = C.rowTitles(t).filter(function(s) { return s !== "Fastest server" })
    t.eq(rows, ["# recent", "Germany"], "rows")
  } },
  { id: "FAV-27", state: "off", settings: { favorites: ["c:PL", "c:GB", "c:DE"], recent: [] }, title: "A double click on a star of Favorites takes out that place only; a click later takes out the next one", run: function(t) {
    C.setView(t, "favorites"); t.wait(100)
    var star = t.find(function(i) { return i.objectName === "rowStar" && i.visible && i.parent.parent === t.row("Poland") }), page = t.panel.keyCatcher
    var p = star.mapToItem(page, star.width / 2, star.height / 2)
    t.move(page, p.x - 1, p.y); t.wait(30); t.move(page, p.x, p.y); t.wait(30)
    t.clickAt(page, p.x, p.y); t.wait(80); t.clickAt(page, p.x, p.y); t.wait(100)
    t.eq(t.settings.favorites, ["c:GB", "c:DE"], "after a double click")
    t.wait(500); t.clickAt(page, p.x, p.y); t.wait(100)
    t.eq(t.settings.favorites, ["c:DE"], "after a click later")
  } },
  { id: "FAV-05", state: "off", settings: { favorites: [], recent: [] }, title: "Empty Favorites: Fastest server and how to add a place", run: function(t) {
    t.key(Qt.Key_Down); t.key(Qt.Key_Down); t.key(Qt.Key_1, Qt.AltModifier); t.wait(200)
    t.eq(t.panel.view, "favorites", "tab")
    t.eq(C.rowTitles(t)[0], "Fastest server", "first row")
    t.check(t.texts().some(function(s) { return /star/i.test(s) && s.length > 20 }), "no line on how to add a place")
  } },
  { id: "FAV-06", state: "off", title: "A favorite country row", run: function(t) {
    C.setView(t, "favorites")
    var item = t.row("United Kingdom")
    t.check(item, "no United Kingdom row")
    if (!item) return
    t.check(C.textItem(t, "United Kingdom", item), "no country title")
    t.check(C.textItem(t, "🇬🇧", item), "no United Kingdom flag")
    var counts = item.row.servers + " servers · " + item.row.cities + " cities"
    t.check(C.textItem(t, counts, item), "no server and city counts")
    t.check(t.find(function(i) { return i.iconText === "\u{F0142}" && i.parent.parent === item && i.visible }), "no chevron")
  } },
  { id: "FAV-07", state: "off", title: "A favorite city row", run: function(t) {
    t.check(/^United States · \d+ servers$/.test(sub(t, "New York")) && row(t, "New York").flag === "🇺🇸", "row " + sub(t, "New York"))
  } },
  { id: "FAV-08", state: "off", title: "A recent group row", run: function(t) {
    var r = row(t, "Double VPN")
    t.check(r && r.icon === "\u{F0D3C}" && sub(t, "Double VPN") === "", "row")
  } },
  { id: "FAV-09", state: "off", title: "Click Poland connects", run: function(t) {
    t.clearCalls(); C.clickRow(t, "Poland")
    t.check(C.called(t, "nordvpn connect pl"), "calls " + t.calls())
    t.check(C.state(t, "connected") && t.vpn.status.country === "Poland", "not connected to Poland: " + t.vpn.connectionState + " " + t.vpn.status.country)
  } },
  { id: "FAV-10", state: "connected", title: "Connected to Poland: its row is current", run: function(t) {
    t.check(C.isCurrent(t, "Poland"), "not current")
  } },
  { id: "FAV-11", state: "connected", title: "Click the current Poland connects to it again, and it stays current", run: function(t) {
    C.connectsAgain(t, "nordvpn connect pl", function() { C.clickRow(t, "Poland") })
    t.check(C.isCurrent(t, "Poland"), "not current")
  } },
  { id: "FAV-12", state: "off", settings: { favorites: ["c:DE"], recent: [] }, title: "The chevron opens the cities; the list stays", run: function(t) {
    var item = t.find(function(i) { return i.row && i.row.title === "Germany" && i.rowIndex !== undefined })
    var chevron = item ? t.findAll(function(i) { return i.iconText === "\u{F0142}" && i.visible })[0] : null
    t.click(chevron)
    t.eq(t.panel.openPath, "c:DE", "open")
    t.check(C.rowTitles(t).indexOf("Berlin") > C.rowIndex(t, "Germany") && row(t, "Berlin").depth === 1, "cities not under it")
  } },
  { id: "FAV-23", state: "off", settings: { favorites: ["c:DE", "c:AD", "t:US:New York"], recent: [] }, title: "The stars stand in one column, with or without a chevron", run: function(t) {
    var xs = ["Germany", "Andorra", "New York"].map(function(title) {
      var star = t.find(function(i) { return i.iconText === "\u{F04CE}" && i.parent.parent === t.row(title) })
      return star ? Math.round(star.mapToItem(null, 0, 0).x) : title + ": no star"
    })
    t.eq([xs[1], xs[2]], [xs[0], xs[0]], "star x")
  } },
  { id: "FAV-28", state: "off", settings: { favorites: ["c:PL", "s:pl318"], recent: [] }, title: "The two lines of a server stand as high in its row as those of a place", run: function(t) {
    function lines(name) {
      return t.findAll(function(i) { return i.objectName === name && i.visible && i.text !== "" }).map(function(i) {
        for (var item = i; item.rowIndex === undefined;) item = item.parent
        return i.mapToItem(item, 0, i.baselineOffset).y
      })
    }
    ;["rowTitle", "rowDescription"].forEach(function(name) {
      var ys = lines(name)
      t.eq([ys.length, ys.filter(function(y) { return y !== ys[0] })], [3, []], name)
    })
  } },
  { id: "FAV-13", state: "off", settings: { favorites: ["c:DE"], recent: [] }, title: "Click a city under a favorite country", run: function(t) {
    C.toggleRow(t, "Germany"); t.wait(150)
    t.clearCalls(); C.clickRow(t, "Berlin")
    t.check(C.called(t, "nordvpn connect Germany Berlin"), "calls " + t.calls())
  } },
  { id: "FAV-14", state: "off", title: "Unstar New York", run: function(t) {
    var star = t.findAll(function(i) { return i.iconText === "\u{F04CE}" && i.visible && i.parent && i.parent.parent && i.parent.parent.row && i.parent.parent.row.title === "New York" })[0]
    t.click(star)
    t.eq(t.settings.favorites, ["c:PL", "c:GB"], "favorites")
    t.check(C.rowIndex(t, "New York") === -1, "New York still listed")
  } },
  { id: "FAV-15", state: "off", title: "Star Sweden from Recent", run: function(t) {
    t.panel.toggleFavorite("c:SE"); t.wait(150)
    t.eq(t.settings.favorites, ["c:PL", "c:GB", "t:US:New York", "c:SE"], "favorites")
    t.check(C.rowIndex(t, "Sweden") < C.rowIndex(t, "# recent"), "Sweden under Recent")
  } },
  { id: "FAV-16", state: "off", title: "51 favorites: the newest stays, the oldest goes", run: function(t) {
    var codes = t.panel.catalog.map(function(c) { return "c:" + c.code }).filter(function(k) { return k !== "c:ZW" })
    var fifty = codes.slice(0, 50)
    t.rebuild({ settings: { favorites: fifty, recent: [] } })
    t.panel.toggleFavorite("c:ZW"); t.wait(150)
    t.eq([t.settings.favorites.length, t.settings.favorites.indexOf("c:ZW") !== -1, t.settings.favorites[0]], [50, true, fifty[1]], "count, newest kept, oldest dropped")
  } },
  { id: "FAV-17", state: "off", settings: { favorites: ["c:XX", "c:PL", "t:DE:Atlantis"], recent: [] }, title: "A favorite whose place left the catalog", run: function(t) {
    t.check(C.rowIndex(t, "Poland") !== -1, "list broke")
    t.panel.toggleFavorite("c:GB"); t.wait(100)
    t.eq(t.settings.favorites, ["c:XX", "c:PL", "t:DE:Atlantis", "c:GB"], "saved keys")
  } },
  { id: "FAV-18", state: "off", catalog: "names", title: "Names-only catalog: the favorites show, or the tab says the server list is missing", run: function(t) {
    t.until(function() { return t.vpn.catalog.length > 0 }, 3000)
    C.setView(t, "favorites")
    t.check(C.rowIndex(t, "Poland") !== -1 || t.shows("No server list yet") || t.shows("Loading the server list…"), "favorites gone: " + JSON.stringify(C.rowTitles(t)))
  } },
  { id: "FAV-19", state: "off", title: "A star is saved to the shell and kept after a restart", run: function(t) {
    t.panel.toggleFavorite("c:SE"); t.wait(150)
    // What the shell writes to shell.json is what the panel gets after a restart.
    var saved = JSON.parse(JSON.stringify(t.settings))
    t.eq(saved.favorites, ["c:PL", "c:GB", "t:US:New York", "c:SE"], "saved favorites")
    t.rebuild({ settings: saved })
    t.check(row(t, "Sweden") && row(t, "Sweden").favorite && C.rowIndex(t, "Sweden") < C.rowIndex(t, "# recent"), "Sweden not a favorite: " + JSON.stringify(C.rowTitles(t)))
  } },
  { id: "FAV-20", state: "off", title: "The fastest server never shows under Recent", run: function(t) {
    t.key(Qt.Key_Return); C.state(t, "connected"); t.wait(200)
    var recent = C.rowTitles(t).slice(C.rowIndex(t, "# recent") + 1)
    t.check(recent.indexOf("Fastest server") === -1, "listed")
  } },
  { id: "FAV-21", state: "off", settings: { favorites: [], recent: [] }, title: "A group connected through Specialty shows under Recent", run: function(t) {
    C.setView(t, "specialty"); t.click(C.groupItem(t, "Onion Over VPN")); C.state(t, "connected"); t.wait(200)
    C.setView(t, "favorites")
    var r = row(t, "Onion Over VPN")
    t.check(r && r.icon === "\u{F05F9}" && C.rowIndex(t, "Onion Over VPN") > C.rowIndex(t, "# recent"), "rows " + JSON.stringify(C.rowTitles(t)))
  } },
  { id: "FAV-22", state: "connected", vars: FRANKFURT, title: "From Favorites, ↓ to Fastest server, Enter", run: function(t) {
    t.key(Qt.Key_Down); t.key(Qt.Key_Down)
    t.eq(C.rowTitles(t)[t.panel.locIndex], "Fastest server", "cursor")
    t.clearCalls(); t.key(Qt.Key_Return)
    t.check(C.called(t, "nordvpn connect") && t.calls().indexOf("nordvpn connect") !== -1, "calls " + t.calls())
  } },

  // Locations tab
  { id: "LOC-01", state: "off", title: "Fastest server, the countries header, every country", run: function(t) {
    C.setView(t, "locations")
    var r = t.panel.rows
    t.check(r[0].type === "quick" && C.subtitle(t, r[0]) === "The one NordVPN recommends right now", "first row")
    t.check(r[1].type === "header" && r[1].count === t.vpn.catalog.length && C.title(t, r[1]) === t.vpn.catalog.length + " countries", "header")
    t.eq(r.length - 2, t.vpn.catalog.length, "countries")
  } },
  { id: "LOC-02", state: "off", title: "Sorted by English name", run: function(t) {
    C.setView(t, "locations")
    var names = t.panel.rows.slice(2).map(function(r) { return r.title })
    var sorted = names.slice().sort(function(a, b) { return a.localeCompare(b) })
    t.eq(names, sorted, "order")
  } },
  { id: "LOC-03", state: "off", language: "ru", title: "Russian: sorted and named in Russian, cities in English", run: function(t) {
    C.setView(t, "locations")
    t.eq(t.panel.rows[2].title, "Австралия", "first country")
    C.toggleRow(t, "Германия"); t.wait(100)
    t.check(C.rowIndex(t, "Berlin") !== -1, "cities translated")
  } },
  { id: "LOC-05", state: "off", title: "Each country row: flag, counts, chevron only with cities", run: function(t) {
    C.setView(t, "locations")
    var bad = t.panel.rows.slice(2).filter(function(r) {
      var s = C.subtitle(t, r)
      return !r.flag || !/servers?/.test(s) || (r.cities > 1) !== r.expandable || (r.cities > 1) !== /cit(y|ies)/.test(s)
    })
    t.eq(bad.map(function(r) { return r.title }), [], "rows")
    ;[["Albania", "🇦🇱", false], ["Germany", "🇩🇪", true]].forEach(function(example) {
      var name = example[0]
      t.panel.locationList.positionViewAtIndex(C.rowIndex(t, name), 1)
      t.wait(100)
      var item = t.row(name)
      t.check(item, "no " + name + " row")
      if (!item) return
      t.check(C.textItem(t, name, item) && C.textItem(t, example[1], item), name + ": no title or flag")
      var description = C.subtitle(t, item.row)
      t.check(C.textItem(t, description, item), name + ": counts are missing")
      var chevron = t.find(function(i) { return i.iconText === "\u{F0142}" && i.parent.parent === item && i.visible })
      t.eq(!!chevron, example[2], name + ": chevron")
    })
  } },
  { id: "LOC-06", state: "off", title: "Singular forms", run: function(t) {
    t.eq([t.panel.tr.tn("header.countries", 1, 1), t.panel.tr.tn("servers", 1, 1), t.panel.tr.tn("cities", 1, 1)], ["1 country", "1 server", "1 city"], "forms")
  } },
  { id: "LOC-07", state: "off", title: "Click Fastest server", run: function(t) {
    C.setView(t, "locations"); t.clearCalls(); C.clickRow(t, "Fastest server")
    t.check(C.called(t, "nordvpn connect") && t.calls().indexOf("nordvpn connect") !== -1, "calls " + t.calls())
    t.check(C.state(t, "connected"), "not connected: " + t.vpn.connectionState)
  } },
  { id: "LOC-08", state: "off", title: "Through Fastest server: it is current, Poland is not", run: function(t) {
    t.key(Qt.Key_Return); C.state(t, "connected")
    C.setView(t, "locations")
    t.eq([C.isCurrent(t, "Fastest server"), C.isCurrent(t, "Poland")], [true, false], "current")
    C.connectsAgain(t, "nordvpn connect", function() { C.clickRow(t, "Fastest server") })
    t.clearCalls(); C.clickRow(t, "Poland")
    t.check(C.called(t, "nordvpn connect pl"), "Poland does not pin: " + t.calls())
  } },
  { id: "LOC-21", state: "off", title: "After a connect from a terminal, Fastest server is no longer current", run: function(t) {
    t.key(Qt.Key_Return); C.state(t, "connected")
    t.fake("connect de"); t.until(function() { return t.vpn.status.country === "Germany" }, 3000)
    C.setView(t, "locations")
    t.eq([C.isCurrent(t, "Fastest server"), C.isCurrent(t, "Germany")], [false, true], "current")
  } },
  { id: "LOC-09", state: "connected", vars: FRANKFURT, title: "Connected to Frankfurt: Germany and Frankfurt are current", run: function(t) {
    C.setView(t, "locations"); C.toggleRow(t, "Germany"); t.wait(100)
    t.eq([C.isCurrent(t, "Germany"), C.isCurrent(t, "Frankfurt")], [true, true], "current")
  } },
  { id: "LOC-10", state: "connected", vars: FRANKFURT, title: "Connected to Frankfurt, click Berlin", run: function(t) {
    C.setView(t, "locations"); C.toggleRow(t, "Germany"); t.wait(100)
    t.clearCalls(); C.clickRow(t, "Berlin")
    t.check(C.called(t, "nordvpn connect Germany Berlin") && C.notCalled(t, "nordvpn disconnect", 10), "calls " + t.calls())
  } },
  { id: "LOC-11", state: "connected", title: "Connected to Warsaw, click Poland: it connects to Poland again", run: function(t) {
    C.setView(t, "locations")
    C.connectsAgain(t, "nordvpn connect pl", function() { C.clickRow(t, "Poland") })
  } },
  { id: "LOC-12", state: "double", title: "Double VPN: the Netherlands row is not current", run: function(t) {
    C.setView(t, "locations")
    t.eq(C.isCurrent(t, "Netherlands"), false, "Netherlands current")
    C.setView(t, "specialty")
    t.check(C.groupItem(t, "Double VPN").isCurrent, "Double VPN's row not current")
  } },
  { id: "LOC-13", state: "off", title: "Fastest server has no star", run: function(t) {
    C.setView(t, "locations")
    var item = t.find(function(i) { return i.rowIndex === 0 && i.row && i.row.type === "quick" })
    var stars = item ? t.findAll(function(i) { return (i.iconText === "\u{F04D2}" || i.iconText === "\u{F04CE}") && i.visible && i.parent && i.parent.parent === item }) : [1]
    t.eq(stars.length, 0, "stars")
  } },
  { id: "LOC-14", state: "off", title: "Star Sweden on Locations: the last favorite", run: function(t) {
    C.setView(t, "locations"); C.cursorTo(t, "Sweden"); t.key(Qt.Key_S, Qt.ControlModifier)
    C.setView(t, "favorites")
    var favs = C.rowTitles(t).slice(0, C.rowIndex(t, "# recent"))
    t.eq(favs[favs.length - 1], "Sweden", "last favorite")
  } },
  { id: "LOC-15", state: "off", title: "Open a country at the bottom: the list stays", run: function(t) {
    C.setView(t, "locations")
    var list = t.panel.locationList
    list.positionViewAtEnd(); t.wait(150)
    var y = list.contentY
    var last = t.panel.rows.filter(function(r) { return r.expandable }).pop()
    t.panel.toggleExpand(last); t.wait(300)
    t.check(list.contentY > y - 3 * 70, "jumped from " + y + " to " + list.contentY)
  } },
  { id: "LOC-20", state: "off", title: "A country opened with the arrow closes the one open above it: the cursor stays on it, and Enter connects there", run: function(t) {
    function on() { return t.panel.cursorActive ? C.rowTitles(t)[t.panel.locIndex] : "none" }
    C.setView(t, "locations")
    C.cursorTo(t, "Germany"); t.key(Qt.Key_Right)
    C.cursorTo(t, "United Kingdom"); t.key(Qt.Key_Right)
    t.eq([t.panel.openPath, on()], ["c:GB", "United Kingdom"], "open, cursor")
    t.clearCalls(); t.key(Qt.Key_Return)
    t.check(C.called(t, "nordvpn connect gb"), "calls " + t.calls())
  } },
  { id: "LOC-16", state: "off", catalog: "none", title: "Empty and loading", run: function(t) {
    // The download that the panel started as it opened.
    t.until(function() { return !t.vpn.catalogLoading }, 3000)
    t.sh("echo 3 >\"$FAKE_NORDVPN_DIR/curl-delay\"")
    t.vpn.refreshDetails(); t.wait(200)
    C.setView(t, "locations")
    t.check(t.shows("Loading the server list…"), "texts " + JSON.stringify(t.texts().slice(-6)))
  } },
  { id: "LOC-17", state: "off", catalog: "none", title: "Empty, not loading", run: function(t) {
    t.until(function() { return !t.vpn.catalogLoading }, 3000)
    C.setView(t, "locations")
    t.check(t.shows("No server list yet"), "message")
  } },
  { id: "LOC-23", state: "off", title: "The server list lands: the first row stays where it is and the list as high as it is; one message under the rows says that it is not there yet, and no header counts 0 countries", run: function(t) {
    var catalog = t.vpn.catalog, views = ["favorites", "locations", "specialty"]
    function places() {
      return views.map(function(view) {
        C.setView(t, view)
        var list = t.panel.locationList
        return [view, list.itemAtIndex(0).mapToItem(t.panel.keyCatcher, 0, 0).y, list.height]
      })
    }
    function messages(view) {
      C.setView(t, view)
      return t.texts().filter(function(s) { return /server list|Star a place|^\d+ countries$/.test(s) })
    }
    t.start("off", { catalog: "none", settings: { favorites: [], recent: [] } })
    t.check(t.until(function() { return !t.vpn.catalogLoading }, 3000), "still loading")
    var before = places()
    t.eq(views.map(messages), views.map(function() { return ["No server list yet"] }), "messages")
    t.vpn.catalog = catalog; t.vpn.catalogFromApi = true; t.wait(150)
    t.eq(places(), before, "tab, y of the first row, height of the list")
    t.eq(views.map(messages), [["Star a place, or connect to one, and it shows here"], [catalog.length + " countries"], []], "messages with a list")
  } },
  { id: "LOC-18", state: "off", catalog: "names", title: "Names only: globe, no counts, connect by name", run: function(t) {
    t.until(function() { return t.vpn.catalog.length > 0 }, 3000)
    C.setView(t, "locations")
    var r = row(t, "United Kingdom")
    t.check(r && !r.flag && C.lead(t, r) === "\u{F01E7}" && C.subtitle(t, r) === "" && !r.expandable, "row")
    t.clearCalls(); C.clickRow(t, "United Kingdom")
    t.check(C.called(t, "nordvpn connect United_Kingdom"), "calls " + t.calls())
  } },
  { id: "LOC-19", state: "off", catalog: "names", title: "Names only: Lao by its CLI name", run: function(t) {
    t.until(function() { return t.vpn.catalog.length > 0 }, 3000)
    C.setView(t, "locations"); t.clearCalls(); C.clickRow(t, "Lao Peoples Democratic Republic")
    t.check(C.called(t, "nordvpn connect Lao_Peoples_Democratic_Republic"), "calls " + t.calls())
  } },

  // Search
  { id: "SRC-01", state: "off", title: "germany", run: function(t) { search(t, "germany"); t.eq(C.rowTitles(t)[0], "Germany", "first") } },
  { id: "SRC-02", state: "off", title: "ger", run: function(t) { search(t, "ger"); t.eq(C.rowTitles(t)[0], "Germany", "first"); t.check(C.rowTitles(t).length > 1, "nothing after Germany") } },
  { id: "SRC-03", state: "off", title: "de: Germany first of the places (its ISO code), then Denmark", run: function(t) {
    search(t, "de")
    var places = C.rowTitles(t).slice(C.rowTitles(t).indexOf("# places") + 1)
    t.eq(places[0], "Germany", "first place"); t.check(places.indexOf("Denmark") > 0, "no Denmark")
  } },
  { id: "SRC-04", state: "off", title: "uk", run: function(t) { search(t, "uk"); t.eq(C.rowTitles(t)[0], "United Kingdom", "first") } },
  { id: "SRC-05", state: "off", language: "ru", title: "ru: герм", run: function(t) { search(t, "герм"); t.eq(C.rowTitles(t)[0], "Германия", "first") } },
  { id: "SRC-06", state: "off", language: "ru", title: "ru: germ", run: function(t) { search(t, "germ"); t.eq(C.rowTitles(t)[0], "Германия", "first") } },
  { id: "SRC-07", state: "off", title: "Accents do not matter: são paulo finds Sao Paulo", run: function(t) { search(t, "são paulo"); t.eq(C.rowTitles(t)[0], "Sao Paulo", "first") } },
  { id: "SRC-08", state: "off", title: "york", run: function(t) { search(t, "york"); t.check(C.rowTitles(t).indexOf("New York") !== -1, "no New York") } },
  { id: "SRC-10", state: "off", layouts: "us,ru", title: "пук on us,ru finds Germany", run: function(t) {
    search(t, "пук"); t.until(function() { return t.panel.rows.length > 0 }, 4000)
    t.eq(C.rowTitles(t)[0], "Germany", "first")
  } },
  { id: "SRC-11", state: "off", layouts: "us,ru", title: "ger is not retyped", run: function(t) {
    search(t, "ger"); t.wait(500)
    t.eq(C.rowTitles(t)[0], "Germany", "first")
    t.check(C.notCalled(t, "hyprctl", 10), "layouts read")
  } },
  { id: "SRC-12", state: "off", title: "One layout: пук finds nothing", run: function(t) {
    search(t, "пук"); t.wait(1500)
    t.check(t.shows("No place or server by that name"), "found " + JSON.stringify(C.rowTitles(t)))
  } },
  { id: "SRC-13", state: "off", title: "double: Specialty servers, Double VPN, no places header", run: function(t) {
    search(t, "double"); t.eq(C.rowTitles(t), ["# specialty", "Double VPN"], "rows")
  } },
  { id: "SRC-14", state: "off", title: "vpn: the groups, then places", run: function(t) {
    search(t, "vpn")
    var r = C.rowTitles(t)
    t.check(r[0] === "# specialty" && r.indexOf("Double VPN") > 0 && r.indexOf("Onion Over VPN") > 0 && r.indexOf("Standard VPN Servers") > 0, "rows " + JSON.stringify(r))
  } },
  { id: "SRC-15", state: "off", title: "onion", run: function(t) { search(t, "onion"); t.check(C.rowTitles(t).indexOf("Onion Over VPN") !== -1, "rows " + C.rowTitles(t)) } },
  { id: "SRC-16", state: "off", title: "obfus: nothing on NordLynx, Obfuscated on NordWhisper", run: function(t) {
    search(t, "obfus")
    var a = C.rowTitles(t).indexOf("Obfuscated")
    t.setVar("PROTOCOL=nordwhisper"); t.vpn.refreshDetails(); t.wait(800)
    t.eq([a, C.rowTitles(t).indexOf("Obfuscated") !== -1], [-1, true], "NordLynx, NordWhisper")
  } },
  { id: "SRC-17", state: "off", title: "Click a result: connects; the query stays", run: function(t) {
    search(t, "ger"); t.clearCalls(); C.clickRow(t, "Germany")
    t.check(C.called(t, "nordvpn connect de"), "calls " + t.calls())
    t.wait(1500)
    t.eq(t.panel.query, "ger", "query")
  } },
  { id: "SRC-18", state: "off", title: "germany, open its cities", run: function(t) {
    search(t, "germany"); t.key(Qt.Key_Right)
    t.eq(C.rowTitles(t).slice(0, 4), ["Germany", "Berlin", "Frankfurt", "Hamburg"], "rows")
  } },
  { id: "SRC-19", state: "off", title: "Settings are not searched", run: function(t) {
    search(t, "kill switch"); var a = t.panel.rows.length
    t.sh(":"); t.panel.searchField.text = ""; search(t, "protocol")
    t.eq([a, t.panel.rows.length], [0, 0], "rows")
  } },
  { id: "SRC-20", state: "off", title: "Search from Settings; clearing brings Settings back", run: function(t) {
    C.setView(t, "settings"); t.key(Qt.Key_Slash); search(t, "ger")
    t.check(t.panel.listView, "results not shown")
    t.key(Qt.Key_Escape)
    t.eq([t.panel.view, t.panel.listView], ["settings", false], "tab")
  } },
  { id: "SRC-21", state: "off", title: "Placeholder", run: function(t) {
    t.eq(t.panel.searchField.placeholderText, "Search places and servers", "placeholder")
  } },
  { id: "SRC-22", state: "off", title: "A long or tagged query", run: function(t) {
    var long = new Array(201).join("a")
    t.panel.searchField.text = long; t.wait(150)
    var a = t.panel.rows.length
    t.panel.searchField.text = "<b>x</b>"; t.wait(150)
    t.eq([a, t.panel.rows.length, t.panel.searchField.text], [0, 0, "<b>x</b>"], "rows and text")
  } },
  { id: "SRC-23", state: "off", vars: ["PQ=disabled"], title: "The protocol is changed in a terminal during a search: the cursor stays on its result, and Enter connects there", run: function(t) {
    search(t, "on")
    C.cursorTo(t, "London")
    var before = t.panel.locIndex
    C.whisperGroups(t)
    t.check(C.rowIndex(t, "London") !== before, "the results did not move: " + C.rowTitles(t))
    t.clearCalls(); t.key(Qt.Key_Return)
    t.check(C.called(t, "nordvpn connect United_Kingdom London"), "calls " + t.calls())
  } },
  { id: "SRC-24", state: "off", title: "netherlands: the country first, then the groups that have it; Enter connects to the country, a click to the group there", run: function(t) {
    search(t, "netherlands")
    t.eq(C.rowTitles(t), ["Netherlands", "# specialty", "Any country › Netherlands", "Onion Over VPN › Netherlands"], "rows")
    t.clearCalls(); t.key(Qt.Key_Return)
    t.check(C.called(t, "nordvpn connect nl") && C.state(t, "connected"), "Enter: calls " + t.calls())
    t.eq(C.currentKeys(t), ["c:NL"], "marked")
    t.clearCalls(); C.clickRow(t, "Any country › Netherlands")
    t.check(C.called(t, "nordvpn connect --group Double_VPN nl"), "click: calls " + t.calls())
  } },
  { id: "SRC-25", state: "off", title: "double neth, and nl double vpn: both ways of Double VPN, out there first and then in there, and Enter connects to the first", run: function(t) {
    ;["nl double vpn", "double neth"].forEach(function(query) {
      t.panel.query = ""; search(t, query)
      t.eq(C.rowTitles(t), ["# specialty", "Any country › Netherlands", "Netherlands › Sweden", "Netherlands › Switzerland", "Netherlands › United Kingdom"], query)
    })
    t.clearCalls(); t.key(Qt.Key_Return)
    t.check(C.called(t, "nordvpn connect --group Double_VPN nl"), "calls " + t.calls())
  } },
  { id: "SRC-26", state: "off", title: "sweden, typed on Specialty with Onion Over VPN open: the open group's Sweden first and under the cursor, the plain one last", run: function(t) {
    C.setView(t, "specialty"); C.toggleRow(t, "Onion Over VPN"); t.wait(100)
    t.type("sweden"); t.wait(150)
    t.eq([C.rowTitles(t), C.cursorKey(t)], [["# specialty", "Onion Over VPN › Sweden", "Any country › Sweden", "# places", "Sweden"], "g:Onion_Over_VPN:SE"], "rows, cursor")
    t.key(Qt.Key_Escape); t.wait(100)
    t.eq([t.panel.view, t.panel.openPath], ["specialty", "g:Onion_Over_VPN"], "after Esc")
  } },
  { id: "SRC-27", state: "off", title: "double, and its chevron: the countries of the group under it", run: function(t) {
    search(t, "double"); t.key(Qt.Key_Right); t.wait(150)
    t.eq(C.rowTitles(t).slice(0, 4), ["# specialty", "Double VPN", "Canada", "Denmark"], "rows")
  } },
  // One server
  { id: "SRC-28", state: "off", vars: ["CONNECT_SECONDS=1.5"], settings: { favorites: [], recent: [] }, title: "pl318, Enter: connects to that server; the head, the marked rows, the last and the recent place say so", run: function(t) {
    search(t, "pl318")
    t.eq([C.rowTitles(t), sub(t, "Poland #318"), C.cursorKey(t)], [["# servers", "Poland #318"], "Warsaw", "s:pl318"], "rows, line, cursor")
    t.clearCalls(); t.key(Qt.Key_Return)
    t.check(C.called(t, "nordvpn connect pl318"), "calls " + t.calls())
    t.check(t.until(function() { return C.plain(C.hero(t)) === "🇵🇱 Connecting to Poland #318…" }, 2000), "head while connecting " + C.hero(t))
    t.check(C.state(t, "connected"), "state " + t.vpn.connectionState)
    t.eq([C.plain(C.hero(t)), t.settings.lastTarget, t.vpn.lastError], ["🇵🇱 Warsaw · #318", "s:pl318", ""], "head, last place, error")
    t.key(Qt.Key_Escape); C.setView(t, "favorites")
    t.eq([C.rowTitles(t), sub(t, "Poland #318"), C.currentKeys(t)], [["Fastest server", "# recent", "Poland #318"], "Warsaw", ["s:pl318"]], "Favorites, line, marked")
    C.setView(t, "locations")
    t.eq(C.currentKeys(t), ["c:PL"], "marked on Locations")
  } },
  { id: "SRC-29", state: "off", title: "#1, which several countries have, and a half-typed pl3: no cursor and Enter does nothing; ↓ goes to the first server, and Enter connects to it", run: function(t) {
    ;["#1", "pl3"].forEach(function(query) {
      t.panel.query = ""; t.clearCalls(); search(t, query); t.key(Qt.Key_Return); t.wait(100)
      t.eq([C.rowTitles(t)[0], C.cursorKey(t), C.switches(t)], ["# servers", "none", []], query + ": first row, cursor, commands")
    })
    t.eq(C.rowTitles(t), ["# servers", "Poland #318"], "rows")
    t.key(Qt.Key_Down); t.wait(50)
    t.eq(C.cursorKey(t), "s:pl318", "cursor after ↓")
    t.key(Qt.Key_Return)
    t.check(C.called(t, "nordvpn connect pl318"), "calls " + t.calls())
  } },
  { id: "SRC-30", state: "off", settings: { favorites: [], recent: [] }, title: "By mouse: Sweden 18 finds the Double VPN server too, a click connects to it, its star puts it on Favorites", run: function(t) {
    search(t, "sweden 18")
    t.eq([C.rowTitles(t), sub(t, "Sweden › Netherlands #18")], [["# servers", "Sweden › Netherlands #18"], "Double VPN · Amsterdam"], "rows, line")
    t.clearCalls(); C.clickRow(t, "Sweden › Netherlands #18")
    t.check(C.called(t, "nordvpn connect se-nl18") && C.state(t, "connected"), "calls " + t.calls())
    t.eq([C.plain(C.hero(t)), t.vpn.status.group], ["🇸🇪 Sweden › 🇳🇱 Amsterdam · #18", ""], "head, the Group line")
    t.key(Qt.Key_S, Qt.ControlModifier); t.wait(100)
    t.eq(t.settings.favorites, ["s:se-nl18"], "favorites")
    t.key(Qt.Key_Escape); C.setView(t, "favorites")
    t.eq([C.rowTitles(t), C.currentKeys(t)], [["Fastest server", "Sweden › Netherlands #18"], ["s:se-nl18"]], "Favorites, marked")
    C.setView(t, "specialty")
    t.eq(C.currentKeys(t), ["g:Double_VPN"], "marked on Specialty")
  } },
  { id: "SRC-31", state: "off", title: "What people see somewhere finds the server: Poland #318, Warsaw · #318, №318, pl318.nordvpn.com; a place finds none", run: function(t) {
    ;["Poland #318", "warsaw · #318", "№318", "pl318.nordvpn.com"].forEach(function(query) {
      t.panel.searchField.text = query; t.wait(50)
      t.eq([C.rowTitles(t), C.cursorKey(t)], [["# servers", "Poland #318"], "s:pl318"], query)
    })
    ;["poland", "pl", "warsaw", "double"].forEach(function(query) {
      t.panel.searchField.text = query; t.wait(50)
      t.eq([t.panel.rows.length > 0, C.rowTitles(t).indexOf("# servers")], [true, -1], query)
    })
  } },
  { id: "SRC-32", state: "off", layouts: "us,ru,de", title: "зд318 on us,ru,de finds pl318; cz30, a server that does not exist, is not read as cy30, where the German Y is", run: function(t) {
    search(t, "зд318"); t.until(function() { return t.panel.rows.length > 0 }, 4000); t.wait(100)
    t.eq([C.rowTitles(t), C.cursorKey(t)], [["# servers", "Poland #318"], "s:pl318"], "зд318")
    t.panel.searchField.text = "cz30"; t.wait(300)
    t.eq(C.rowTitles(t), [], "cz30")
    t.check(t.shows("No place or server by that name"), "no message")
  } },
  { id: "SRC-33", state: "off", language: "ru", title: "Russian: польша 318 and №318 find the server, named in Russian", run: function(t) {
    ;["польша 318", "№318"].forEach(function(query) {
      t.panel.query = ""; search(t, query)
      t.eq(C.rowTitles(t), ["# servers", "Польша #318"], query)
    })
  } },
  { id: "SRC-34", state: "off", title: "sweden netherlands, se-nl and Sweden › Netherlands: the pair of Double VPN, and Enter connects through it; one country finds no pair", run: function(t) {
    ;["Sweden › Netherlands", "se-nl", "sweden netherlands"].forEach(function(query) {
      t.panel.query = ""; search(t, query)
      t.eq([C.rowTitles(t), sub(t, "Sweden › Netherlands"), C.cursorKey(t)], [["# specialty", "Sweden › Netherlands"], "Double VPN · 2 servers", "p:SE:NL"], query)
    })
    t.clearCalls(); t.key(Qt.Key_Return)
    t.check(C.called(t, "nordvpn connect --group Double_VPN se-nl15") && C.state(t, "connected"), "calls " + t.calls())
    t.panel.query = ""; search(t, "sweden")
    t.eq(C.rowTitles(t), ["Sweden", "# specialty", "Any country › Sweden", "Onion Over VPN › Sweden"], "sweden")
  } },
  { id: "SRC-35", state: "off", vars: ["AUTOCONNECT=enabled"], title: "Typed letter by letter with no mouse, pasted, or cleared and typed again: the first result has the cursor each time, on every tab and among the places for auto-connect; p, o, Enter connects to Poland", run: function(t) {
    function first() { return t.panel.rows.filter(function(r) { return r.type !== "header" })[0].key }
    ;["favorites", "locations", "specialty", "auto-connect"].forEach(function(where) {
      if (where === "auto-connect") C.openPlaces(t); else C.setView(t, where)
      ;["poland", "sweden", "spain", "united", "onion"].forEach(function(word) {
        for (var i = 0; i < word.length; i++) { t.type(word[i]); t.eq(C.cursorKey(t), first(), where + ", " + t.panel.query) }
        t.panel.searchField.text = "po"; t.wait(50)
        t.eq(C.cursorKey(t), first(), where + ", po pasted over " + word)
        t.panel.searchField.text = ""; t.wait(50)
        if (where !== "auto-connect") t.eq(C.cursorKey(t), "none", where + ", cleared")
      })
    })
    t.key(Qt.Key_Escape); C.setView(t, "locations")
    t.type("p"); t.type("o"); t.clearCalls(); t.key(Qt.Key_Return)
    t.check(C.called(t, "nordvpn connect pl"), "calls " + t.calls())
  } },
  { id: "SRC-36", state: "off", layouts: "us,ru", title: "з, щ, Enter on us,ru: Poland, the first result of po, has the cursor", run: function(t) {
    C.setView(t, "locations")
    search(t, "з"); t.until(function() { return t.panel.rows.length > 0 }, 4000)
    search(t, "щ"); t.eq([C.rowTitles(t)[0], C.cursorKey(t)], ["Poland", "c:PL"], "first row, cursor")
    t.clearCalls(); t.key(Qt.Key_Return)
    t.check(C.called(t, "nordvpn connect pl"), "calls " + t.calls())
  } },
  { id: "SRC-37", state: "off", title: "A pointer that rests in the list, on a row or under the last result, takes no result while the query changes; Enter connects to the first", run: function(t) {
    var list = t.panel.locationList
    ;[["", 160, "p", "o"], ["polan", 160, "\b", "\b\b"]].forEach(function(c) {
      C.setView(t, "locations"); search(t, c[0])
      t.move(list, 100, c[1] - 10); t.wait(60); t.move(list, 104, c[1]); t.wait(100)
      ;(c[2] + c[3]).split("").forEach(function(letter) {
        if (letter === "\b") t.key(Qt.Key_Backspace); else t.type(letter)
        t.wait(120)
      })
      t.eq([t.panel.query, C.cursorKey(t)], ["po", "c:PL"], "query, cursor")
      t.panel.query = ""; t.wait(50)
    })
    search(t, "po"); t.clearCalls(); t.key(Qt.Key_Return)
    t.check(C.called(t, "nordvpn connect pl"), "calls " + t.calls())
    // It still takes a row when it moves.
    t.move(list, 108, 160); t.wait(100)
    t.check(C.cursorKey(t) !== "c:PL", "the pointer moved, cursor " + C.cursorKey(t))
  } },
  { id: "SRC-38", state: "off", title: "The catalog comes after the list of servers, during a search on Specialty: the cursor stays on the plain Netherlands, not on the one in Double VPN", run: function(t) {
    var servers = t.vpn.servers, catalog = t.vpn.catalog
    t.start("off", { catalog: "names" })
    t.vpn.servers = servers; C.setView(t, "specialty"); search(t, "netherlands")
    t.eq(C.cursorKey(t), "n:Netherlands", "cursor before")
    t.vpn.catalog = catalog; t.vpn.catalogFromApi = true; t.wait(150)
    t.eq([C.rowTitles(t)[1], C.cursorKey(t)], ["Any country › Netherlands", "c:NL"], "first row, cursor")
    t.clearCalls(); t.key(Qt.Key_Return)
    t.check(C.called(t, "nordvpn connect nl"), "calls " + t.calls())
  } },
  { id: "FAV-29", state: "off", catalog: "names", settings: { favorites: [], recent: ["n:Germany", "c:DE", "c:SE"] }, title: "Poland is starred while there are only names of countries, then the catalog comes: one Poland with its star, one Germany among the recent places, and Delete takes each out and keeps the cursor", run: function(t) {
    t.check(t.until(function() { return t.vpn.catalog.length > 0 }, 4000), "no names")
    search(t, "poland"); t.eq(C.cursorKey(t), "n:Poland", "cursor"); t.key(Qt.Key_S, Qt.ControlModifier); t.wait(100)
    t.eq(t.settings.favorites, ["n:Poland"], "starred")
    t.sh("rm \"$FAKE_NORDVPN_DIR/no-catalog\"")
    t.panel.close(); t.wait(200); t.panel.open()
    t.check(t.until(function() { return t.vpn.catalogFromApi }, 4000), "no catalog at the next open")
    t.wait(100); C.setView(t, "favorites")
    t.eq([C.rowPaths(t), t.panel.rows[1].favorite], [["r", "c:PL", "# recent", "c:DE", "c:SE"], true], "rows, the star")
    C.cursorTo(t, "Germany"); t.key(Qt.Key_Delete); t.wait(100)
    t.eq([C.cursorKey(t), t.settings.favorites, t.settings.recent], ["c:SE", ["n:Poland"], ["c:SE"]], "cursor after Delete, while the favorites are saved as they were")
    t.key(Qt.Key_Delete); t.wait(100); t.eq(C.cursorKey(t), "c:PL", "cursor after the last recent place")
    t.key(Qt.Key_Delete); t.wait(100)
    t.eq([t.settings.favorites, t.settings.recent, C.rowPaths(t)], [[], [], ["r"]], "saved favorites, saved recent places, rows")
  } },
  { id: "SRC-39", state: "off", vars: ["PQ=disabled", "AUTOCONNECT=enabled"], title: "A search with no rows says why: no list yet, or the protocol has no such server; it names no keys, and nothing moves", run: function(t) {
    var hints = t.find(function(i) { return i.objectName === "keyHints" }), high = [hints.y, hints.height]
    function said(query) {
      t.panel.query = ""; search(t, query)
      t.eq([C.rowTitles(t), C.hint(t), hints.y, hints.height], [[], ""].concat(high), query + ": rows, key hints, their place and height")
      return t.texts().filter(function(s) { return /No place|No server list|Loading the|not available/.test(s) }).join(" | ")
    }
    t.eq([said("obfus"), said("zzz"), said("pl99")], ["Obfuscated is not available with NordLynx", "No place or server by that name", "No place or server by that name"], "NordLynx")
    C.whisperGroups(t)
    t.eq([said("se-nl18"), said("double vpn"), said("onion sweden"), said("sweden › netherlands"), said("zzz")],
      ["Double VPN is not available with NordWhisper", "Double VPN is not available with NordWhisper", "Onion Over VPN is not available with NordWhisper",
        "Double VPN is not available with NordWhisper", "No place or server by that name"], "NordWhisper")
    t.panel.query = ""; C.openPlaces(t)
    t.eq([said("double vpn"), said("se-nl18")], ["Double VPN is not available with NordWhisper", "No place by that name"], "places for auto-connect")
    t.vpn.servers = []; t.panel.settingsPage = ""; t.wait(100)
    t.eq([said("pl318"), said("zzz")], ["No server list yet", "No place or server by that name"], "no list of servers")
    t.vpn.catalogFromApi = false
    t.eq(said("zzz"), "No server list yet", "no catalog")
  } },
  { id: "SRC-40", state: "off", title: "#1 with Double VPN open on Specialty: its servers come first, and none has the cursor; on Locations it is as ever", run: function(t) {
    C.setView(t, "locations"); search(t, "#1")
    t.check(C.rowPaths(t)[1].indexOf("-") === -1, "Locations: " + C.rowPaths(t))
    t.panel.query = ""; C.setView(t, "specialty"); t.panel.openPath = "g:Double_VPN"; t.wait(100)
    search(t, "#1")
    var pairs = C.rowPaths(t).map(function(path) { return /^s:[a-z]{2}-[a-z]{2}\d/.test(path) })
    t.check(pairs[1] && pairs.lastIndexOf(true) === pairs.filter(Boolean).length, "Specialty: " + C.rowPaths(t))
    t.eq(C.cursorKey(t), "none", "cursor")
  } },
  { id: "SRC-41", state: "off", title: "A whole page pasted into the search: it takes the first 100 characters, and the shell goes on at once", run: function(t) {
    var text = ""
    while (text.length < 12000) text += "lorem ipsum dolor "
    var before = Date.now()
    t.panel.searchField.text = text
    t.check(Date.now() - before < 1000, "took " + (Date.now() - before) + " ms")
    t.eq([t.panel.query.length, t.panel.searchField.text.length], [100, 100], "characters")
  } },
  { id: "SRC-42", state: "off", settings: { favorites: [], recent: [] }, title: "In through Sweden, by keyboard: double vpn sweden, ↓ ↓, Enter; sweden on Specialty finds the same, and sweden › takes no cursor, so Enter there connects nowhere", run: function(t) {
    var ways = ["Any country › Sweden", "Sweden › Denmark", "Sweden › Netherlands", "Sweden › Switzerland", "Sweden › United Kingdom"]
    search(t, "double vpn sweden")
    t.eq([C.rowTitles(t).slice(1), C.cursorKey(t)], [ways, "g:Double_VPN:SE"], "rows, cursor")
    t.eq([sub(t, ways[0]), sub(t, ways[2])], ["Double VPN · 4 servers", "Double VPN · 2 servers"], "the lines")
    t.clearCalls(); t.key(Qt.Key_Down); t.key(Qt.Key_Down); t.key(Qt.Key_Return)
    t.check(C.called(t, "nordvpn connect --group Double_VPN") && C.state(t, "connected"), "calls " + t.calls())
    t.check(/^nordvpn connect --group Double_VPN se-nl\d+$/.test(C.switches(t).join()), "commands " + C.switches(t))
    t.panel.query = ""; C.setView(t, "specialty"); search(t, "sweden")
    t.eq(C.rowTitles(t), ["# specialty"].concat(ways, "Onion Over VPN › Sweden", "# places", "Sweden"), "on Specialty")
    t.panel.query = ""; C.setView(t, "locations"); search(t, "sweden ›"); t.clearCalls(); t.key(Qt.Key_Return)
    t.eq([C.rowTitles(t), C.cursorKey(t)], [["# specialty"].concat(ways.slice(1)), "none"], "sweden ›: rows, cursor")
    t.check(C.notCalled(t, "nordvpn connect"), "calls " + t.calls())
    t.type(" n"); t.wait(150)
    t.eq([C.rowTitles(t), C.cursorKey(t)], [["# specialty", "Sweden › Netherlands"], "p:SE:NL"], "sweden › n")
  } },
  { id: "SRC-43", state: "off", title: "The x in the search field empties it, and the tabs and the keyboard are back; there is none in an empty field", run: function(t) {
    function x() { return t.find(function(i) { return i.objectName === "searchClear" && i.visible }) }
    t.check(!x(), "an x in the empty field")
    search(t, "po"); t.click(x()); t.wait(100)
    t.eq([t.panel.query, t.panel.searchField.activeFocus, t.shows("Locations"), !x()], ["", true, true, true], "query, keyboard, tabs, no x")
  } },
  { id: "SRC-44", state: "paused", title: "The code of a country and Enter in a pause: it connects there, and never asks for a dedicated IP, which NordVPN refuses and which ends the pause", run: function(t) {
    C.setView(t, "specialty"); search(t, "de")
    t.eq(C.cursorKey(t), "c:DE", "on Specialty, where Double VPN has Denmark and no Germany: cursor")
    t.panel.query = ""; C.setView(t, "locations")
    t.clearCalls(); t.type("de")
    t.eq(C.cursorKey(t), "c:DE", "cursor")
    t.key(Qt.Key_Return)
    t.check(C.state(t, "connected", 8000), "state " + t.vpn.connectionState)
    t.eq(C.switches(t), ["nordvpn connect de"], "commands")
  } },
  { id: "SRC-47", state: "off", settings: { favorites: [], recent: [] }, title: "A search from Specialty with Onion Over VPN open: a row that is opened in the results changes nothing else in them, and after the search that group is open again", run: function(t) {
    C.setView(t, "specialty"); C.toggleRow(t, "Onion Over VPN"); t.wait(100)
    search(t, "united"); t.wait(100); var before = C.rowTitles(t)
    C.toggleRow(t, "Any country › United Kingdom"); t.wait(150)
    var after = C.rowTitles(t), at = before.indexOf("Any country › United Kingdom") + 1
    t.check(after.length > before.length, "nothing opened")
    t.eq(after.slice(0, at).concat(after.slice(at + after.length - before.length)), before, "the other rows")
    t.check(after.slice(at, at + after.length - before.length).every(function(row) { return / › United Kingdom$/.test(row) }), "the rows of the United Kingdom: " + after)
    t.key(Qt.Key_Escape); t.wait(150)
    t.eq([t.panel.view, t.panel.openPath], ["specialty", "g:Onion_Over_VPN"], "after Esc: tab, open")
    search(t, "united"); C.toggleRow(t, "Any country › United Kingdom"); C.ipc(t, "openView").openView("locations"); t.panel.searchField.text = ""; t.wait(150)
    t.eq([t.panel.view, t.panel.openPath], ["locations", ""], "another tab out of the search: tab, open")
  } },
  { id: "SRC-46", state: "off", vars: ["AUTOCONNECT=enabled"], title: "On Specialty, on Locations and among the places for auto-connect: the code or the start of a country's name goes to that country, and never to a country of Double VPN with these letters inside, nor to a group", run: function(t) {
    var short = { it: "c:IT", es: "c:ES", tr: "c:TR", in: "c:IN", dom: "c:DO", de: "c:DE", se: "c:SE", ser: "c:RS", uk: "c:GB" }
    ;["specialty", "locations", "auto-connect"].forEach(function(where) {
      if (where === "auto-connect") C.openPlaces(t); else C.setView(t, where)
      // On Specialty the group stays first where it has the country itself.
      var own = where === "specialty" ? { se: "g:Double_VPN:SE", uk: "g:Double_VPN:GB" } : {}
      Object.keys(short).forEach(function(q) { t.panel.query = ""; search(t, q); t.eq(C.cursorKey(t), own[q] || short[q], where + ", " + q) })
      t.panel.query = ""
    })
    t.key(Qt.Key_Escape); C.setView(t, "specialty"); search(t, "sweden")
    t.eq(C.cursorKey(t), "g:Double_VPN:SE", "sweden on Specialty")
    t.panel.query = ""; search(t, "it"); t.clearCalls(); t.key(Qt.Key_Return)
    t.check(C.state(t, "connected", 8000), "state " + t.vpn.connectionState)
    t.eq(C.switches(t), ["nordvpn connect it"], "commands")
  } },
  { id: "FAV-26", state: "off", title: "A click on a place far down on Favorites makes it the newest recent one: the list stays where it is", run: function(t) {
    var codes = t.panel.catalog.map(function(c) { return "c:" + c.code })
    t.rebuild({ settings: { favorites: codes.slice(0, 30), recent: codes.slice(30, 36) } })
    var list = t.panel.locationList, last = C.rowPaths(t).indexOf(codes[35])
    list.positionViewAtEnd(); t.wait(100)
    var y = list.contentY
    t.check(y > 1000, "scrolled to " + y)
    t.click(list.itemAtIndex(last)); t.check(C.state(t, "connected"), "state " + t.vpn.connectionState); t.wait(200)
    t.eq([t.settings.recent[0], list.contentY], [codes[35], y], "newest place, scroll")
  } },
  { id: "FAV-25", state: "connected", settings: { favorites: ["s:pl9999", "s:pl318", "c:PL"], recent: [] }, title: "A favorite server that is gone stays in the list without its city; a press gives NordVPN's sentence and leaves the VPN up; Delete takes it out", run: function(t) {
    t.eq([C.rowTitles(t), sub(t, "Poland #9999"), sub(t, "Poland #318")], [["Fastest server", "Poland #9999", "Poland #318", "Poland"], "", "Warsaw"], "rows, lines")
    t.clearCalls(); C.clickRow(t, "Poland #9999")
    C.error(t, "The specified server is not available at the moment or does not support your connection settings.")
    t.eq([C.switches(t), t.vpn.connectionState, t.vpn.status.host], [["nordvpn connect pl9999"], "connected", "pl282.nordvpn.com"], "commands, state, server")
    C.cursorTo(t, "Poland #9999"); t.key(Qt.Key_Delete)
    t.eq(t.settings.favorites, ["s:pl318", "c:PL"], "favorites")
  } },
  { id: "FAV-24", state: "off", title: "A connect from elsewhere puts its place on top of the recent ones: the cursor stays on its place, and goes when the place has dropped out; Enter on a recent place keeps it too", run: function(t) {
    function on() { return t.panel.cursorActive ? C.rowTitles(t)[t.panel.locIndex] : "none" }
    function elsewhere(key, title) {
      C.ipc(t, "connect").connect(key)
      t.check(t.until(function() { return C.rowTitles(t)[C.rowIndex(t, "# recent") + 1] === title && t.vpn.connected && !t.vpn.busy }, 4000), title + " is not the first recent place: " + C.rowTitles(t))
      t.wait(150)
    }
    C.cursorTo(t, "Germany")
    elsewhere("c:FR", "France")
    t.eq(on(), "Germany", "cursor")
    t.clearCalls(); t.key(Qt.Key_Return)
    t.check(C.called(t, "nordvpn connect de"), "calls " + t.calls())
    t.check(t.until(function() { return C.rowTitles(t)[C.rowIndex(t, "# recent") + 1] === "Germany" }, 4000), "Germany is not the first recent place: " + C.rowTitles(t))
    t.eq(on(), "Germany", "cursor after Enter")
    var titles = C.rowTitles(t), last = titles[titles.length - 1]
    C.cursorTo(t, last)
    elsewhere("c:JP", "Japan")
    t.check(C.rowIndex(t, last) === -1, last + " is still there: " + C.rowTitles(t))
    t.eq(on(), "none", "cursor, its place gone")
  } },

  { id: "LOC-22", state: "off", title: "A country far above goes with the list of the day while the pointer rests on a row: the row stays under it, and a click connects to the row that is lit", run: function(t) {
    C.setView(t, "locations")
    var list = t.panel.locationList
    list.contentY = list.originY + 40 * list.slot; t.wait(100)
    t.move(list, 100, 100); t.wait(50); t.move(list, 104, 104); t.wait(100)
    var lit = C.cursorKey(t)
    t.vpn.catalog = t.vpn.catalog.filter(function(c) { return c.code !== "AL" }); t.wait(200)
    t.check(/^c:/.test(lit), "the pointer is on " + lit); t.eq(C.cursorKey(t), lit, "the lit row")
    t.clearCalls(); t.clickAt(list, 104, 104); t.wait(300)
    t.eq(C.switches(t), ["nordvpn connect " + lit.slice(2).toLowerCase()], "the click")
  } },

  // In the real bar, by hand (`bar`: the steps; tests/README.md)
  { id: "SRC-45", p: 2, bar: "NordLynx. Type `pl277` (or another server that NordVPN has) and press `Enter`; then `nordvpn set post-quantum off`, press TCP on Settings and `Reconnect now`; type `germany`, press `Enter` and at once `Cancel`. After it NordLynx and `nordvpn set post-quantum on`",
    expected: "`nordvpn status` says that server with NordLynx, then the same server with OpenVPN (TCP). After `Cancel` the panel says `Not secured` within 2 s, with no error, and nothing connects in the next minute",
    why: "the real client's connect by name and its cancel" }
]
