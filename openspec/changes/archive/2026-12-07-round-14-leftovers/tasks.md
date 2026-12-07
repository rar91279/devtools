# Tasks

TDD order: in each group, write the failing test first, then make it pass. Every group ends with `bun test` and `bun run lint` green. E2E groups also need `bun run build` and `bun x playwright test --config=e2e/playwright.config.ts <spec>` (headless; never `HEADED`; never touch ports 4180/4181).

## 1. M1: publish wrapper

- [x] 1.1 `tests/hook-timeline.spec.ts`: with the Navigation layer recording on an Aurelia 1 record double, `publish('router:navigation:error', { instruction, result: { output: Object.create(null) } })` does not throw and the original `publish` was called once. Run it and see it fail first.
- [x] 1.2 Same with `output: Symbol('x')`; and a `recordPublish` that throws (fake) still calls the original once.
- [x] 1.3 Implement D1 and D2; unit for `v1NavigationEvent` error text "Navigation failed".

## 2. Services toolbar

- [x] 2.1 E2E (Services spec): select a created singleton; the state word's left edge is at most 16 px right of the lifetime chip's right edge and the open actions' right edge equals the toolbar's content right edge (± 2 px).
- [x] 2.2 Implement D3; regenerate `services.png` with the docs screenshot spec.

## 3. Parent preview

- [x] 3.1 `tests/property-list.spec.ts`: delete `users[1]` of a 3-item array: the parent row's value text equals the 2-item preview; a failed delete leaves it unchanged (compare text, never DOM elements with `toBe`).
- [x] 3.2 Implement D4.

## 4. Archive, docs, build

- [x] 4.1 Add the specs of this change to `openspec/specs/timeline-recording`, `services-tab`, `component-live-state`.
- [x] 4.2 D5: archive the seven round 14 changes; `openspec validate --all` green; `git diff --stat openspec/specs` shows only this change's additions.
- [x] 4.3 `bun run build`.
