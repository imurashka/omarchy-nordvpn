// The Marketplace image (preview.png) as an SVG: the NordVPN logo with the
// Omarchy logo on its corner, and the plugin's numbers at the sides, over the
// panel's dotted world map. The Marketplace card shows the picture 2:1 at about
// 350 x 175, so it has numbers and almost no text. Omarchy Store cuts the middle
// square out of it as the plugin's icon, so only the logos stand there.
// .github/ci/make-preview.sh turns it into the PNG.
//
//   node .github/ci/preview-card.mjs <folder with unit.json, integration.json, coverage.json>
//
// The folder holds the badges CI wrote for the latest green run on develop
// (make-preview.sh); languages and the share of NordVPN features are counted here,
// the way .github/ci/badges.mjs counts them for the README.
import { readdirSync, readFileSync } from "node:fs"
import { join } from "node:path"
import { pathToFileURL } from "node:url"
import { featureCounts, featureShare, parseFeatures } from "./features-card.mjs"
import { esc, FONT, shareColor } from "./stats-card.mjs"
import { load } from "../../tests/unit/load.mjs"

const W = 1440, H = 720
const LABEL = "#adb3b6", TRACK = "#33383b"

// The plugin's icon, 590 x 590: the NordVPN logo with the Omarchy logo on its corner. The README shows it too.
const ICON = readFileSync(new URL("../icon.svg", import.meta.url), "utf8")

// Land as dots, the way app/views/WorldMap.qml draws it.
function worldDots(x0, y0, width, cols) {
  const Mask = load("WorldMask.js")
  const north = 74, south = -56, height = width * (north - south) / 360, s = width / cols
  const dots = []
  for (let y = s / 2; y < height; y += s) {
    const lat = north - y / height * (north - south)
    for (let x = s / 2; x < width; x += s)
      if (Mask.isLand(lat, x / width * 360 - 180)) dots.push(`<circle cx="${(x0 + x).toFixed(1)}" cy="${(y0 + y).toFixed(1)}" r="${(s * 0.24).toFixed(1)}"/>`)
  }
  return `<g fill="#e2e4e5" opacity="0.16">${dots.join("")}</g>`
}

// cells: four of { label, value, share? }, the left column first; share from 0 to 1 draws a bar under the value.
export function previewCard(cells) {
  const stats = cells.map((c, i) => {
    const mid = i < 2 ? 190 : 1250, y = i % 2 ? 440 : 150
    const bar = c.share === undefined || c.share === null ? "" :
      `<rect x="${mid - 100}" y="${y + 150}" width="200" height="12" fill="${TRACK}"/>` +
      `<rect x="${mid - 100}" y="${y + 150}" width="${(200 * Math.max(0, Math.min(1, c.share))).toFixed(1)}" height="12" fill="${shareColor(c.share)}"/>`
    return `<text x="${mid}" y="${y}" font-size="36" letter-spacing="4" fill="${LABEL}">${esc(c.label.toUpperCase())}</text>` +
      `<text x="${mid}" y="${y + 122}" font-size="112" font-weight="800" fill="#fff">${esc(c.value)}</text>` + bar
  })
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" font-family="${FONT}" text-anchor="middle">` +
    `<defs><radialGradient id="bg" cx="50%" cy="50%" r="70%"><stop offset="0" stop-color="#1f2a33"/><stop offset="0.5" stop-color="#141a1e"/><stop offset="1" stop-color="#0d1012"/></radialGradient>` +
    `<linearGradient id="sides"><stop offset="0.17" stop-color="#fff"/><stop offset="0.27" stop-color="#000"/><stop offset="0.73" stop-color="#000"/><stop offset="0.83" stop-color="#fff"/></linearGradient>` +
    `<mask id="map"><rect width="${W}" height="${H}" fill="url(#sides)"/></mask>` +
    `<filter id="glow" x="-50%" y="-50%" width="200%" height="200%"><feDropShadow dx="0" dy="0" stdDeviation="26" flood-color="#3E5FFF" flood-opacity="0.55"/></filter></defs>` +
    `<rect width="${W}" height="${H}" fill="url(#bg)"/><g mask="url(#map)">${worldDots(-30, 60, 1500, 75)}</g>` +
    `<g filter="url(#glow)">${ICON.replace("<svg ", '<svg x="470" y="100" width="576" height="576" ')}</g>` +
    stats.join("") + `</svg>\n`
}

// "118 passing" or "3 of 118 failing" gives 118; anything else null.
export function testCount(message) {
  const m = String(message).match(/(\d+) (?:passing|failing)$/)
  return m ? Number(m[1]) : null
}

// 1251 gives "1K+", as wide as "73%" beside it: the font gives every character the same room.
export const shortCount = n => n < 1000 ? n : `${Math.floor(n / 1000)}K+`

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const dir = process.argv[2]
  const badge = name => JSON.parse(readFileSync(join(dir, `${name}.json`), "utf8")).message
  const repoFile = name => new URL(`../../${name}`, import.meta.url)
  const unit = testCount(badge("unit")), integration = testCount(badge("integration"))
  const coverage = parseFloat(badge("coverage"))
  const share = featureShare(featureCounts(parseFeatures(readFileSync(repoFile("docs/nordvpn-features.md"), "utf8"))))
  process.stdout.write(previewCard([
    { label: "languages", value: readdirSync(repoFile("texts/")).filter(f => f.endsWith(".json")).length },
    { label: "tests", value: unit === null || integration === null ? "—" : shortCount(unit + integration) },
    { label: "features", value: share === null ? "—" : `${Math.round(share * 100)}%`, share },
    { label: "coverage", value: Number.isNaN(coverage) ? "—" : `${Math.round(coverage)}%`, share: Number.isNaN(coverage) ? null : coverage / 100 }
  ]))
}
