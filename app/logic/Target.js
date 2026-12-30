.pragma library
.import "Catalog.js" as Catalog

// The targets: their keys, what `nordvpn` takes for them, which one is the
// connection, and where Reconnect goes.

// A connection target and its key. Keys are what favorites, recents and
// the last target store in shell.json:
//   "r"              the server NordVPN recommends
//   "c:DE"           a country, by ISO code (or "n:Name" without a code)
//   "t:DE:Berlin"    a city
//   "g:Double_VPN"   a server group, also in a place: "g:Double_VPN:NL" or
//                    "g:Double_VPN:NL:Amsterdam"
//   "s:pl318"        one server, by its name
//   "p:SE:NL"        a pair of Double VPN: in through Sweden, out in the Netherlands
function targetKey(t) {
  if (!t) return ""
  if (t.kind === "recommended") return "r"
  if (t.kind === "country") return t.code ? "c:" + t.code : "n:" + t.name
  if (t.kind === "city") return "t:" + t.code + ":" + t.city
  if (t.kind === "group") return "g:" + t.group + (t.name ? ":" + t.code + (t.city ? ":" + t.city : "") : "")
  if (t.kind === "server") return "s:" + t.server
  if (t.kind === "pair") return "p:" + t.entryCode + ":" + t.code
  return ""
}

function targetFromKey(key, catalog) {
  var k = String(key || "")
  if (k === "r") return { kind: "recommended" }
  var m
  if ((m = /^c:([A-Z]{2})$/.exec(k))) {
    var c = Catalog.findCountry(catalog, m[1])
    return c ? { kind: "country", code: c.code, name: c.name } : null
  }
  if ((m = /^n:(.{1,80})$/.exec(k))) {
    var n = Catalog.findCountryByName(catalog, m[1])
    return n ? { kind: "country", code: n.code, name: n.name } : null
  }
  if ((m = /^t:([A-Z]{2}):(.{1,80})$/.exec(k))) {
    var country = Catalog.findCountry(catalog, m[1])
    if (!country) return null
    for (var i = 0; i < country.cities.length; i++)
      if (country.cities[i].name === m[2]) return { kind: "city", code: country.code, name: country.name, city: m[2] }
    return null
  }
  if ((m = /^g:([A-Za-z][A-Za-z0-9_]{0,60})(?::([A-Z]{2}(?::.{1,80})?))?$/.exec(k))) {
    if (!m[2]) return { kind: "group", group: m[1] }
    var place = targetFromKey((m[2].length > 2 ? "t:" : "c:") + m[2], catalog)
    return place ? inGroup(m[1], place) : null
  }
  if ((m = /^p:([A-Z]{2}):([A-Z]{2})$/.exec(k))) return pairTarget(Catalog.findCountry(catalog, m[1]), Catalog.findCountry(catalog, m[2]))
  return k.indexOf("s:") === 0 ? serverTarget(k.slice(2), catalog) : null
}

// Saved keys as they are written now, each once: a country saved while there was
// only the list of names ("n:Poland") has a code in the full one.
function currentKeys(keys, catalog) {
  return keys.map(function(key) { return /^n:/.test(key) ? targetKey(targetFromKey(key, catalog)) || key : key })
    .filter(function(key, i, list) { return list.indexOf(key) === i })
}

// Double VPN in through one country and out in another, or null without both.
function pairTarget(entry, exit) {
  return entry && exit ? { kind: "pair", code: exit.code, name: exit.name, entryCode: entry.code, entryName: entry.name, group: "Double_VPN" } : null
}

// One server, from its name. The name itself says the country ("pl318"), the
// entry and the exit of Double VPN ("se-nl18"), or Onion Over VPN ("ch-onion2"),
// so a server that NordVPN no longer has is still known by its name. Null for
// what is no name of a server, and for a country that is not in the catalog.
function serverTarget(name, catalog) {
  var m = /^([a-z]{2})(?:-([a-z]{2}|onion))?([1-9]\d{0,5})$/.exec(String(name || ""))
  if (!m) return null
  var pair = m[2] && m[2] !== "onion"
  var entry = pair ? tagCountry(m[1], catalog) : null
  var c = tagCountry(pair ? m[2] : m[1], catalog)
  if (!c || (pair && !entry)) return null
  return {
    kind: "server", server: m[0], number: m[3], code: c.code, name: c.name,
    entryCode: pair ? entry.code : "", entryName: pair ? entry.name : "", group: pair ? "Double_VPN" : m[2] ? "Onion_Over_VPN" : ""
  }
}

// The country of the two letters in a server's name: "uk" is GB.
function tagCountry(letters, catalog) {
  return Catalog.findCountry(catalog, Catalog.CODE_ALIASES[letters] || letters.toUpperCase())
}

// A server group in one country or city.
function inGroup(group, place) {
  return Object.assign({}, place, { kind: "group", group: group })
}

// The arguments after `nordvpn` that connect to a target. The client cannot be
// asked for a pair, only for one of its servers: null until the target has one
// (`server`, a name that Service._choose has found).
function connectArgs(t) {
  if (!t || t.kind === "recommended") return ["connect"]
  if (t.kind === "server") return ["connect", t.server]
  if (t.kind === "pair") return t.server ? ["connect", "--group", t.group, t.server] : null
  if (t.kind === "group" && !t.name) return ["connect", t.group]
  var place = t.city ? [Catalog.tagName(t.name), Catalog.tagName(t.city)] : [t.code ? t.code.toLowerCase() : Catalog.tagName(t.name)]
  return (t.kind === "group" ? ["connect", "--group", t.group] : ["connect"]).concat(place)
}

