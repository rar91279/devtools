# Tasks

TDD order: in each group, write the failing test first, then make it pass. Every group ends with `bun test` and `bun run lint` green. E2E groups also need `bun run build` and `bun x playwright test --config=e2e/playwright.config.ts <spec>` (headless; never `HEADED`; never touch ports 4180/4181).

## 1. Spacing check

- [x] 1.1 `tests/spacing.spec.ts`: `rawSpacing('a { right: 12px; top: 1px; }')` flags `right: 12px` only; declarations inside `.disclosure::before` are skipped.
- [x] 1.2 Fix `.timeline-new`, `.wf-bar`, `.filter-regex` with tokens (D2); the whole-tree check is green.

## 2. Show subscribers

- [x] 2.1 Timeline tab unit: on a Message row the first child of the first `.timeline-error-links` is the button with class `text-btn` and text "Show subscribers"; not rendered on other rows (compare ids/classes, never DOM elements with `toBe`).
- [x] 2.2 Move the button (D1).

## 3. Narrow Selected row

- [x] 3.1 E2E in `profiler.spec.ts` (360 px): after selecting a request row, no element in the Selected row region has computed `text-overflow: ellipsis` and the region's `scrollWidth <= clientWidth`.
- [x] 3.2 CSS (D4).

## 4. Docs, build

- [x] 4.1 Sync `openspec/specs/timeline-tab-ui`, `ui-theme`, `profiler-tab-ui`; `design-constraints.md` §4 spacing row names offsets.
- [x] 4.2 Regenerate the Timeline and Profiler screenshots (`e2e/docs`), `bun run build`.
