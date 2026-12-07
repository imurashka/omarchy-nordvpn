// Loads a plugin/*.js library in node the way QML does: `.pragma library`
// dropped, and each `.import "X.js" as Name` given the loaded X as Name.
// Loaded in this realm, not a vm context, so `instanceof Array` and deep
// equality see the same Array as the tests. The code keeps its lines and the
// file's URL, so `node --test --experimental-test-coverage` counts plugin/*.js.
import { readFileSync } from "node:fs"
import { runInThisContext } from "node:vm"

const loaded = {}

export function load(file) {
  if (loaded[file]) return loaded[file]
  const deps = {}
  const url = new URL(`../../plugin/${file}`, import.meta.url)
  const source = readFileSync(url, "utf8")
    .replace(/^\.pragma library[ \t]*$/m, "")
    .replace(/^\.import "([\w/]+\.js)" as (\w+)[ \t]*$/gm, (_, dep, name) => { deps[name] = load(dep); return "" })
  const names = [...source.matchAll(/^(?:function|var) (\w+)/gm)].map(m => m[1])
  const code = `(function (${Object.keys(deps).join(", ")}) {${source}\nreturn { ${names.join(", ")} }\n})`
  loaded[file] = runInThisContext(code, { filename: url.href })(...Object.values(deps))
  return loaded[file]
}
