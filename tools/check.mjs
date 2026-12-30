// Checks what the shell reads before any QML runs, the manifest and the string
// tables, that the code has the manifest's version, and the links of the docs.
//   node tools/check.mjs [ref]
// `ref` is the commit users have, for the texts its code still needs after an
// update: origin/main when it is not given, and no check without that one.
import { execFileSync } from "node:child_process";
import { readFileSync, readdirSync, existsSync } from "node:fs";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";

const read = (p) => JSON.parse(readFileSync(new URL(`../${p}`, import.meta.url), "utf8"));
const errors = [];

const m = read("manifest.json");
for (const k of ["schemaVersion", "id", "name", "version", "entryPoints"]) if (!(k in m)) errors.push(`manifest.json: no "${k}"`);
if (!/^\d+\.\d+\.\d+$/.test(m.version ?? "")) errors.push(`manifest.json: version "${m.version}" is not x.y.z`);
for (const [kind, file] of Object.entries(m.entryPoints ?? {}))
  if (!existsSync(new URL(`../${file}`, import.meta.url))) errors.push(`manifest.json: entry point ${kind} -> ${file} does not exist`);
// An update must never pair a new panel with an old service: both come from one folder.
if (new Set(Object.values(m.entryPoints ?? {}).map((file) => file.split("/").slice(0, -1).join("/"))).size > 1)
  errors.push("manifest.json: the entry points are in different folders");
// The panel tells by the version in its code that an update waits for a restart of the shell.
const code = /^var VERSION = "(.*)"$/m.exec(readFileSync(new URL("../app/logic/Release.js", import.meta.url), "utf8"))?.[1];
if (code !== m.version) errors.push(`app/logic/Release.js: VERSION "${code}" is not the version "${m.version}" of manifest.json`);

// The CLDR plural categories of every Omarchy language, as categories() in
// $OMARCHY_PATH/shell/Commons/Plural.js gives them. The check of a PR runs with
// no Omarchy, so they are copied here; where Omarchy is, on a machine and in
// integration.yml, the copy is compared to it below.
const groups = {
  "one other": "en da fi el hu hi is fil sv tr ur bn si ta uz nl no de sw fa bg et",
  "other": "ja ko vi th zh-CN zh-TW id ms",
  "one many other": "fr es-MX pt ca it pt-BR",
  "one few other": "lt ro cs sr sk hr",
  "one few many other": "pl ru uk",
  "one two other": "he",
  "one two few other": "sl",
  "one two few many other": "ga",
  "zero one other": "lv",
  "zero one two few many other": "ar",
};
const plural = {};
for (const [cats, codes] of Object.entries(groups)) for (const code of codes.split(" ")) plural[code] = cats;

const omarchy = process.env.OMARCHY_PATH || "/usr/share/omarchy";
if (existsSync(`${omarchy}/shell/Commons/Plural.js`)) {
  const P = createRequire(import.meta.url)(`${omarchy}/shell/Commons/Plural.js`);
  const codes = Object.keys(JSON.parse(readFileSync(`${omarchy}/default/i18n/locales.json`, "utf8")));
  for (const code of codes) if (plural[code] !== P.categories(code).join(" ")) errors.push(`tools/check.mjs: plural categories of "${code}" differ from Omarchy's`);
  for (const code of Object.keys(plural)) if (!codes.includes(code)) errors.push(`tools/check.mjs: "${code}" is not an Omarchy language`);
}

