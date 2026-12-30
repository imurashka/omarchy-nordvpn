// Loads an app/logic/*.js library in node the way QML does: `.pragma library`
// blanked, and each `.import "X.js" as Name` given the loaded X as Name.
// The coverage takes offsets in the text that ran for offsets in the file, so
// every character stays where it is, with nothing put in front.
import { readFileSync } from "node:fs"
import { compileFunction } from "node:vm"

const loaded = {}
const blank = line => " ".repeat(line.length)

// `file` is relative to `base`, as QML resolves an `.import` against the file that has it.
export function load(file, base = new URL("../../app/logic/", import.meta.url)) {
  const url = new URL(file, base)
  if (loaded[url.href]) return loaded[url.href]
  const deps = {}
  const source = readFileSync(url, "utf8")
    .replace(/^\.pragma library[ \t]*$/m, blank)
    .replace(/^\.import "([\w./]+\.js)" as (\w+)[ \t]*$/gm, (line, dep, name) => { deps[name] = load(dep, url); return blank(line) })
  const names = [...source.matchAll(/^(?:function|var) (\w+)/gm)].map(m => m[1])
  loaded[url.href] = compileFunction(`${source}\nreturn { ${names.join(", ")} }`, Object.keys(deps), { filename: url.href })(...Object.values(deps))
  return loaded[url.href]
}
