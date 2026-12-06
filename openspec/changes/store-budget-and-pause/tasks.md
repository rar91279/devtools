# Tasks

TDD order: in each group, write the failing test first, then make it pass. Every group ends with `bun test` and `bun run lint` green. E2E groups also need `bun run build` and `bun x playwright test --config=e2e/playwright.config.ts <spec>` (headless; never `HEADED`; never touch ports 4180/4181).

## 1. Hook

- [ ] 1.1 `tests/store.spec.ts` (or the existing store hook spec): Budget, No diff for large states, Paused (delta spec); v1 `aurelia-store` double for Paused.
- [ ] 1.2 Implement D1-D3; types `stateDropped`, `tooLarge`; debug host `configureStoreLog`.

## 2. Store tab

- [ ] 2.1 Unit: Pause, Dropped state, Too large (compare texts and attributes, never DOM elements with `toBe`).
- [ ] 2.2 Implement D3 (panel), D4.

## 3. E2E, docs, build

- [ ] 3.1 Store e2e: Pause in Chrome.
- [ ] 3.2 Sync `openspec/specs/state-store-inspection`, `store-tab`; user guide "Store tab" (Pause, 8 MB, 1 MB); Antora `store.adoc`; `architecture.md` §6 budget rows.
- [ ] 3.3 `bun run build`.
