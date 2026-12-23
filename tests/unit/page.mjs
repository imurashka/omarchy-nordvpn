// Reads docs/nordvpn-cli.md, the one list of what the real client prints: the
// fake is held to it by fake.test.mjs on every PR, and the client of the day by
// .github/ci/client-check.mjs every week.
import assert from "node:assert/strict"
import { readFileSync } from "node:fs"

export const doc = readFileSync(new URL("../../docs/nordvpn-cli.md", import.meta.url), "utf8")

// The text under a heading, up to the next heading.
export function section(title) {
  const lines = doc.split("\n")
  const start = lines.findIndex(l => /^#+ /.test(l) && l.replace(/^#+ /, "") === title)
  assert.notEqual(start, -1, `no section "${title}"`)
  const end = lines.findIndex((l, i) => i > start && /^#+ /.test(l))
  return lines.slice(start + 1, end === -1 ? undefined : end).join("\n")
}

// The n-th code block of a section, also one inside a list.
export function block(title, n = 0) {
  const found = [...section(title).matchAll(/^( *)```\n([\s\S]*?)^\1```$/gm)][n]
  assert.ok(found, `no code block ${n} in "${title}"`)
  return found[2].replaceAll("\n" + found[1], "\n").slice(found[1].length)
}

// A section's table, the header first, each row a list of cells.
function cells(title) {
  const lines = section(title).split("\n").filter(l => l.startsWith("|"))
  assert.ok(lines.length > 2, `no table in "${title}"`)
  return lines.map(l => l.slice(1, -1).split(" | ").map(c => c.trim()))
}

// The rows of a section's table.
export const table = title => cells(title).slice(2)

export const quoted = cell => [...cell.matchAll(/``(.+?)``|`([^`]+)`/g)].map(m => m[1] || m[2])
export const code = cell => Number(/^\**(\d)/.exec(cell)[1])
export const escaped = s => s.replace(/[.*+?^${}()|[\]\\/]/g, "\\$&")

// The rows of a table with the columns `Output` and `rc`: { key, output, rc },
// the key being the cells before `Output`. "the same with `X`" and "the same,
// and on the next line" are written out from the row above.
export function rows(title) {
  const [header, , ...body] = cells(title)
  const at = header.indexOf("Output")
  let above = ""
  return body.map(row => {
    const key = row.slice(0, at).join(": ")
    let output = row[at]
    if (/^the same with /.test(output)) output = above.replace(/OpenVPN \(UDP\)/, quoted(output)[0])
    else if (/^the same, and /.test(output)) output = above + output
    else above = output
    // Of two values in a cell (`'enabled'` or `'disabled'`) the first is the text.
    if (/^undefined/.test(key)) output = "`" + quoted(output)[0] + "`"
    return { key, output, rc: code(row[header.indexOf("rc")]) }
  })
}

// A text of the page as a pattern: `[...]` and a last `...` stand for what is
// left out, `<value>` and `<uuid v4>` for what changes.
export function pattern(text) {
  return escaped(text.trimEnd())
    .replace(/\\\[\\\.\\\.\\\.\\\]/g, ".*")
    .replace(/ \\\.\\\.\\\.$/, "")
    .replace("<value>", "(enabled|disabled)")
    .replace("<uuid v4>", "[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[0-9a-f]{4}-[0-9a-f]{12}$")
}

// Every quoted text of `cell`, in its order and each at the start of a line.
export function outputPattern(cell) {
  const texts = quoted(cell)
  assert.ok(texts.length > 0, "the cell quotes no text: " + cell)
  return new RegExp(texts.map(t => "^" + pattern(t)).join("[\\s\\S]*?"), "m")
}

// A sentence a test checks: it must stand on the page.
export function said(text) {
  assert.ok(doc.includes(text), `not in docs/nordvpn-cli.md: ${text}`)
  return text
}
