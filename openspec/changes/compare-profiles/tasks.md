# Tasks

TDD order: in each group, write the failing test first, then make it pass. Every group ends with `bun test` and `bun run lint` green. E2E groups also need `bun run build` and `bun x playwright test --config=e2e/playwright.config.ts <spec>` (headless; never `HEADED`; never touch ports 4180/4181).

## 1. Comparison helper

- [ ] 1.1 `tests/profile-compare.spec.ts`: match by trigger text, then position, then null; grouping by `name|kind|label` with sums; one-sided keys with `null`; sort by absolute change; 212 keys give 200 rows and `more: 12`; the Slow interactions row.
- [ ] 1.2 Implement D1.

## 2. Profiler tab

- [ ] 2.1 Profiler tab unit: Compare… shown only with a profile, disabled while recording; a valid file shows the "Comparing with …" line exactly; a broken file shows the Load error and stays out of comparison mode.
- [ ] 2.2 Unit: the table's header cells and a row's texts ("+12.3 ms", "−4.0 ms", "–"); "Compared with" defaults to the match and changes the table; Close comparison restores the waterfall (compare text and attributes, never DOM elements with `toBe`).
- [ ] 2.3 Implement D2-D4 with tokens and `--space-*` only.

## 3. E2E

- [ ] 3.1 `profiler.spec.ts`: record a click on User 1, Save, record it again, Compare… with the saved file: the Differences table has a row whose Component is `user-detail` with a Before and an After time.

## 4. Docs, build

- [ ] 4.1 Sync `openspec/specs/profiler-tab-ui`; user guide "Profiler tab" > "Compare two profiles"; Antora `profiler.adoc`; docs screenshot "profiler compare" in `e2e/docs/screenshots.spec.ts`.
- [ ] 4.2 `bun run build`.
