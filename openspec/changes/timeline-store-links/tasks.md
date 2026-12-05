# Tasks

TDD order: in each group, write the failing test first, then make it pass. Every group ends with `bun test` and `bun run lint` green. E2E groups also need `bun run build` and `bun x playwright test --config=e2e/playwright.config.ts <spec>` (headless; never `HEADED`; never touch ports 4180/4181).

## 1. Hook

- [ ] 1.1 Hook unit (`tests/timeline*.spec.ts`): WeakRef per event row, `gone` after removal, bounded by the buffer, empty after Clear. Implement in `src/hook/timeline.ts` and expose `getTimelineTarget` in `install.ts`.
- [ ] 1.2 Hook unit: store records use the Timeline clock (fake clock). Implement in `install.ts`.

## 2. Timeline

- [ ] 2.1 `timeline-tab` unit: Reveal button only for rows with a target, `revealTimelineTarget` eval, `gone` announcement. Implement (debug host `revealTimelineTarget`).
- [ ] 2.2 `timeline-tab` unit: "Show in Router" on navigation rows with `{ id, path }` from v2, v1 and page-load rows. Implement (`panel-app.showNavigation`).
- [ ] 2.3 `timeline-tab` unit: `showMoment` nearest row, filter/layer cleared, nothing near. Implement.

## 3. Router and Store

- [ ] 3.1 `router-tab` unit: `showNavigation` by id, by path, neither. Implement.
- [ ] 3.2 `store-tab` unit: "Show in Timeline" with label, `@init` disabled with title, calls `showTimelineAt(t)`. Implement (`panel-app.showTimelineAt`).

## 4. E2E, docs, build

- [ ] 4.1 E2E: Reveal of a recorded click target selects the button in Elements (`timeline.spec.ts`, real DevTools); navigation row "Show in Router" selects the History item (`router-devtools.spec.ts`); Store "Show in Timeline" selects a nearby row (`store-devtools.spec.ts`); v1 navigation row opens the Router (`aurelia1-devtools.spec.ts`).
- [ ] 4.2 Sync `openspec/specs` (`timeline-recording`, `timeline-tab-ui`, `store-tab`, `panel-router-tab`); user guide Timeline, Router and Store; Antora `timeline.adoc`, `router.adoc`, `store.adoc`; refresh the touched screenshots.
- [ ] 4.3 `bun test`, `bun run lint`, touched e2e and `bun run build` green.
