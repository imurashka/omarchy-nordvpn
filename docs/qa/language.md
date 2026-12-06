# Languages

The panel speaks the shell's language: 50 files in `texts/`, English the source. `tools/look-panel.sh --language <code>` renders one language without touching the user's choice. `node tools/check.mjs` checks the keys, plural forms and placeholders of every file.

| ID | P | Run | Case | Expected |
|---|---|---|---|---|
| L10N-05 | 1 | sandbox, bar | `ar` | The panel mirrors: glyphs on the right, texts aligned right, the chevron of a country points left; the map and flags are not mirrored; `#282` reads left to right |
| L10N-07 | 2 | bar | Switch the shell's language while the panel is open | The texts change to the new language without a restart |
