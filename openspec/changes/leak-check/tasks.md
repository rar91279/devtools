# Tasks

TDD order: in each group, write the failing test first, then make it pass. Every group ends with `bun test` and `bun run lint` green. E2E groups also need `bun run build` and `bun x playwright test --config=e2e/playwright.config.ts <spec>` (headless; never `HEADED`; never touch ports 4180/4181).

## 1. Hook tracking

- [x] 1.1 `hook-leaks` unit with a fake `WeakRef`: arming records deactivations and disposals; the hook holds no strong reference to a tracked controller or host.
- [x] 1.2 Unit: a disposed controller whose `WeakRef` still dereferences at Check is listed; a deactivated, not disposed one is in `kept`; a freed one is in neither; first-trip records are ignored.
- [x] 1.3 Unit: a `resize` listener added inside a wrapped `attached()` and not removed gives the listener reason with `attached`; a removed one gives none; non-window targets are ignored.
- [x] 1.4 Unit: interval, message subscription and signal listener reasons; bindings still bound; "No reason found".
- [x] 1.5 Unit: Cancel and DevTools closed restore all wrappers (only when still ours) and drop the records.

## 2. Panel

- [x] 2.1 `leak-check` unit: the three steps with exact copy, focus on each step heading, "Step 2 of 3" announced, Cancel restores the table.
- [x] 2.2 Unit: results copy from D7 (singular and plural), growth lines, collapsed "Kept for reuse by Aurelia (2)", footer, "Log to console" title, "Start again".
- [x] 2.3 Unit: fallback copy when the eval reports no GC; "Check for leaks" not rendered on v1.
- [x] 2.4 `sidebar-debug-host` unit: the Check eval string runs `queryObjects` before `finishLeakCheck(true)` and passes `false` without it.

## 3. Fixture, e2e, docs, build

- [x] 3.1 Fixture: `leaky-panel` and the `?leak` toggle on Home with `cache: false`; rebuild `dist` and `dist-prod`.
- [x] 3.2 E2E (real DevTools, `leak-check-devtools.spec.ts`): `?leak`: Start, toggle twice, Next, toggle twice, Check lists `leaky-panel` with `Still listening on window for "resize" (added in attached())`; without `?leak` the same steps report "No leaks found. Everything the second round trip removed was freed."
- [x] 3.3 Sync `openspec/specs/leak-check`; user guide "Check for leaks" (what counts, kept for reuse, DevTools references); Antora `memory.adoc` and screenshots.
- [x] 3.4 `bun test`, `bun run lint`, touched e2e and `bun run build` green.
