// The README's card of test numbers, drawn like the panel's own numbers card
// (UPTIME, DOWN, UP, LOAD): an SVG that CI turns into a PNG with the panel's
// font, since GitHub shows an SVG image without its fonts.
//
// Each cell has a label and value. It can show a bar (a share from 0 to 1)
// and mark a passing result with ok.

const W = 880, H = 112, PAD = 8
const BG = "#101315", CARD = "#171a1c", LINE = "#2a2e30", LABEL = "#adb3b6", VALUE = "#e2e4e5"
const TRACK = "#33383b", ACCENT = "#4caf7d"
const FONT = "JetBrainsMono Nerd Font, JetBrains Mono, monospace"

const esc = s => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")

export function statsCard(cells) {
  const inner = W - 2 * PAD, cw = inner / cells.length
  const parts = cells.map((c, i) => {
    const x = PAD + i * cw, mid = x + cw / 2
    const sep = i > 0 ? `<path d="M${x} 23V89" stroke="${LINE}"/>` : ""
    let accent = c.ok ? `<rect x="${mid - 12}" y="84" width="24" height="3" rx="1.5" fill="${ACCENT}"/>` : ""
    if (c.bar !== undefined) {
      const fill = c.ok === false ? LABEL : ACCENT
      const width = (96 * Math.max(0, Math.min(1, c.bar))).toFixed(1)
      accent = `<rect x="${mid - 48}" y="84" width="96" height="3" rx="1.5" fill="${TRACK}"/>` +
        `<rect x="${mid - 48}" y="84" width="${width}" height="3" rx="1.5" fill="${fill}"/>`
    }
    return sep +
      `<text x="${mid}" y="36" font-size="13" letter-spacing="1.1" fill="${LABEL}">${esc(c.label.toUpperCase())}</text>` +
      `<text x="${mid}" y="70" font-size="28" fill="${VALUE}">${esc(c.value)}</text>` + accent
  })
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" font-family="${FONT}" text-anchor="middle">` +
    `<rect x="0.5" y="0.5" width="${W - 1}" height="${H - 1}" rx="9" fill="${BG}" stroke="#5a6164"/>` +
    `<rect x="${PAD}" y="${PAD}" width="${inner}" height="${H - 2 * PAD}" rx="5" fill="${CARD}"/>` +
    parts.join("") + `</svg>\n`
}
