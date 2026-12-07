# Tasks

TDD order: in each group, write the failing test first, then make it pass. Every group ends with `bun test` and `bun run lint` green. E2E groups also need `bun run build` and `bun x playwright test --config=e2e/playwright.config.ts <spec>` (headless; never `HEADED`; never touch ports 4180/4181).

## 1. Grouping

- [x] 1.1 Unit (`tests/profile.spec.ts`): sums, count, union of overlapping waits, order.
- [x] 1.2 Implement D1 (`groupRanked`).

## 2. Ranked toolbar and list

- [x] 2.1 Profiler tab unit: the checkbox and its pref, header with Count, option names (zero parts left out, singular), filter in both modes, Ctrl/Cmd+F and Escape, the empty text, Show instances, filter kept across activities and cleared by Clear.
- [x] 2.2 Implement D2-D5.

## 3. E2E, docs, build

- [x] 3.1 E2E (`reload-and-record-devtools.spec.ts`, because Reload and profile needs real DevTools): Reload and profile on the v2 fixture, select the startup activity, Ranked, Group by component: `user-card` Count ≥ 2; type `user`: only `user-*` rows.
- [x] 3.2 Sync `openspec/specs/profiler-tab-ui`; user guide "Profiler tab" and "Keyboard shortcuts" (Ctrl/Cmd+F in Ranked); Antora `profiler.adoc`.
- [x] 3.3 `bun run build`.
