// The README's picture of NordVPN features, read from docs/nordvpn-features.md
// and drawn like the panel: one dark card per area with its share as a meter,
// one row per feature with its command, and the status at the right. Two SVG
// columns; pictures.sh frames them like panels side by side.

import { shareColor } from "./stats-card.mjs"

const W = 604, PAD = 14, GAP = 12, HEAD = 54, ROW = 64, INSET = 18
const BG = "#101315", CARD = "#171a1c", LINE = "#24282a", LABEL = "#adb3b6", VALUE = "#e2e4e5"
const DIM = "#6f7679", FAINT = "#4d5457", TRACK = "#33383b", ACCENT = "#4caf7d"
const FONT = "JetBrainsMono Nerd Font, JetBrains Mono, monospace"
const STATUSES = { "Yes": "yes", "Partly": "partly", "Not yet": "notYet" }

const esc = s => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")

// Areas from `## <area>` and the rows of their tables, in the file's order.
export function parseFeatures(md) {
  const areas = []
  for (const line of md.split(/\r?\n/)) {
    const heading = line.match(/^##[ \t]+(.+?)\s*$/)
    if (heading) {
      areas.push({ name: heading[1], rows: [] })
      continue
    }
    if (!areas.length || !line.trim().startsWith("|")) continue
    const [, name, command = "", status = "", notes = ""] = line.split("|").map(cell => cell.trim())
    if (!(status in STATUSES)) continue
    const issue = notes.match(/\[(#\d+)\]/)?.[1] ?? ""
    areas.at(-1).rows.push({ name, command: command.replace(/`/g, ""), status: STATUSES[status], issue })
  }
  return areas.filter(area => area.rows.length)
}

export function featureCounts(areas) {
  const counts = { yes: 0, partly: 0, notYet: 0 }
  for (const area of areas) for (const row of area.rows) counts[row.status]++
  return counts
}

// The share of NordVPN features the plugin supports, a partly one as half;
// null when there are none.
export function featureShare({ yes, partly, notYet }) {
  const all = yes + partly + notYet
  return all ? (yes + partly / 2) / all : null
}

const areaHeight = area => HEAD + area.rows.length * ROW

// Split the areas, in order, where the two columns come out closest in height.
export function splitColumns(areas) {
  const total = areas.reduce((sum, area) => sum + areaHeight(area), 0)
  let best = 1, bestDiff = Infinity, left = 0
  for (let i = 1; i < areas.length; i++) {
    left += areaHeight(areas[i - 1])
    const diff = Math.abs(total - 2 * left)
    if (diff < bestDiff) [best, bestDiff] = [i, diff]
  }
  return [areas.slice(0, best), areas.slice(best)]
}

const columnHeight = areas => 2 * PAD + areas.reduce((sum, area) => sum + areaHeight(area), 0) + GAP * (areas.length - 1)

function drawArea(area, y) {
  const x = PAD, w = W - 2 * PAD, right = x + w - INSET
  const { yes, partly } = featureCounts([area])
  const share = (yes + partly / 2) / area.rows.length
  const out = [
    `<rect x="${x}" y="${y}" width="${w}" height="${areaHeight(area)}" rx="6" fill="${CARD}"/>`,
    `<text x="${x + INSET}" y="${y + 29}" font-size="14" letter-spacing="1.1" fill="${LABEL}">${esc(area.name.toUpperCase())}</text>`,
    `<text x="${right}" y="${y + 29}" font-size="15" fill="${VALUE}" text-anchor="end">${yes} <tspan fill="${DIM}">/ ${area.rows.length}</tspan></text>`,
    `<rect x="${x + INSET}" y="${y + 41}" width="${w - 2 * INSET}" height="3" rx="1.5" fill="${TRACK}"/>`,
    `<rect x="${x + INSET}" y="${y + 41}" width="${((w - 2 * INSET) * share).toFixed(1)}" height="3" rx="1.5" fill="${shareColor(share)}"/>`
  ]
  area.rows.forEach((row, i) => {
    const top = y + HEAD + i * ROW
    const off = row.status === "notYet"
    if (i > 0) out.push(`<path d="M${x + INSET} ${top}H${right}" stroke="${LINE}"/>`)
    out.push(
      `<text x="${x + INSET}" y="${top + 28}" font-size="21" fill="${off ? DIM : VALUE}">${esc(row.name)}</text>`,
      `<text x="${x + INSET}" y="${top + 50}" font-size="15" fill="${off ? FAINT : DIM}">${esc(row.command)}</text>`)
    const mid = top + ROW / 2
    if (row.status === "yes") {
      out.push(`<path d="M${right - 16} ${mid}l5 5l10-11" fill="none" stroke="${ACCENT}" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/>`)
    } else if (row.status === "partly") {
      out.push(`<rect x="${right - 66}" y="${mid - 11}" width="66" height="22" rx="4" fill="none" stroke="${LABEL}" stroke-opacity="0.5"/>`,
        `<text x="${right - 33}" y="${mid + 4}" font-size="11" letter-spacing="1" fill="${LABEL}" text-anchor="middle">PARTLY</text>`)
    } else {
      out.push(`<text x="${right}" y="${mid + 5}" font-size="15" fill="${DIM}" text-anchor="end">${esc(row.issue || "—")}</text>`)
    }
  })
  return out.join("")
}

// Both columns get the height of the taller one, so the framed panels line up.
export function featureColumns(areas) {
  const columns = splitColumns(areas)
  const H = Math.max(...columns.map(columnHeight))
  return columns.map(column => {
    let y = PAD
    const parts = column.map(area => {
      const svg = drawArea(area, y)
      y += areaHeight(area) + GAP
      return svg
    })
    return `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" font-family="${FONT}" xml:space="preserve">` +
      `<rect width="${W}" height="${H}" fill="${BG}"/>` + parts.join("") + `</svg>\n`
  })
}
