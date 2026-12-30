// The README's card of test numbers, drawn like the panel's own numbers card
// (UPTIME, DOWN, UP, LOAD): an SVG that CI turns into a PNG with the panel's
// font, since GitHub shows an SVG image without its fonts. pictures.sh gives
// it the panels' frame and backdrop at the width of the hero's row of panels.
//
// Each cell has a label and value. It can show a bar (a share from 0 to 1)
// and mark a passing result with ok.

const W = 1228, H = 124, PAD = 14
const LINE = "#2a2e30", TRACK = "#33383b"
export const BG = "#101315", CARD = "#171a1c", LABEL = "#adb3b6", VALUE = "#e2e4e5", ACCENT = "#4caf7d"
export const FONT = "JetBrainsMono Nerd Font, JetBrains Mono, monospace"

export const esc = s => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")

// A bar's color by its share: red at 0, yellow at 0.5, green from 0.9 up,
// blended in between.
const STOPS = [[0, [0xe0, 0x5a, 0x52]], [0.5, [0xe0, 0xb8, 0x4c]], [0.9, [0x4c, 0xaf, 0x7d]]]
export function shareColor(share) {
  const s = Math.max(0, Math.min(1, share))
  const i = STOPS.findIndex(([at]) => s < at)
  if (i === -1) return "#" + STOPS.at(-1)[1].map(c => c.toString(16).padStart(2, "0")).join("")
  const [[a, from], [b, to]] = [STOPS[i - 1], STOPS[i]]
  const t = (s - a) / (b - a)
  return "#" + from.map((c, k) => Math.round(c + (to[k] - c) * t).toString(16).padStart(2, "0")).join("")
}

// A bar: the track, and over it the share (0 to 1) in its color.
export function meter(x, y, width, height, share, rx) {
  const rect = (w, fill) => `<rect x="${x}" y="${y}" width="${w}" height="${height}"${rx ? ` rx="${rx}"` : ""} fill="${fill}"/>`
  return rect(width, TRACK) + rect((width * Math.max(0, Math.min(1, share))).toFixed(1), shareColor(share))
}

export function statsCard(cells) {
  const inner = W - 2 * PAD, cw = inner / cells.length
  const parts = cells.map((c, i) => {
    const x = PAD + i * cw, mid = x + cw / 2
    const sep = i > 0 ? `<path d="M${x} ${PAD + 16}V${H - PAD - 16}" stroke="${LINE}"/>` : ""
    const accent = c.bar !== undefined ? meter(mid - 48, PAD + 79, 96, 3, c.bar, 1.5)
      : c.ok ? `<rect x="${mid - 12}" y="${PAD + 79}" width="24" height="3" rx="1.5" fill="${ACCENT}"/>` : ""
    return sep +
      `<text x="${mid}" y="${PAD + 30}" font-size="13" letter-spacing="1.1" fill="${LABEL}">${esc(c.label.toUpperCase())}</text>` +
      `<text x="${mid}" y="${PAD + 64}" font-size="28" fill="${VALUE}">${esc(c.value)}</text>` + accent
  })
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" font-family="${FONT}" text-anchor="middle">` +
    `<rect width="${W}" height="${H}" fill="${BG}"/>` +
    `<rect x="${PAD}" y="${PAD}" width="${inner}" height="${H - 2 * PAD}" rx="6" fill="${CARD}"/>` +
    parts.join("") + `</svg>\n`
}
