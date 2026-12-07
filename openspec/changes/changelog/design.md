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
