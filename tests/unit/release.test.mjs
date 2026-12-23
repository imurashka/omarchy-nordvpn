// Tests for Release.js. Run: node --test tests/
import { test } from "node:test"
import assert from "node:assert/strict"
import { load } from "./load.mjs"

const Release = load("Release.js")

const answer = (over) => JSON.stringify({ tag_name: "v1.0.1", html_url: "https://github.com/imurashka/omarchy-nordvpn/releases/tag/v1.0.1", draft: false, prerelease: false, ...over })

test("parseLatest: a vX.Y.Z release gives its version and page", () => {
  assert.deepEqual(Release.parseLatest(answer()), { version: "1.0.1", url: "https://github.com/imurashka/omarchy-nordvpn/releases/tag/v1.0.1" })
  assert.equal(Release.parseLatest(answer({ tag_name: "2.10.0" })).version, "2.10.0")
})

test("parseLatest: no release for broken JSON, other tags, drafts and pre-releases", () => {
  for (const text of ["", "not json", "null", "{}", '{"message":"API rate limit exceeded"}', answer({ tag_name: "v1.0" }),
    answer({ tag_name: "v1.0.1-beta" }), answer({ tag_name: 101 }), answer({ draft: true }), answer({ prerelease: true })]) {
    assert.equal(Release.parseLatest(text), null, text)
  }
})

test("parseLatest: a page that is not on github.com is dropped", () => {
  assert.equal(Release.parseLatest(answer({ html_url: "javascript:alert(1)" })).url, "")
  assert.equal(Release.parseLatest(answer({ html_url: undefined })).url, "")
})

test("manifestVersion: the version of the files on the disk, none when they cannot be read", () => {
  assert.equal(Release.manifestVersion('{"version":"1.2.0"}'), "1.2.0")
  for (const text of ["", "{", "null", "{}", '{"version":12}']) assert.equal(Release.manifestVersion(text), "", text)
})

test("isNewer compares X.Y.Z by number", () => {
  assert.equal(Release.isNewer("1.0.1", "1.0.0"), true)
  assert.equal(Release.isNewer("1.0.10", "1.0.9"), true)
  assert.equal(Release.isNewer("2.0.0", "1.9.9"), true)
  assert.equal(Release.isNewer("1.0.0", "1.0.0"), false)
  assert.equal(Release.isNewer("1.0.9", "1.0.10"), false)
  assert.equal(Release.isNewer("1.0.1", ""), false)
  assert.equal(Release.isNewer("1.0.1", undefined), false)
  assert.equal(Release.isNewer("1.0", "0.9.0"), false)
})
