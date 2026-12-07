# Tasks

TDD order: in each group, write the failing test first, then make it pass. Every group ends with `bun test` and `bun run lint` green. E2E groups also need `bun run build` and `bun x playwright test --config=e2e/playwright.config.ts <spec>` (headless; never `HEADED`; never touch ports 4180/4181).

## 1. Updates

- [x] 1.1 Unit (Aurelia 1 fakes): profiling patches the v1 `updateTarget` prototype and records an `update` span for `counter`; a template-controller feed is not counted; nothing is patched while neither tracking nor profiling; an activity a v1 update opens is named "Updates".
- [x] 1.2 Implement D1 (`updates.ts`).

## 2. Templates

- [x] 2.1 Unit (Aurelia 1 fakes): outermost compile only, named from `viewUrl`; "user-detail rendered" with the component id; no span for a `BoundViewFactory` view or for a view created without a mark; the view-model constructor runs outside the render span; a throwing `create` fails the span and rethrows the same error; stop restores all three prototypes.
- [x] 2.2 Implement D2, D3, D5 (`profiler.ts` `wrapV1`).

## 3. E2E, docs, build

- [x] 3.1 E2E (`aurelia1-devtools.spec.ts`): the three `profiler-tab-ui` scenarios on the v1 fixture.
- [x] 3.2 Sync `openspec/specs/profiler-recording`, `profiler-tab-ui`; user guide "Profiler", "Aurelia 1 limitations"; Antora `profiler.adoc`, `aurelia-1.adoc`.
- [x] 3.3 `bun run build`.
