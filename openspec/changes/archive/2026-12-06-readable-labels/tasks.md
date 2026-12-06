# Tasks

TDD order: in each group, write the failing test first, then make it pass. Every group ends with `bun test` and `bun run lint` green. E2E groups also need `bun run build` and `bun x playwright test --config=e2e/playwright.config.ts <spec>` (headless; never `HEADED`; never touch ports 4180/4181).

## 1. Words

- [x] 1.1 `components-tab` + `tree-view` unit: badge texts, titles, words; search matches text and word.
- [x] 1.2 `devtools-shell` unit: empty `versionLabel` when unknown, header label hidden, announcement text unchanged.

## 2. Inspector header

- [x] 2.1 `inspector-view` unit: labels present in the panel only, `aria-hidden`, accessible names unchanged; no Copy as JSON icon; menu still has it.
- [x] 2.2 CSS: container query at 560 px; compact header rule unchanged below 260/400 px.

## 3. Ctrl+K

- [x] 3.1 `store-tab` unit: Ctrl+K no longer clears; Ctrl+L does. `shortcuts.ts` and `shortcuts.adoc` row removed; sync test green.

## 4. E2E, screenshots, docs, build

- [x] 4.1 E2E: update selectors on old badge text; `if` row reads "template"; wide panel header shows "Sources"; Store Ctrl+K keeps the log.
- [x] 4.2 Regenerate the Antora screenshots (`e2e/docs/playwright.config.ts`); check light and dark at 360, 720 and 1200 px.
- [x] 4.3 Sync `openspec/specs` (`component-tree-ui`, `devtools-panel`, `component-inspector`); user guide Components and shortcuts; Antora `components.adoc`, `shortcuts.adoc`.
- [x] 4.4 `bun test`, `bun run lint`, touched e2e and `bun run build` green.
