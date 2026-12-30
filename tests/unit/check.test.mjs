import { test } from "node:test"
import assert from "node:assert/strict"
import { spawnSync } from "node:child_process"
import { cpSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs"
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

function check(root, ...args) {
  const result = spawnSync(process.execPath, [join(root, "tools/check.mjs"), ...args], {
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

function editTexts(root, name, edit) {
  const file = join(root, "texts", name)
  const strings = JSON.parse(readFileSync(file, "utf8"))
  edit(strings)
  writeFileSync(file, "{\n" + Object.entries(strings).map(([key, value]) => `  ${JSON.stringify(key)}: ${JSON.stringify(value)}`).join(",\n") + "\n}\n")
}
const editGerman = (root, edit) => editTexts(root, "de.json", edit)
const editAll = (root, edit) => readdirSync(join(root, "texts")).forEach(name => editTexts(root, name, edit))

// The plugin as users have it, in a commit; `edit` changes it first.
function released(t, edit = () => {}) {
  const root = copyForCheck(t)
  cpSync(new URL("app", repo), join(root, "app"), { recursive: true })
  edit(root)
  for (const args of [["init", "-q"], ["add", "."], ["-c", "user.name=t", "-c", "user.email=t@example.com", "-c", "commit.gpgsign=false", "commit", "-q", "-m", "release"]])
    assert.equal(spawnSync("git", args, { cwd: root }).status, 0, "git " + args[0])
  return root
}

test("L10N-01: the checker accepts the intact copy without Omarchy", t => {
  const { status, stderr } = check(copyForCheck(t))
  assert.equal(status, 0, stderr)
})

const broken = [
  ["a missing language", root => rmSync(join(root, "texts/ja.json")), /texts\/ja\.json: missing/],
  ["a missing key", root => editGerman(root, s => delete s["tab.favorites"]), /texts\/de\.json: no "tab\.favorites"/],
  ["an extra key", root => editGerman(root, s => s["tab.extra"] = "Extra"), /texts\/de\.json: "tab\.extra" is not in texts\/en\.json/],
  ["a key on another line than in English", root => {
    const file = join(root, "texts/de.json")
    writeFileSync(file, readFileSync(file, "utf8").replace("\n\n", "\n"))
  }, /texts\/de\.json: line \d+ is "[\w.]+", in texts\/en\.json it is blank/],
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

// After an update the old code runs with the new texts until the shell restarts.
const needed = [
  ["a text the last release asks for by its key", s => delete s["main.quick"], /no "main\.quick", which the code of HEAD asks for/],
  ["a text the last release puts together", s => delete s["setting.tray.help"], /no "setting\.tray\.help", which the code of HEAD asks for/],
  ["a text with other placeholders than the last release fills", s => s["hero.connectingTo"] += " %2", /"hero\.connectingTo" has the placeholders "%1 %2", but the code of HEAD fills the placeholders "%1"/]
]

for (const [name, edit, error] of needed) {
  test(`the checker keeps ${name}`, t => {
    const root = released(t)
    editAll(root, edit)
    const { status, stderr } = check(root, "HEAD")
    assert.equal(status, 1, stderr)
    assert.match(stderr, error)
  })
}

test("the checker rejects a link of the docs to no file or no heading", t => {
  const root = released(t, root => writeFileSync(join(root, "README.md"), "# The `one` heading\n[a](#the-one-heading) [b](https://a.b/c#d) [c](manifest.json) [d](#gone) [e](docs/gone.md#x)\n"))
  const { status, stderr } = check(root, "HEAD")
  assert.equal(status, 1, stderr)
  assert.equal(stderr, "README.md: the link #gone names no heading\nREADME.md: the link docs/gone.md#x names no file\n")
})

test("the checker lets a text go that the last release no longer asks for, and new ones come", t => {
  const root = released(t, root => editAll(root, s => s["signin.gone"] = "Gone"))
  editAll(root, s => { delete s["signin.gone"]; s["signin.fresh"] = "Fresh" })
  const { status, stdout, stderr } = check(root, "HEAD")
  assert.equal(status, 0, stderr)
  assert.match(stdout, /every text HEAD asks for is there/)
})

test("the checker rejects a release it cannot read, but only one it was given", t => {
  const root = released(t)
  assert.match(check(root, "no-such-release").stderr, /no-such-release: no such commit/)
  const { status, stdout } = check(root)
  assert.equal(status, 0)
  assert.match(stdout, /not compared with a release: no origin\/main/)
})
