## Why

Round 81 item 0, the carry-over of the round 80 QA report (`docs/team/roadmap.md`, round 80 status). No product defect is open. The ponytail review left two nice-to-have findings.

- Review 1: the dead-member guard (`tests/lean-source.spec.ts`, `deadMembers`) counts a member as used when its name appears as a word anywhere in `src/` or `e2e/`, so a dead getter named `title`, `label` or `name` always passes. Nothing says so.
- Review 2: the "Manual checks, once per release in real Chrome (for maintainers)" list sits in `docs/user-guide.md` under Log changes. Users read the guide as product docs, and the Antora site does not have the list.

## What Changes

- Review 1: one comment line on `deadMembers`: `// shortcut: word count, common names always pass; upgrade to a per-class reference check if a dead common name slips through`. No code change.
- Review 2: the list moves, unchanged, to `docs/team/release-checks.md`; the guide keeps no maintainer text. The Antora pages do not get it.

## Capabilities

### New Capabilities
(none)

### Modified Capabilities
- `user-docs`: the user guide holds no maintainer checklists.

## Impact

`tests/lean-source.spec.ts` (comment), `docs/user-guide.md`, new `docs/team/release-checks.md`. 0 hook bytes. No UI change (UX noise check: none needed). Aurelia 1 and 2 alike.
