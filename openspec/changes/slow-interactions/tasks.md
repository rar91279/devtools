# Tasks

TDD order: in each group, write the failing test first, then make it pass. Every group ends with `bun test` and `bun run lint` green. E2E groups also need `bun run build` and `bun x playwright test --config=e2e/playwright.config.ts <spec>` (headless; never `HEADED`; never touch ports 4180/4181).

## 1. Hook

- [ ] 1.1 `tests/interactions.spec.ts` with a fake `PerformanceObserver`: the five scenarios of the profiler-recording delta; the 100 cap keeps the longest.
- [ ] 1.2 Implement D1-D3 in `src/hook/interactions.ts`; wire into `profiler.ts`; types.

## 2. Profiler tab

- [ ] 2.1 Unit: option, list row names, detail lines exactly, Show activity, loaded profile (compare texts and attributes, never DOM elements with `toBe`).
- [ ] 2.2 Implement D4, D5; `profile-file.ts` accepts and checks `interactions` (D6), round trip test.

## 3. Fixture, e2e

- [ ] 3.1 v2 fixture: "Slow click" button (D7); rebuild `dist` and `dist-prod`; normalise the fixture `bun.lock` (no private-registry.example URLs) if it changes.
- [ ] 3.2 `profiler.spec.ts`: Slow click in Chrome; existing profiler e2e still green.

## 4. Docs, build

- [ ] 4.1 Sync `openspec/specs/profiler-recording`, `profiler-tab-ui`; user guide "Profiler tab" (design "Copy"); Antora `profiler.adoc`; regenerate the Profiler screenshot.
- [ ] 4.2 `bun run build`.
