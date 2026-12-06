// The README's card of test numbers, drawn like the panel's own numbers card
// (UPTIME, DOWN, UP, LOAD): an SVG that CI turns into a PNG with the panel's
// font, since GitHub shows an SVG image without its fonts.
//
//   statsCard([{ label, value, bar }]) -> SVG text; bar is a share 0..1 or undefined

const W = 880, H = 164, PAD = 16
const BG = "#101315", CARD = "#171a1c", LINE = "#2a2e30", LABEL = "#999c9d", VALUE = "#e2e4e5", TRACK = "#33363a"
const FONT = "JetBrainsMono Nerd Font, JetBrains Mono, monospace"

const esc = s => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")

export function statsCard(cells) {
  const inner = W - 2 * PAD, cw = inner / cells.length
  const parts = cells.map((c, i) => {
    const x = PAD + i * cw, mid = x + cw / 2
    const sep = i > 0 ? `<line x1="${x}" y1="${PAD + 22}" x2="${x}" y2="${H - PAD - 22}" stroke="${LINE}" stroke-width="1"/>` : ""
    const bar = c.bar === undefined ? "" :
      `<rect x="${mid - 45}" y="${PAD + 104}" width="90" height="4" fill="${TRACK}"/>` +
      `<rect x="${mid - 45}" y="${PAD + 104}" width="${(90 * Math.max(0, Math.min(1, c.bar))).toFixed(1)}" height="4" fill="${VALUE}"/>`
    return sep +
      `<text x="${mid}" y="${PAD + 40}" text-anchor="middle" font-size="13" letter-spacing="1.5" fill="${LABEL}">${esc(c.label.toUpperCase())}</text>` +
      `<text x="${mid}" y="${PAD + 82}" text-anchor="middle" font-size="30" fill="${VALUE}">${esc(c.value)}</text>` + bar
  })
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" font-family="${FONT}">` +
    `<rect x="0.5" y="0.5" width="${W - 1}" height="${H - 1}" rx="6" fill="${BG}" stroke="#5a6164"/>` +
    `<rect x="${PAD}" y="${PAD}" width="${W - 2 * PAD}" height="${H - 2 * PAD}" fill="${CARD}"/>` +
    parts.join("") + `</svg>\n`
}
