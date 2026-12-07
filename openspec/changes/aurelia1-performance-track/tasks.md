# Tasks

TDD order: in each group, write the failing test first, then make it pass. Every group ends with `bun test` and `bun run lint` green. E2E groups also need `bun run build` and `bun x playwright test --config=e2e/playwright.config.ts <spec>` (headless; never `HEADED`; never touch ports 4180/4181).

Starts after round 18 `aurelia1-lifecycle-errors` and `aurelia1-events-layer` are built.

## 1. Hook

- [ ] 1.1 Unit (Aurelia 1 fakes): with the track on, `bind`…`attached` gives one "user-detail activate" measure, `detached`…`unbind` one "user-detail deactivate", with component, hook and id and no parent; a custom attribute gives none; a throwing `attached` gives the error entry and no measure; off gives none; a v1 click gives one Events measure "click → increment()" with component `counter`; a v2 Events measure still names its component.
- [ ] 1.2 Implement D1, D2 (`timeline.ts`).

## 2. Setting

- [ ] 2.1 Unit: the v1 help line has no "Aurelia 1:"; `grep -rn "only navigation and messages" src` is empty.
- [ ] 2.2 Implement D3 (`settings-page.ts`).

## 3. E2E, docs, build

- [ ] 3.1 E2E (`aurelia1-devtools.spec.ts`): replace the note assertion (line 615); the `v1 fixture` scenario.
- [ ] 3.2 Sync `openspec/specs/performance-track`; user guide "Performance panel track", "Aurelia 1 limitations"; Antora `settings.adoc`, `aurelia-1.adoc`.
- [ ] 3.3 `bun run build`.
