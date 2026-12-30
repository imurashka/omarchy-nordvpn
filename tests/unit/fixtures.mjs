// What the tests share: CLI output, a catalog, a translator, a Service.
import { load } from "./load.mjs"

const Catalog = load("Catalog.js")
const Cli = load("Cli.js")

// What `nordvpn status` prints while connected, in the format of
// cli/cli_status.go in nordvpn-linux 6.2.1.
export const connectedText = `Status: Connected
Server: Germany #1234
Hostname: de1234.nordvpn.com
IP: 185.130.184.20
Country: Germany
City: Frankfurt
Protocol: NordLynx
Post-quantum VPN: Disabled
Transfer: 1.25 MiB received, 312.40 KiB sent
Uptime: 1 hour 5 minutes 3 seconds
`

export const markup = '<b>x</b> <img src=x> &lt; ${x}'

export const catalog = Catalog.parseCatalog(JSON.stringify([
  { name: "Germany", code: "DE", serverCount: 600, cities: [
    { name: "Frankfurt", serverCount: 300 }, { name: "Berlin", serverCount: 200 }, { name: "Hamburg", serverCount: 100 }] },
  { name: "Lao People's Democratic Republic", code: "LA", serverCount: 2, cities: [{ name: "Vientiane", serverCount: 2 }] },
  { name: "United States", code: "US", serverCount: 2000, cities: [{ name: "New York", serverCount: 400 }, { name: "Seattle", serverCount: 90 }] },
  { name: "<img src=x>", code: "XX", serverCount: 1, cities: [] },
  { name: "Bad code", code: "zz", serverCount: 1, cities: [] },
  { name: "Andorra", code: "AD", serverCount: 2, cities: [{ name: "Andorra la Vella", serverCount: 2 }, { name: "<b>x</b>", serverCount: 1 }] }
]))

export const withCoords = Catalog.parseCatalog(JSON.stringify([
  { name: "Poland", code: "PL", serverCount: 100, cities: [{ name: "Warsaw", serverCount: 100, latitude: 52.25, longitude: 21 }] },
  { name: "Germany", code: "DE", serverCount: 600, cities: [
    { name: "Berlin", serverCount: 200, latitude: 52.5, longitude: 13.4 },
    { name: "Frankfurt", serverCount: 300, latitude: 50.1, longitude: 8.7 },
    { name: "Nowhere", serverCount: 999, latitude: "x", longitude: 1 }] }
]))

// A translator that shows the key and what was filled in: "key|a|b", and
// "key#count|a" for a plural.
export const tr = {
  t: (key, ...args) => [key, ...args].join("|"),
  tn: (key, count, ...args) => [`${key}#${count}`, ...args].join("|"),
  num: n => String(n)
}

// A Service with the given status text and properties.
export function vpn(statusText = "", props = {}) {
  const status = Cli.parseStatus(statusText)
  return {
    installed: true, problem: "", loggedIn: true, catalog, status, vpnSettings: Cli.parseSettings(""), serverLoad: -1, pendingKey: "",
    connected: status.state === "connected", paused: status.state === "paused", connecting: status.state === "connecting",
    blocked: false, settingsOld: false, saving: () => false, email: "", subscription: "", accountDetails: {}, ...props
  }
}
