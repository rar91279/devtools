# Tasks

TDD order: the spacing check first (red), then the CSS pass makes it green. Every group ends with `bun test` and `bun run lint` green. E2E needs `bun run build` and `bun x playwright test --config=e2e/playwright.config.ts` (headless; never `HEADED`; never touch ports 4180/4181).

## 1. Tokens and check

- [x] 1.1 `tests/spacing.spec.ts` (red on today's CSS: 252 raw px declarations).
- [x] 1.2 Tokens in `tokens.css`. Also `--filter-icon-room`, `--filter-tools-room` and `--clear-room` for room inside text fields (a size, not spacing; see design).

## 2. CSS pass

- [x] 2.1 Inspector and Elements pane (`sidebar-app.css`, components CSS) by the rules. Reactivity rows get `--space-4` below their groups, so rows read as further apart than the groups inside them; property rows got a `--space-2` gap so the mode name does not touch the property name.
- [x] 2.2 Panel tabs CSS (Components, Services, Router, Store, Messaging, Timeline, Profiler, Memory, Plugins, Settings). Mostly mechanical: 3px to `--space-1`, 6px to `--space-3` (padding) or `--space-2` (gap, inline margin), 10px to `--space-3`, 14-18px to `--space-5`.
- [x] 2.3 Spacing check green; full e2e suite 482 of 483 passed. The one failure (`open-in-editor-devtools` "a lifecycle hook row opens the hook in the editor") passed on rerun with its whole file (15 of 15); it does not depend on spacing.

## 3. Screenshots, docs, build

- [x] 3.1 E2E check of the hierarchy scenario (`e2e/tests/reactivity.spec.ts`, "spaces groups 8px apart and indents them 12px from the row name").
- [x] 3.2 Regenerate screenshots (`e2e/docs/screenshots.spec.ts`, 15 of 15), Antora images replaced; the user guide links no images. `openspec/specs/ui-theme` synced; `design-constraints.md` §4 rows updated.
- [x] 3.3 `bun run build`.
