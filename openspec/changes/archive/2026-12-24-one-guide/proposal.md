## Why
The full guide exists twice: `docs/user-guide.md` (3,941 lines, about 44,000 words) and the Antora pages (about 46,000 words). Every change is written twice and the two drift. Research item P10, authorized for round 93. Feature: user docs. Depends on: nothing; early in the round so that later items write their docs once.

## What Changes
- The Antora pages become the only full guide.
- `docs/user-guide.md` keeps the introduction, the install steps, the relationship note and links into the published site (https://rar91279.github.io/devtools/).
- Text that only the user guide has moves to the matching page first. Timeline facts missing in `timeline.adoc` stay in the user guide, because that page is the user's own work in progress.
- Links, tests and specs that point into the old sections follow.

Aurelia 1: its page exists already; the Aurelia 1 notes of the user guide move with their sections.

## Capabilities
### Modified Capabilities
- `user-docs`: one full guide, a short entry file, changed sources for the text checks.

## Impact
`docs/user-guide.md`, `docs/antora/modules/ROOT/pages/*` except `timeline.adoc`, `README.md`, `docs/antora/README.md`, `CHANGELOG.md:3`, store texts, `tests/docs-structure.spec.ts`, `tests/devex.spec.ts`, `tests/release-files.spec.ts`. No product code, 0 bytes.
