# Tasks

TDD order: in each group, write the failing test first, then make it pass. Every group ends with `bun test` and `bun run lint` green. E2E groups also need `bun run build` and `bun x playwright test --config=e2e/playwright.config.ts <spec>` (headless; never `HEADED`; never touch ports 4180/4181).

## 1. Timeline timers (D1, D2)

- [ ] 1.1 `tests/hook-timeline.spec.ts`: pass a fake `setTimeout` in the deps; a v1 `router:navigation:complete` followed by a `popstate` in the same task adds no history row, and after `run()` the next `pushState` adds one. Fails until D1.
- [ ] 1.2 Implement D1 (`TimelineDeps.setTimeout`, `install.ts` passes `timers.setTimeout`).
- [ ] 1.3 Replace every `macrotask()` with `run()`; delete `macrotask`; `grep -c macrotask tests/hook-timeline.spec.ts` is 0.
- [ ] 1.4 `tests/hook-profiler.spec.ts`: the router-hook test resolves its own promise (D2); no real timer left in the file (`grep -n "setTimeout(resolve" tests/hook-profiler.spec.ts` empty).

## 2. E2E waits (D3)

- [ ] 2.1 `e2e/helpers`: `stable(read, { settle = 300 })` as in D3; once by hand, show that it fails when a row arrives after the first read, and note that in the commit body.
- [ ] 2.2 `prehook.spec.ts`: both waits replaced.
- [ ] 2.3 `profiler.spec.ts`: all 13 waits replaced or commented.
- [ ] 2.4 `aurelia1-devtools.spec.ts`: all 5 waits replaced or commented.
- [ ] 2.5 `store-devtools.spec.ts`: all 3 waits replaced or commented.
- [ ] 2.6 `grep -n waitForTimeout` on the four files: each hit has a comment line above it that says why.

## 3. Proof (D4)

- [ ] 3.1 The four files pass `--repeat-each=5`.
- [ ] 3.2 Full e2e run; note its time next to round 15's in the commit body.
- [ ] 3.3 Sync `openspec/specs/timeline-recording`.
