# Tasks

TDD order: in each group, write the failing test first, then make it pass. Every group ends with `bun test` and `bun run lint` green. E2E groups also need `bun run build` and `bun x playwright test --config=e2e/playwright.config.ts <spec>` (headless; never `HEADED`; never touch ports 4180/4181).

## 1. Hook

- [x] 1.1 `hook-memory` unit: counts on a fake tree (components, views, bindings, subscribers, signals, DOM nodes); Aurelia 1 gives `null` component fields.
- [x] 1.2 Unit: listeners passed in are counted without the hook's own (helper `WeakSet`) and the pre-hook's first capture listener; every hook `addEventListener` goes through the helper (grep test over `src/hook`).
- [x] 1.3 Unit: `measurePageMemory` on a non-isolated page reports `not-isolated`; isolated with a fake `measureUserAgentSpecificMemory` goes `measuring` then `measured`; `performance.memory` is never read.

## 2. Panel

- [x] 2.1 `panel-app` unit: Memory after Profiler on v2, present on v1.
- [x] 2.2 `memory-tab` unit: empty text; two snapshots with one more `user-card` show "+1" on "Components on the page"; "same" and "−3"; at most 10 columns; narrow shows two snapshots.
- [x] 2.3 Unit: non-isolated note and no Page memory row; isolated row "41.2 MB (measured by Chrome)"; v1 line and "–" cells.
- [x] 2.4 `sidebar-debug-host` unit: the counts eval string passes `getEventListeners(window)` and `(document)` when defined; Collect garbage eval string; title text; button hidden without the Command Line API.

## 3. E2E, docs, build

- [x] 3.1 E2E (real DevTools, `memory-devtools.spec.ts`): Take snapshot, Add User, Take snapshot shows "+1" on "Components on the page"; Collect garbage adds one Console message and keeps the Aurelia panel shown; v1 fixture shows "DOM nodes in the app" and the v1 line.
- [x] 3.2 Sync `openspec/specs` (new `memory-inspection`, `memory-tab`; `devtools-panel`); user guide "Memory" section; Antora `memory.adoc` with screenshots (light, dark); `design-constraints.md` §10 rows already added.
- [x] 3.3 `bun test`, `bun run lint`, touched e2e and `bun run build` green.
