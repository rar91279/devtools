# Tasks

TDD order: in each group, write the failing test first, then make it pass. Every group ends with `bun test` and `bun run lint` green. E2E groups also need `bun run build` and `bun x playwright test --config=e2e/playwright.config.ts <spec>` (headless; never `HEADED`; never touch ports 4180/4181).

## 1. Spike

- [ ] 1.1 Confirm in `aurelia-core` (`packages/runtime-html/src/resources/template-controllers/promise.ts`, `templating/controller.ts`) the `promise` view-model fields (`pending`, `fulfilled`, `rejected`, `.view`) and the activating state bit; note the result in `design.md` D3.

## 2. Hook

- [ ] 2.1 `timeline` unit: with `gate.pending` on, a thenable `activate` is tracked and removed on settle and on rejection; nothing is tracked with it off; the wrapper still returns the original promise.
- [ ] 2.2 Hook unit (fake timers): `activations-pending` after 500 ms once per activation, `activation-settled` only for reported ones, timer stops when empty, map cleared when streaming stops.
- [ ] 2.3 `tree` unit: `pendingSince`, `pending: true` from the state bit, `branch` for each `promise` branch and none when nothing is rendered.

## 3. Panel and inspector

- [ ] 3.1 `components-tab` unit: pending and branch badges with words and titles; events update badges without a reload; 1 s ticker only while something is pending.
- [ ] 3.2 `components-tab` + `tree-view` unit: "Pending only" toggle, ancestors kept, empty text, Aurelia 1 disabled title; DOM order per `toolbar-consistency` D1.
- [ ] 3.3 `inspector-view` unit: pending line, deepest child link (panel select, pane `openPanel`), settled announcement.

## 4. Fixture, E2E, docs, build

- [ ] 4.1 v2 fixture: `slow-panel` under `if.bind`, shown by a "Show slow panel" button so the app never waits at start (its `binding()` awaits a promise resolved by a "Finish loading" button outside it) and a `promise.bind` block resolved by a button; hint text in `app.html`. No package change.
- [ ] 4.2 E2E (`panel-components-live.spec.ts`): pending badge, "Pending only" shows `slow-panel` and its ancestors, "Finish loading" removes the badge; promise row "pending" then "resolved".
- [ ] 4.3 Sync `openspec/specs` (`component-tree`, `component-tree-ui`, `component-inspector`); user guide Components; Antora `components.adoc`; refresh the touched screenshot.
- [ ] 4.4 `bun test`, `bun run lint`, touched e2e and `bun run build` green.