// The string tables: every Omarchy language has a file in texts/, and every
// file has every English key, on the line it has in English, the plural
// categories of its language, and the placeholders of the English string.
const placeholders = (s) => (s.match(/%\d+/g) ?? []).sort().join(" ");
const en = read("texts/en.json");
const lines = (p) => readFileSync(new URL(`../${p}`, import.meta.url), "utf8").split("\n").map((line) => /^\s*("[^"]+"):/.exec(line)?.[1] ?? (line.trim() || "blank"));
const layout = lines("texts/en.json");
const files = readdirSync(new URL("../texts", import.meta.url)).sort();
for (const code of Object.keys(plural)) if (!files.includes(`${code}.json`)) errors.push(`texts/${code}.json: missing`);
for (const file of files) {
  const code = file.replace(/\.json$/, "");
  const where = `texts/${file}`;
  if (!file.endsWith(".json") || !(code in plural)) { errors.push(`${where}: not an Omarchy language`); continue; }
  let t;
  try { t = read(where); } catch (e) { errors.push(`${where}: ${e.message}`); continue; }
  for (const k of Object.keys(t)) if (!(k in en)) errors.push(`${where}: "${k}" is not in texts/en.json`);
  const mine = lines(where);
  const at = Array.from({ length: Math.max(mine.length, layout.length) }).findIndex((_, i) => mine[i] !== layout[i]);
  if (at !== -1) errors.push(`${where}: line ${at + 1} is ${mine[at] ?? "missing"}, in texts/en.json it is ${layout[at] ?? "missing"}. Give the file the lines of the English one`);
  for (const [k, source] of Object.entries(en)) {
    if (!(k in t)) { errors.push(`${where}: no "${k}"`); continue; }
    const value = t[k];
    const want = placeholders(typeof source === "string" ? source : source.other);
    let forms;
    if (typeof source === "string") {
      if (typeof value !== "string") { errors.push(`${where}: "${k}" is not a string`); continue; }
      forms = [value];
    } else {
      if (!value || typeof value !== "object" || Array.isArray(value)) { errors.push(`${where}: "${k}" is not a plural entry`); continue; }
      const cats = Object.keys(value).sort().join(" "), need = plural[code].split(" ").sort().join(" ");
      if (cats !== need) errors.push(`${where}: "${k}" has the categories ${cats}, ${code} needs ${need}`);
      forms = Object.values(value);
    }
    for (const form of forms) {
      if (typeof form !== "string" || form.trim() === "") { errors.push(`${where}: "${k}" has an empty form`); continue; }
      if (placeholders(form) !== want) errors.push(`${where}: "${k}" has the placeholders "${placeholders(form)}", English has "${want}"`);    }
  }
}

// After `omarchy plugin update` in a terminal the old code runs until the shell
// restarts, but Omarchy's Translations reads the new texts at once. So a text
// that the code of the last release asks for stays, with its placeholders, until
// a release no longer asks for it. Code in a folder with a new name runs at
// once, so then there is no old code to look after.
const git = (...args) => execFileSync("git", args, { cwd: fileURLToPath(new URL("..", import.meta.url)), encoding: "utf8", maxBuffer: 2 ** 27, stdio: ["ignore", "pipe", "ignore"] });
const release = process.argv[2] ?? "origin/main";
let compared = `the texts were not compared with a release: no ${release}`;
let known = true;
try { git("cat-file", "-e", `${release}^{commit}`); } catch {
  known = false;
  if (process.argv[2]) errors.push(`${release}: no such commit, so nothing says which texts the last release needs`);
}
if (known) {
  compared = `every text ${release} asks for is there`;
  const folder = Object.values(m.entryPoints ?? {})[0]?.split("/")[0];
  let code = "";
  // git grep ends with 1 when it finds nothing: no such folder there.
  try { code = git("grep", "-hI", "", release, "--", folder); } catch {}
  const old = code === "" ? {} : JSON.parse(git("show", `${release}:texts/en.json`));
  if (code === "") compared = `${release} has no ${folder}/, so its code never runs with these texts`;
  // The code has the key whole, or its start ("setting." + id + ".help"); then
  // each word of the rest is somewhere in the code. The country names are not:
  // without its text a country has the English name of the API.
  const keys = [...new Set([...code.matchAll(/"([\w-]+(?:\.[\w-]*)*)"/g)].map((match) => match[1]))];
  const starts = keys.filter((key) => key.includes("."));
  const words = new Set(code.match(/[\w-]+/g));
  const asks = (key) => keys.includes(key) || starts.some((start) => key.startsWith(start) && key.slice(start.length).split(".").every((word) => word === "" || words.has(word)));
  const kind = (value) => typeof value === "string" ? `the placeholders "${placeholders(value)}"` : `plural forms with the placeholders "${placeholders(value.other)}"`;
  for (const [key, value] of Object.entries(old)) {
    if (!asks(key)) continue;
    if (!(key in en)) errors.push(`texts/en.json: no "${key}", which the code of ${release} asks for. After an update it runs with these texts until the shell restarts, so keep the key for one more release, and give a new text a new key`);
    else if (kind(en[key]) !== kind(value)) errors.push(`texts/en.json: "${key}" has ${kind(en[key])}, but the code of ${release} fills ${kind(value)}. Give the new text a new key`);
  }
}

// Each relative link of the docs names a file that is there and, after a #, a
// heading of it, as GitHub makes the anchor of one.
// shortcut: no "-1" for the second heading with the same text, add it when a link needs one.
const root = new URL("..", import.meta.url);
const anchor = (heading) => heading.replace(/\[([^\]]*)\]\([^)]*\)/g, "$1").trim().toLowerCase().replace(/[^\p{L}\p{M}\p{N}_\- ]/gu, "").replaceAll(" ", "-");
let docs = [];
// A copy of the plugin that is no repository has no docs to check.
try { docs = git("ls-files", "*.md").split("\n").filter((doc) => doc && existsSync(new URL(doc, root))); } catch {}
for (const doc of docs) {
  for (const [, link] of readFileSync(new URL(doc, root), "utf8").matchAll(/\]\(([^)\s]+)/g)) {
    if (/^[a-z]+:/.test(link)) continue;
    const [path, heading] = link.split("#");
    const target = path ? new URL(path, new URL(doc, root)) : new URL(doc, root);
    if (!existsSync(target)) errors.push(`${doc}: the link ${link} names no file`);
    else if (heading && ![...readFileSync(target, "utf8").matchAll(/^#+ (.*)$/gm)].some((match) => anchor(match[1]) === heading)) errors.push(`${doc}: the link ${link} names no heading`);
  }
}

if (errors.length) { console.error(errors.join("\n")); process.exit(1); }
console.log(`manifest.json and texts/ are consistent; ${compared}; the links of ${docs.length} docs are right`);
