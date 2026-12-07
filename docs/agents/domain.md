# Domain docs

How the engineering skills read this repository's domain docs when they explore the code. The repository has one context: one glossary and one ADR folder.

## Before exploring, read these

- **`GLOSSARY.md`** at the repository root.
- **`docs/adr/`**: read the ADRs that touch the area you are about to work in.

If a file is not there, go on without it. The `/domain-modeling` skill creates `GLOSSARY.md` with its first term and the ADR folder with its first decision.

## File structure

```
/
├── AGENTS.md
├── GLOSSARY.md
├── docs/
│   ├── adr/
│   │   └── 0001-<decision>.md
│   └── agents/
└── plugin/
    ├── Panel.qml
    ├── views/
    └── logic/Cli.js, Catalog.js, ...
```

## Use the glossary's vocabulary

When your output names a domain concept (in an issue title, a refactor proposal, a hypothesis, a test name), use the term as the glossary defines it. Do not use a word that the glossary lists under _Avoid_.

A concept with no term in the glossary means one of two things: you are inventing a word the project does not use, so pick the project's word; or the glossary has a real gap, so add the term with `/domain-modeling`.

## Flag ADR conflicts

When your output contradicts an ADR, say so openly. An ADR records what was decided then; where the better shape contradicts one, amend the ADR in the same PR and say what changed:

> _Contradicts ADR-0001 (<title>), but worth reopening because..._
