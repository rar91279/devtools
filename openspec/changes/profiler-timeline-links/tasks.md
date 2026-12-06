# Tasks

TDD order: in each group, write the failing test first, then make it pass. Every group ends with `bun test` and `bun run lint` green. E2E groups also need `bun run build` and `bun x playwright test --config=e2e/playwright.config.ts <spec>` (headless; never `HEADED`; never touch ports 4180/4181).

## 1. Remove the Lifecycle layer

- [ ] 1.1 `hook-timeline` unit: `configureTimeline` default layers are the four; a `lifecycle` entry is ignored; no lifecycle rows; the `activate` wrapper still feeds the profiler and pending activations.
- [ ] 1.2 `preferences` unit: stored layers with `lifecycle` load without it.
- [ ] 1.3 `timeline-tab` unit: four chips, no Lifecycle type word, new empty text.

## 2. Links both ways

- [ ] 2.1 `profiler-tab` unit: "Show in Timeline" on an activity and a navigation row calls `showTimelineAt(timeOrigin + start)`.
- [ ] 2.2 `timeline-tab` unit: a navigation row inside a shown activity has "Show in Profiler" and selects that activity and its navigation row; a row outside has no button.

## 3. Reload and profile

- [ ] 3.1 `sidebar-debug-host` unit: `reloadAndRecord({ profile: true })` injects the flag with `profile: true`.
- [ ] 3.2 `hook-startup` unit: an armed install with `profile: true` starts profiling and records the root `activate` in the first activity.
- [ ] 3.3 `profiler-tab` unit: "Reload and profile" button, title, state after reload.

## 4. E2E, docs, build

- [ ] 4.1 E2E: Timeline chips without Lifecycle; Reload and profile on the v2 fixture lists a first activity "Navigation to /" with `app` activate (real DevTools); Show in Timeline and Show in Profiler round trip.
- [ ] 4.2 Sync `openspec/specs` (`timeline-recording`, `timeline-tab-ui`, `profiler-tab-ui`, `profiler-recording`); user guide and Antora Timeline and Profiler pages; Timeline screenshots.
- [ ] 4.3 `bun test`, `bun run lint`, touched e2e and `bun run build` green.
