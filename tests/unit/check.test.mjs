import { test } from "node:test"
import assert from "node:assert/strict"
import { spawnSync } from "node:child_process"
import { cpSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs"
import { tmpdir } from "node:os"
import { dirname, join } from "node:path"

const repo = new URL("../../", import.meta.url)

function copyForCheck(t) {
  const root = mkdtempSync(join(tmpdir(), "nordvpn-check-"))
  t.after(() => rmSync(root, { recursive: true, force: true }))
  const manifest = JSON.parse(readFileSync(new URL("manifest.json", repo), "utf8"))
  for (const file of ["manifest.json", "tools/check.mjs", "texts", "app/logic/Release.js", ...Object.values(manifest.entryPoints)]) {
    const to = join(root, file)
    mkdirSync(dirname(to), { recursive: true })
    cpSync(new URL(file, repo), to, { recursive: true })
  }
  return root
}

function check(root) {
  const result = spawnSync(process.execPath, [join(root, "tools/check.mjs")], {
    encoding: "utf8",
    env: { ...process.env, OMARCHY_PATH: join(root, "no-omarchy") }
  })
  assert.ifError(result.error)
  return result
}

function editManifest(root, edit) {
  const file = join(root, "manifest.json")
  const manifest = JSON.parse(readFileSync(file, "utf8"))
  edit(manifest)
  writeFileSync(file, JSON.stringify(manifest))
}

function editGerman(root, edit) {
  const file = join(root, "texts/de.json")
  const strings = JSON.parse(readFileSync(file, "utf8"))
  edit(strings)
  writeFileSync(file, JSON.stringify(strings))
}

test("L10N-01: the checker accepts the intact copy without Omarchy", t => {
  const { status, stderr } = check(copyForCheck(t))
  assert.equal(status, 0, stderr)
})

const broken = [
  ["a missing language", root => rmSync(join(root, "texts/ja.json")), /texts\/ja\.json: missing/],
  ["a missing key", root => editGerman(root, s => delete s["tab.favorites"]), /texts\/de\.json: no "tab\.favorites"/],
  ["an extra key", root => editGerman(root, s => s["tab.extra"] = "Extra"), /texts\/de\.json: "tab\.extra" is not in texts\/en\.json/],
  ["a wrong plural category", root => editGerman(root, s => {
    s.servers.few = s.servers.one
    delete s.servers.one
  }), /texts\/de\.json: "servers" has the categories few other, de needs one other/],
  ["a changed placeholder", root => editGerman(root, s => {
    assert.match(s.cityInCountry, /%2/)
    s.cityInCountry = s.cityInCountry.replace("%2", "%3")
  }), /texts\/de\.json: "cityInCountry" has the placeholders "%1 %3", English has "%1 %2"/],
  ["a missing manifest entry point", root => rmSync(join(root, "app/Panel.qml")), /manifest\.json: entry point barWidget -> app\/Panel\.qml does not exist/],
  ["a version raised in the manifest only", root => editManifest(root, m => m.version = "99.0.0"), /app\/logic\/Release\.js: VERSION ".*" is not the version "99\.0\.0" of manifest\.json/],
  ["a service and a panel from two folders", root => {
    cpSync(join(root, "app/Service.qml"), join(root, "old/Service.qml"), { recursive: true })
    editManifest(root, m => m.entryPoints.service = "old/Service.qml")
  }, /manifest\.json: the entry points are in different folders/]
]

for (const [name, breakCopy, error] of broken) {
  test(`the checker rejects ${name}`, t => {
    const root = copyForCheck(t)
    breakCopy(root)
    const { status, stderr } = check(root)
    assert.equal(status, 1, stderr)
    assert.match(stderr, error)
  })
}
