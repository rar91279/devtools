# Tasks

TDD order: in each group, write the failing test first, then make it pass. Every group ends with `bun test` and `bun run lint` green. E2E groups also need `bun run build` and `bun x playwright test --config=e2e/playwright.config.ts <spec>` (headless; never `HEADED`; never touch ports 4180/4181).

## 1. Aurelia 1 lookups (D1, D2, D4)

- [x] 1.1 Unit for `v1Roots`: a v2 record, a v1 record without `aurelia.root`, a v1 record whose root has no `behavior`, and one complete v1 record give exactly the last record's root.
- [x] 1.2 Implement D1; `leaks.ts`, `memory.ts`, `install.ts` use it; `hook-leaks`, `hook-memory`, `leak-check` and `hook-profiler` specs green unchanged.
- [x] 1.3 Implement D2; `grep -rn V1_CONTROLLER src/hook` finds only `vm-hooks.ts` (the `V1_CONTROLLER_HOOKS` export and its use in `V1_HOOKS`) and the two imports.
- [x] 1.4 Unit (`hook-profiler`): `v1Start` with `self` undefined or without `behavior` calls the original once and opens no span. Implement D4.

## 2. One download (D3)

- [x] 2.1 `tests/download.spec.ts`: `downloadJson('a.json', '{}')` clicks one anchor whose `download` is `a.json` and whose `href` is the Blob URL, and revokes that URL after the timer runs (fake timers, `URL.createObjectURL`/`revokeObjectURL` spied).
- [x] 2.2 `tests/profiler-tab.spec.ts`: remove the `NOT_SAVED` case; Save announces "Saved <name>" and clears `fileError`. `tests/store-tab.spec.ts`: Export calls the helper with `<store>-state.json`.
- [x] 2.3 Implement D3 in both tabs.
- [x] 2.4 E2E: `store-devtools.spec.ts` "Export downloads the state" and the two Save downloads in `profiler.spec.ts` green, unchanged.

## 3. Docs

- [x] 3.1 Sync `openspec/specs/profiler-tab-ui`. `grep -rn "did not save" src tests docs` is empty.
