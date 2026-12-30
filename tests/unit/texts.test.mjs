import { test } from "node:test"
import assert from "node:assert/strict"
import { readFileSync, readdirSync } from "node:fs"
import { entries } from "./texts.mjs"

const texts = code => JSON.parse(readFileSync(new URL(`../../texts/${code}.json`, import.meta.url), "utf8"))
const forms = value => typeof value === "string" ? [value] : Object.values(value)

test("L10N-21: docs/texts.md has one entry for each text, with its English, and none for a text that is gone", () => {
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
