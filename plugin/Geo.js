.pragma library
.import "Catalog.js" as Catalog

// A place on the map: a city of the catalog and its country.
function placeAt(country, city) {
  return { lat: city.lat, lon: city.lon, city: city.name, country: country.name, code: country.code }
}

// The world map: where places sit, home from the time zone, and the arc
// between home and the server.

// Where a country sits on the map: its city with the most servers, or the
// named city when there is one.
function placeOf(catalog, countryName, cityName) {
  var c = Catalog.findCountryByName(catalog, countryName)
  if (!c) return null
  var best = null
  var wanted = Catalog.fold(cityName || "")
  for (var i = 0; i < c.cities.length; i++) {
    var city = c.cities[i]
    if (city.lat === null) continue
    if (wanted !== "" && Catalog.fold(city.name) === wanted) return placeAt(c, city)
    if (!best || city.servers > best.servers) best = city
  }
  return best ? placeAt(c, best) : null
}

function placeOfTarget(catalog, t) {
  if (!t) return null
  if (t.kind === "country") return placeOf(catalog, t.name, "")
  if (t.kind === "city") return placeOf(catalog, t.name, t.city)
  return null
}

// Home on the map, from the system time zone: "/usr/share/zoneinfo/Europe/Warsaw"
// finds the catalog city of that name, and an old one-word zone such as
// ".../zoneinfo/Poland" finds the country. Null when Nord has neither.
function homeFromZone(zonePath, catalog) {
  var m = /zoneinfo\/(?:posix\/|right\/)?([A-Za-z_]+(?:\/[A-Za-z_]+){0,2})\s*$/.exec(String(zonePath || ""))
  if (!m) return null
  var parts = m[1].split("/")
  if (parts.length === 1) return placeOf(catalog, parts[0], "")
  var city = Catalog.fold(parts[parts.length - 1].replace(/_/g, " "))
  for (var i = 0; i < catalog.length; i++) {
    var c = catalog[i]
    for (var j = 0; j < c.cities.length; j++) {
      var ci = c.cities[j]
      if (ci.lat !== null && Catalog.fold(ci.name) === city) return placeAt(c, ci)
    }
  }
  return null
}

// Lays a point on the dotted map: an equirectangular strip from `north` to
// `south`, `width` by `height` pixels.
function project(lat, lon, width, height, north, south) {
  return { x: (lon + 180) / 360 * width, y: (north - lat) / (north - south) * height }
}

// The map's mode: "connecting", "on", "paused" or "off". `vpn` is the Service.
function mapMode(vpn) {
  return vpn.connecting ? "connecting" : (vpn.connected ? "on" : (vpn.paused ? "paused" : "off"))
}

// The server on the map: where `nordvpn status` says it is (paused, where
// it was), or, while a connect has not said yet, where the target is. Null
// while off.
function serverPlace(vpn, pendingTarget) {
  var s = vpn.status
  // Paused, the status names no place: the one the pause left.
  if (vpn.paused && vpn.lastConnected && vpn.lastConnected.country !== "") return placeOf(vpn.catalog, vpn.lastConnected.country, vpn.lastConnected.city)
  if ((vpn.connected || vpn.paused || vpn.connecting) && s.country !== "") return placeOf(vpn.catalog, s.country, s.city)
  if (vpn.connecting && pendingTarget) return placeOfTarget(vpn.catalog, pendingTarget)
  return null
}

// The favorite tiles' places, drawn as rings.
function favoritePlaces(catalog, tiles) {
  var out = []
  for (var i = 0; i < tiles.length; i++) {
    var p = placeOfTarget(catalog, tiles[i].target)
    if (p) out.push(p)
  }
  return out
}

function pointFor(place, width, height, north, south) {
  if (!place || place.lat === null || place.lat === undefined) return null
  return project(place.lat, place.lon, width, height, north, south)
}

// An arc is drawn only between two points more than two dots apart.
function hasArc(from, to, step) {
  return from !== null && to !== null && Math.abs(to.x - from.x) + Math.abs(to.y - from.y) > step * 2
}

// The point on the arc a fraction `t` of the way from `from` to `to`: a
// quadratic curve lifted by a third of the distance, like a flight path,
// and never more than 0.45 of the map's height.
function arcAt(from, to, t, height) {
  var dx = to.x - from.x, dy = to.y - from.y
  var lift = Math.min(height * 0.45, Math.sqrt(dx * dx + dy * dy) * 0.33)
  var cx = (from.x + to.x) / 2, cy = Math.min(from.y, to.y) - lift
  var u = 1 - t
  return { x: u * u * from.x + 2 * u * t * cx + t * t * to.x, y: u * u * from.y + 2 * u * t * cy + t * t * to.y }
}
