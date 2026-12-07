# Tasks

TDD order: in each group, write the failing test first, then make it pass. Every group ends with `bun test` and `bun run lint` green. Panel-only fixes: unit tests cover them; run the existing Profiler and Store e2e (`bun run build`, then `bun x playwright test --config=e2e/playwright.config.ts <spec>`, headless, never `HEADED`, never ports 4180/4181) to check nothing else moved.

## 1. Show instances

- [ ] 1.1 Unit (`tests/profiler-tab.spec.ts`): Show instances on `user-card` with `user-card-list` present lists only `user-card`; editing the text returns to substring matching; Escape and Clear reset it.
- [ ] 1.2 Implement D1.

## 2. Find in state

- [ ] 2.1 Unit (`tests/store-format.spec.ts`): key and descendant match keeps `tags` collapsed and unmarked with "2 matches"; a value-only parent still shows only matching children; the 200 cap is unchanged.
- [ ] 2.2 Implement D2.

## 3. Check

- [ ] 3.1 Sync `openspec/specs/profiler-tab-ui`, `store-tab`; existing Profiler and Store e2e green; `bun run build`.
