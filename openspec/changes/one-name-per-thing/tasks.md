# Tasks

TDD order: in each group, write the failing test first, then make it pass. Every group ends with `bun test` and `bun run lint` green. E2E groups also need `bun run build` and `bun x playwright test --config=e2e/playwright.config.ts <spec>` (headless; never `HEADED`; never touch ports 4180/4181).

## 1. Track updates and Messaging words

- [x] 1.1 `settings-page`, `devtools-shell` units: label, hint, announcements.
- [x] 1.2 `components-tab` unit: "Clear counts" always present, disabled while off with the title; no `×0`.
- [x] 1.3 `timeline-tab`, `messaging-tab` units: subscriber words.

## 2. Tree and inspector

- [x] 2.1 `components-tab`/`tree-view` units: badges, titles, words, search on old and new words; "<n> components".
- [x] 2.2 Unit: "Still activating (<n>)" only while something is activating, never on v1, turns off when the last settles.
- [x] 2.3 `inspector-view` unit: "Still activating (2.3 s)." line.

## 3. Services and Router

- [x] 3.1 `services-tab` unit: header row, Origin only when mixed, "yes", tree counts, summary.
- [x] 3.2 `router-tab` unit: "Check match"; no `aui-N`; full paths always, no checkbox; "URL"/"Title"; v1 root empty; empty texts.

## 4. State texts

- [x] 4.1 Units for each H9 text in the design table (Store, Router, Reactivity, Profiler, pane fallback).

## 5. E2E, screenshots, docs, build

- [x] 5.1 Update e2e selectors on old words (grep the design table's "Before" column); run the full e2e suite once for the round.
- [x] 5.2 Regenerate the Antora screenshots (`e2e/docs/playwright.config.ts`); check light and dark at 360, 554 and 1200 px.
- [x] 5.3 Sync `openspec/specs`; user guide and Antora pages; glossary check against `design-constraints.md` §10.
- [x] 5.4 `bun test`, `bun run lint`, full e2e and `bun run build` green.
