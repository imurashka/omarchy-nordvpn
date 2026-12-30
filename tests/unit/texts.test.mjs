// texts/ against its guide docs/texts.md, the keys in docs/features.md and NordVPN's own names.
// Run: node --test tests/
import { test } from "node:test"
import assert from "node:assert/strict"
import { readFileSync, readdirSync } from "node:fs"
import { entries } from "./texts.mjs"

const texts = code => JSON.parse(readFileSync(new URL(`../../texts/${code}.json`, import.meta.url), "utf8"))
const forms = value => typeof value === "string" ? [value] : Object.values(value)

test("docs/texts.md has one entry for each text, with its English, and none for a text that is gone", () => {
  const en = Object.entries(texts("en")).filter(([key]) => !key.startsWith("country."))
  assert.deepEqual(entries().map(e => [e.key, e.english]).sort(), en.map(([key, value]) => [key, forms(value)]).sort())
})

// In these the letters come from fonts with other widths: only the panel tells.
const OTHER_WIDTHS = "ar bn fa he hi ja ko si ta th ur zh-CN zh-TW".split(" ")

test("no text of one line is longer than its room in docs/texts.md, where all letters have one width", () => {
  const rooms = entries().filter(e => e.room !== null)
  // An entry that writes its room in another way would drop out here without a word.
  assert.ok(rooms.length >= 150, `only ${rooms.length} rooms were read`)
  const long = []
  for (const code of readdirSync(new URL("../../texts/", import.meta.url)).map(file => file.replace(".json", ""))) {
    if (OTHER_WIDTHS.includes(code)) continue
    const t = texts(code)
    for (const { key, room } of rooms) for (const text of forms(t[key])) {
      const length = [...text.normalize("NFC")].length
      if (length > room) long.push(`${code} ${key}: ${length} of ${room}, ${text}`)
    }
  }
  assert.deepEqual(long, [])
})

test("every key a hint names is in the guide's key table, in the column of its tab", () => {
  const en = texts("en")
  // [the keys of a row, what they do in the search field, what they do elsewhere]; an empty cell is nothing.
  const table = readFileSync(new URL("../../docs/features.md", import.meta.url), "utf8").split("## Keys\n")[1].split("\n").filter(line => line.startsWith("| "))
    .map(line => line.split("|").slice(1, 4).map(cell => cell.trim()))
  const keysIn = column => table.filter(row => row[column] !== "").flatMap(row => [...row[0].matchAll(/`([^`]+)`/g)].map(k => k[1]))
  // The search field takes the keys on every list of places; the panel itself on Settings.
  const columnOf = { favorites: 1, locations: 1, specialty: 1, settings: 2, autoconnect: 1 }
  for (const [view, column] of Object.entries(columnOf)) {
    const keys = en["keys." + view].split(" · ").flatMap(hint => {
      const k = hint.split(" ")[0]
      return k === "↑↓" || k === "←→" ? [...k] : [k]
    })
    assert.ok(keys.length > 2, view)
    assert.deepEqual(keys.filter(k => !keysIn(column).includes(k)), [], `${view}: keys missing from the guide's column ${column + 1}`)
  }
})

test("brand and feature names stay in English in every language", () => {
  const files = readdirSync(new URL("../../texts/", import.meta.url)).filter(f => f.endsWith(".json"))
  assert.ok(files.length > 40)
  const kept = { "setting.killswitch": "Kill Switch", "setting.protection": "Real-time protection", "signin.title": "NordVPN", "protocol.nordlynx": "NordLynx",
    // The consent step must say who asks: NordVPN, not this panel.
    "consent.title": "NordVPN" }
  const bad = files.flatMap(f => {
    const s = texts(f.replace(".json", ""))
    return Object.entries(kept).filter(([key, name]) => !String(s[key]).includes(name)).map(([key]) => `${f} ${key}`)
  })
  assert.deepEqual(bad, [])
})
