// Loads a plugin/*.js library in node the way QML does: `.pragma library`
// dropped, and each `.import "X.js" as Name` given the loaded X as Name.
// Loaded in this realm, not a vm context, so `instanceof Array` and deep
// equality see the same Array as the tests.
import { readFileSync } from "node:fs"

const loaded = {}

export function load(file) {
  if (loaded[file]) return loaded[file]
  const deps = {}
  const source = readFileSync(new URL(`../../plugin/${file}`, import.meta.url), "utf8")
    .replace(/^\.pragma library\s*$/m, "")
    .replace(/^\.import "(\w+\.js)" as (\w+)\s*$/gm, (_, dep, name) => { deps[name] = load(dep); return "" })
  const names = [...source.matchAll(/^(?:function|var) (\w+)/gm)].map(m => m[1])
  loaded[file] = new Function(...Object.keys(deps), `${source}\nreturn { ${names.join(", ")} }`)(...Object.values(deps))
  return loaded[file]
}
