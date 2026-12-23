// Checks what the shell reads before any QML runs, the manifest and the string
// tables, and that the code has the manifest's version.
import { readFileSync, readdirSync, existsSync } from "node:fs";
import { createRequire } from "node:module";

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
// $OMARCHY_PATH/shell/Commons/Plural.js gives them. CI has no Omarchy, so they
// are copied here; on a machine with Omarchy the copy is compared to it below.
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
// file has every English key, the plural categories of its language, and the
// placeholders of the English string.
const placeholders = (s) => (s.match(/%\d+/g) ?? []).sort().join(" ");
const en = read("texts/en.json");
const files = readdirSync(new URL("../texts", import.meta.url)).sort();
for (const code of Object.keys(plural)) if (!files.includes(`${code}.json`)) errors.push(`texts/${code}.json: missing`);
for (const file of files) {
  const code = file.replace(/\.json$/, "");
  const where = `texts/${file}`;
  if (!file.endsWith(".json") || !(code in plural)) { errors.push(`${where}: not an Omarchy language`); continue; }
  let t;
  try { t = read(where); } catch (e) { errors.push(`${where}: ${e.message}`); continue; }
  for (const k of Object.keys(t)) if (!(k in en)) errors.push(`${where}: "${k}" is not in texts/en.json`);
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

if (errors.length) { console.error(errors.join("\n")); process.exit(1); }
console.log("manifest.json and texts/ are consistent");
