// Reads the entries of docs/texts.md: the English that each quotes and its room.
import { readFileSync } from "node:fs"

const page = readFileSync(new URL("../../docs/texts.md", import.meta.url), "utf8")

// One for each key: { key, english, room }. `english` has the text, or the forms
// of a plural entry. `room` is a number where the entry says "Room: 44, head line",
// a text of one line. It is null for the others: "56 a line", "53 with the
// address", "shares 45".
export function entries() {
  // An item of a list, to the next one or an empty line. It can hold several keys.
  return page.split(/^(?=- `)/m).map(item => item.split("\n\n")[0]).flatMap(item => {
    const room = /Room: (\d+)[,;.]/.exec(item)
    return [...item.matchAll(/(?:^- |, |<br>)`([\w.-]+)`:? ("[^"]*"(?: \/ "[^"]*")*)/g)]
      .map(([, key, quotes]) => ({ key, english: quotes.slice(1, -1).split('" / "'), room: room ? Number(room[1]) : null }))
  })
}
