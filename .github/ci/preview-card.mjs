// The Marketplace image (preview.png) as an SVG: the NordVPN logo, the name
// and a Quick connect button over the panel's dotted world map, and the
// plugin's numbers in a card drawn like the panel's own numbers card. The
// Marketplace card shows the picture 2:1 at about 350 x 175, so it has
// numbers and almost no text. .github/ci/make-preview.sh turns it into the PNG.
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
const LINE = "#2a2e30", LABEL = "#adb3b6", TRACK = "#33383b"

// The NordVPN app icon, as the nordvpn package installs it (nordvpn.svg, 512 x 512).
const LOGO = `<rect width="512" height="512" rx="100" fill="#3E5FFF"/><path fill="#fff" fill-rule="evenodd" d="M121.168 366.52C101.271 339.161 89.6001 305.393 89.6001 268.754C89.6001 176.872 163.929 102.4 255.668 102.4C347.407 102.4 421.735 176.872 421.735 268.898C421.735 305.393 410.017 339.161 390.167 366.664L310.386 236.756L302.637 249.814L310.386 286.021L255.524 192.13L221.756 249.431L229.648 286.069L200.902 236.947L121.168 366.52Z"/>`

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

// cells: [{ label, value, share? }], share from 0 to 1 draws a bar under the value.
export function previewCard(cells) {
  const cx = 140, cy = 300, cw = 1160 / cells.length, ch = 300
  const stats = cells.map((c, i) => {
    const mid = cx + i * cw + cw / 2
    const sep = i ? `<path d="M${cx + i * cw} ${cy}V${cy + ch}" stroke="${LINE}" stroke-width="2"/>` : ""
    const bar = c.share === undefined || c.share === null ? "" :
      `<rect x="${mid - 100}" y="${cy + 244}" width="200" height="12" fill="${TRACK}"/>` +
      `<rect x="${mid - 100}" y="${cy + 244}" width="${(200 * Math.max(0, Math.min(1, c.share))).toFixed(1)}" height="12" fill="${shareColor(c.share)}"/>`
    return sep +
      `<text x="${mid}" y="${cy + 92}" font-size="34" letter-spacing="5" fill="${LABEL}">${esc(c.label.toUpperCase())}</text>` +
      `<text x="${mid}" y="${cy + 212}" font-size="100" font-weight="800" fill="#fff">${esc(c.value)}</text>` + bar
  })
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" font-family="${FONT}" text-anchor="middle">` +
    `<defs><radialGradient id="bg" cx="50%" cy="45%" r="75%"><stop offset="0" stop-color="#1f2a33"/><stop offset="0.45" stop-color="#141a1e"/><stop offset="1" stop-color="#0d1012"/></radialGradient>` +
    `<filter id="shadow" x="-10%" y="-10%" width="120%" height="130%"><feDropShadow dx="0" dy="30" stdDeviation="40" flood-color="#000" flood-opacity="0.6"/></filter>` +
    `<filter id="glow" x="-50%" y="-50%" width="200%" height="200%"><feDropShadow dx="0" dy="0" stdDeviation="40" flood-color="#3E5FFF" flood-opacity="0.45"/></filter></defs>` +
    `<rect width="${W}" height="${H}" fill="url(#bg)"/>` + worldDots(-30, -20, 1500, 75) +
    `<rect x="90" y="70" width="1260" height="580" rx="28" fill="#101315" fill-opacity="0.92" stroke="#4a5156" stroke-width="2" filter="url(#shadow)"/>` +
    `<g transform="translate(140 115) scale(${130 / 512})" filter="url(#glow)">${LOGO}</g>` +
    `<text x="310" y="188" font-size="84" font-weight="800" letter-spacing="-2" fill="#fff" text-anchor="start">NordVPN</text>` +
    `<text x="314" y="230" font-size="28" letter-spacing="6" fill="#8a9094" text-anchor="start">OMARCHY BAR</text>` +
    `<rect x="860" y="135" width="440" height="90" fill="#25292b" stroke="#4f5559" stroke-width="2"/>` +
    `<text x="1080" y="193" font-size="38" font-weight="700" fill="#e2e4e5">&#xf0e7;  Quick connect</text>` +
    `<rect x="${cx}" y="${cy}" width="1160" height="${ch}" rx="18" fill="#171a1c"/>` +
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
    { label: "features", value: share === null ? "—" : `${Math.round(share * 100)}%`, share },
    { label: "tests", value: unit === null || integration === null ? "—" : shortCount(unit + integration) },
    { label: "coverage", value: Number.isNaN(coverage) ? "—" : `${Math.round(coverage)}%`, share: Number.isNaN(coverage) ? null : coverage / 100 }
  ]))
}
