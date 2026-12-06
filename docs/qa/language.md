# Languages

The panel speaks the shell's language: 50 files in `texts/`, English the source. `tools/look-panel.sh --language <code>` renders one language without touching the user's choice. `node tools/check.mjs` checks the keys, plural forms and placeholders of every file.

| ID | P | Run | Case | Expected |
|---|---|---|---|---|
| L10N-01 | 1 | node | `node tools/check.mjs` | Passes: every Omarchy language has a file with exactly the keys of `en.json`, the plural categories of its language and the English placeholders |
| L10N-02 | 1 | sandbox | Render every state in `en`, `ru`, `de`, `ja`, `ar` | No key shows instead of a text (`main.quick`, `group.Foo`); no text overflows its button or row |
| L10N-03 | 2 | sandbox | `ru`: `1 сервер`, `2 сервера`, `5 серверов`, `21 сервер` | The right plural form for each count |
| L10N-04 | 2 | sandbox | `ar` | Digits as the language writes them (in the numbers, counts and the pause clock) |
| L10N-05 | 1 | sandbox, bar | `ar` | The panel mirrors: glyphs on the right, texts aligned right, the chevron of a country points left; the map and flags are not mirrored; `#282` reads left to right |
| L10N-06 | 2 | sandbox | `ar`, `fa`, `ur` | The panel is a little taller (their font's lines are taller); nothing is cut |
| L10N-07 | 2 | bar | Switch the shell's language while the panel is open | The texts change to the new language without a restart |
| L10N-08 | 3 | sandbox | Brand and feature names in every language | `NordVPN`, `NordLynx`, `Kill Switch`, `Threat Protection`, `Meshnet` stay in English |
| L10N-09 | 3 | sandbox | `zh-CN`, `ko`, `ja`: the key hints | Fit in two lines at most |
| L10N-10 | 2 | sandbox | Change one English string; run `node tools/check.mjs` | It still passes: a stale translation is not caught by any check. Known gap, [grilling: which tests are worth keeping and what is still untested](https://github.com/imurashka/omarchy-nordvpn/issues/11) |
