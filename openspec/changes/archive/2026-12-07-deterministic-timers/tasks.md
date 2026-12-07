# Tasks

TDD order: in each group, write the failing test first, then make it pass. Every group ends with `bun test` and `bun run lint` green. E2E groups also need `bun run build` and `bun x playwright test --config=e2e/playwright.config.ts <spec>` (headless; never `HEADED`; never touch ports 4180/4181).

## 1. Timeline timers (D1, D2)

- [x] 1.1 `tests/hook-timeline.spec.ts`: pass a fake `setTimeout` in the deps; a v1 `router:navigation:complete` followed by a `popstate` in the same task adds no history row, and after `run()` the next `pushState` adds one. Fails until D1.
- [x] 1.2 Implement D1 (`TimelineDeps.setTimeout`, `install.ts` passes `timers.setTimeout`).
- [x] 1.3 Replace every `macrotask()` with `run()`; delete `macrotask`; `grep -c macrotask tests/hook-timeline.spec.ts` is 0.
- [x] 1.4 `tests/hook-profiler.spec.ts`: the router-hook test resolves its own promise (D2); no real timer left in the file (`grep -n "setTimeout(resolve" tests/hook-profiler.spec.ts` empty).

## 2. E2E waits (D3)

- [x] 2.1 `e2e/helpers`: `stable(read, { settle = 300 })` as in D3; once by hand, show that it fails when a row arrives after the first read, and note that in the commit body.
- [x] 2.2 `prehook.spec.ts`: both waits replaced.
- [x] 2.3 `profiler.spec.ts`: all 13 waits replaced or commented.
- [x] 2.4 `aurelia1-devtools.spec.ts`: all 5 waits replaced or commented.
- [x] 2.5 `store-devtools.spec.ts`: all 3 waits replaced or commented.
- [x] 2.6 `grep -n waitForTimeout` on the four files: each hit has a comment line above it that says why.

## 3. Proof (D4)

- [x] 3.1 The four files pass `--repeat-each=5`.
- [x] 3.2 Full e2e run; note its time next to round 15's in the commit body.
- [x] 3.3 Sync `openspec/specs/timeline-recording`.

## Result (2026-12-07)

- `grep -c macrotask tests/hook-timeline.spec.ts` is 0; `grep -n setTimeout src/hook/timeline.ts` shows only the deps field and the two `deps.setTimeout` calls.
- `waitForTimeout` is gone from all four e2e files (11 in `profiler.spec.ts` at build time, not 13), so no comment was needed. Store Pause waits for a no-op `inspectedWindow.eval` from the panel, which answers after the Pause eval sent before it; the Profiler waits for the hook's `getProfilingStatus().activities`, the slow click's Event Timing entry and the `toggled-panel` controller state.
- The four files: 250 of 250 with `--repeat-each=5` (7.3 min).
- Full e2e: 517 passed in 12.9 min. Round 15's full-run time is not recorded anywhere, so the four changed files were timed against their round 15 versions instead: 96 s before, 94 s after, both 50 of 50.
