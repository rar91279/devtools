# Tasks

TDD order: in each group, write the failing test first, then make it pass. Every group ends with `bun test` and `bun run lint` green. E2E groups also need `bun run build` and `bun x playwright test --config=e2e/playwright.config.ts <spec>` (headless; never `HEADED`; never touch ports 4180/4181).

## 1. Hook

- [ ] 1.1 Unit (Aurelia 1 fakes): prototype found by shape and wrapped once, `.call` binding untouched; row type, target, handler, owner; no owner, no component; throwing handler sets `detail.error` and rethrows the same object; off costs one flag check; `configureTimeline` on v1 returns all five layers; a profiled click names the activity "click → increment()".
- [ ] 1.2 Implement D1-D4 (`timeline.ts`; reuse `createV1BindingOwners`).

## 2. Panel

- [ ] 2.1 Unit: Events chip on v1; the one empty text on v1; no "Messages, navigations and errors show up here." in `src`.
- [ ] 2.2 Remove `V1_LAYERS` and the v1 empty text from `timeline-tab.ts`.

## 3. E2E, docs, build

- [ ] 3.1 Fixture D5; rebuild the v1 fixture.
- [ ] 3.2 E2E (`aurelia1-devtools.spec.ts`): Events chip shown; "+" on `counter` gives one "click" row with `increment()` and `counter`; "Increment (delegate)" one row with `app`.
- [ ] 3.3 Sync `openspec/specs/timeline-recording`, `timeline-tab-ui`, `profiler-recording`; user guide "Timeline", "Profiler", "Aurelia 1 limitations"; Antora `timeline.adoc`, `profiler.adoc`, `aurelia-1.adoc`.
- [ ] 3.4 `bun run build`.