// The arguments after `nordvpn` that turn auto-connect on and give it a
// target, named as `connect` takes it.
function autoConnectArgs(t) {
  return ["set", "autoconnect", "on"].concat(connectArgs(t).slice(1))
}

// Is this target the connection `nordvpn status` describes? `api` is as in
// connectionGroup.
function targetMatchesStatus(t, status, api) {
  if (!t || t.kind === "recommended" || !status || (status.state !== "connected" && status.state !== "connecting")) return false
  if (t.kind === "server") return status.host === t.server + ".nordvpn.com"
  if (t.kind === "pair" && Catalog.fold(t.entryName) !== Catalog.fold(entryOf(status))) return false
  if (Catalog.fold(t.group) !== Catalog.fold(statusGroup(status, api))) return false
  if (t.kind === "group" && !t.name) return true
  return status.country !== "" && Catalog.fold(t.name) === Catalog.fold(status.country) && (!t.city || Catalog.fold(t.city) === Catalog.fold(status.city))
}

// The server group of a connection, as `nordvpn connect` takes it, or "".
// The server says it first: `nordvpn status` names the group that was asked
// for last, so there is none after a connect by server name, and after a
// refused connect it is the refused one (docs/nordvpn-cli.md). `api` is what
// Nord's API said of a server: { name, dedicatedIp } (Service.apiServer).
function connectionGroup(status, api) {
  if (/ - .+#\d+$/.test(status.server)) return "Double_VPN"
  if (/ Onion ?#\d+$/.test(status.server)) return "Onion_Over_VPN"
  // Only a dedicated server has no host name.
  if (status.server !== "" && status.host === "" && status.country !== "") return "Dedicated_Server"
  var group = status.group.replace(/ /g, "_")
  if (api && api.name === status.server && api.dedicatedIp !== null && (api.dedicatedIp || group === "Dedicated_IP")) return api.dedicatedIp ? "Dedicated_IP" : ""
  return group === "Obfuscated" || group === "Dedicated_IP" ? group : ""
}

// The country where Double VPN goes in, or "". Only the server's name says it:
// "Sweden - Netherlands #18" goes in through Sweden, and the status names the exit.
function entryOf(status) {
  var m = /^(.+) - .+#\d+$/.exec(status.server)
  return m ? m[1] : ""
}

// The group that a connection is shown with: the one above, or another one that
// the status names. The three that the server itself would show are left out: a
// refused connect leaves its group in the status of the VPN that stayed up.
function statusGroup(status, api) {
  var named = status.group.replace(/ /g, "_")
  return connectionGroup(status, api) || (["Double_VPN", "Onion_Over_VPN", "Dedicated_IP"].indexOf(named) === -1 ? named : "")
}

// The place a status names.
function statusPlace(status, catalog) {
  var c = status ? Catalog.findCountryByName(catalog, status.country) : null
  return barePlace(c ? { code: c.code, name: c.name, city: status.city } : {})
}

// The country or city of a target alone, without its server group, its entry
// and its server.
function barePlace(t) {
  if (!t.name) return { kind: "recommended" }
  return t.city ? { kind: "city", code: t.code, name: t.name, city: t.city } : { kind: "country", code: t.code, name: t.name }
}

// Where Reconnect and Resume go when the panel has no way in: the server
// group of the connection and the place the status names, or the last target
// if the status matches it. Null without a connection.
function reconnectTarget(last, status, catalog, api) {
  if (!status || status.state !== "connected") return null
  var group = connectionGroup(status, api)
  var place = statusPlace(status, catalog)
  // The last target of a group counts only with its place: without one the VPN
  // could leave the country it is in.
  if ((group === "" || (last && last.name)) && targetMatchesStatus(last, status, api)) return last
  if (group === "") return place
  // NordVPN takes these two from the account, whatever the place.
  if (group === "Dedicated_IP" || group === "Dedicated_Server" || place.kind === "recommended") return { kind: "group", group: group }
  return inGroup(group, place)
}

// The server groups that a protocol has no servers for (`nordvpn groups` and
// `connect` in docs/nordvpn-cli.md).
function lostGroups(protocol) {
  if (!protocol) return []
  return (protocol === "nordwhisper" ? ["Double_VPN", "Onion_Over_VPN", "Dedicated_IP"] : ["Obfuscated"])
    .concat(protocol === "nordlynx" ? [] : ["Dedicated_Server"])
}

// The one of them that a target is in, also one server, or "".
function groupLostWith(protocol, t) {
  return t && lostGroups(protocol).indexOf(t.group) !== -1 ? t.group : ""
}

// The way the connection was made, when it was the panel's own connect and
// the server is still the one it landed on (Service.wayInKey): the fastest
// server, a group, or a place. Null otherwise.
function wayInTarget(vpn) {
  return vpn.wayInKey ? targetFromKey(vpn.wayInKey, vpn.catalog) : null
}

// The way in the head and tooltip name before the place: the fastest server,
// or a server group with no place, from the panel's connect or `nordvpn status`.
// Null for a connect to a country or city.
function viaTarget(vpn) {
  var t = wayInTarget(vpn)
  if (t && t.kind === "recommended") return t
  var group = t ? t.group : statusGroup(vpn.status, vpn.apiServer)
  return group ? { kind: "group", group: group } : null
}
