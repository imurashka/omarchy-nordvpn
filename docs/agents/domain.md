# Domain docs

How the engineering skills read this repository's domain docs when they explore the code. The repository has one context and one glossary.

## Before exploring, read these

- **`GLOSSARY.md`** at the repository root.
- **[NordVPN decides](../how-it-works.md#nordvpn-decides)**, the rule every change follows, and in [panel.md](../panel.md) the area you are about to work in. These two are the record of the maintainer's decisions about the plugin.

There are no ADRs, and `docs/adr/` is not created, not by `/domain-modeling` either: a decision goes into the doc that owns its subject. When your output contradicts one, say so openly, and change that doc in the same PR.

## Use the glossary's vocabulary

When your output names a domain concept (in an issue title, a refactor proposal, a hypothesis, a test name), use the term as the glossary defines it. Do not use a word that the glossary lists under _Avoid_.

A concept with no term in the glossary means one of two things: you are inventing a word the project does not use, so pick the project's word; or the glossary has a real gap, so add the term with `/domain-modeling`.
