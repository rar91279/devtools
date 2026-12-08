# Design

## Context

Sources: `docs/team/roadmap.md` (every round's items and status lines), the user guide (user words), `git log` since the `1.2.0` manifest. Design-constraints §10 fixes the names to use.

## Decisions

**D1 Form.** `# Changelog`, one line on the format, `## [2.0.0-rc.1] - <RC1 date>` with `### Added` (grouped by surface: Aurelia panel tabs in panel order, Elements pane, Performance track, Console, Settings), `### Changed`, `### Fixed`, `### Removed`; `## [1.2.0]` "Last release before the rewrite to the Aurelia panel." Nothing for unreleased rounds separately: everything since 1.2.0 is in rc.1.

**D2 Lines.** One user-facing line per shipped item, in the guide's words; no change ids, no R-numbers, no file names; Aurelia 1 parity as its own Added group ("Aurelia 1: …").

**D3 Release notes.** At most 20 lines from Added, for the GitHub pre-release text and testers.

**D4 Pointers.** `docs/deployment.md` "Release notes" and the `prepare-release.sh` changelog preview line name `CHANGELOG.md`.

## Copy

Headings as in D1. Each line follows design-constraints §10.

## Risks

- Overlong: D2 keeps one line per item; groups keep it scannable.

## Build notes

- Sources: the README feature list, the user guide (every line checked against its wording), the roadmap status lines for rounds 6-22 and the feat and fix commits since the 1.2.0 baseline (25b7d2e). The section date is 2026-12-08, the RC1 build date; nothing is tagged.
- Fixed lists only fixes to behaviour 1.2.0 already had (tree reload after navigation, the custom element listed as its own attribute, template binding targets, read-only titles, Aurelia 1 binding modes and computed properties). Fixes to features added since 1.2.0 are part of their Added line.
- Removed names the `activeTab` permission and the old Timeline section of the Elements pane. The own theme switch was added and removed after 1.2.0, so it is not listed.
- The release notes have 18 list lines.
- The id check skips the single-word change id `changelog`, because the word is plain English. It also checks the archived change ids with their date prefix removed.
- Beyond D4: the README release process no longer promises a generated changelog and points to the Release notes section of `docs/deployment.md`.
- The delta gained a release-notes scenario, so the spec says what the unit test checks.
