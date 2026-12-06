// Checks what the shell reads before any QML runs: the manifest and the string tables.
import { readFileSync, existsSync } from "node:fs";

const read = (p) => JSON.parse(readFileSync(new URL(`../${p}`, import.meta.url), "utf8"));
const errors = [];

const m = read("manifest.json");
for (const k of ["schemaVersion", "id", "name", "version", "entryPoints"]) if (!(k in m)) errors.push(`manifest.json: no "${k}"`);
if (!/^\d+\.\d+\.\d+$/.test(m.version ?? "")) errors.push(`manifest.json: version "${m.version}" is not x.y.z`);
for (const [kind, file] of Object.entries(m.entryPoints ?? {}))
  if (!existsSync(new URL(`../${file}`, import.meta.url))) errors.push(`manifest.json: entry point ${kind} -> ${file} does not exist`);

const en = read("plugin/i18n/en.json"), ru = read("plugin/i18n/ru.json");
for (const k of Object.keys(en)) if (!(k in ru)) errors.push(`plugin/i18n/ru.json: no "${k}"`);
for (const k of Object.keys(ru)) if (!(k in en)) errors.push(`plugin/i18n/en.json: no "${k}"`);

if (errors.length) { console.error(errors.join("\n")); process.exit(1); }
console.log("manifest.json and i18n are consistent");
