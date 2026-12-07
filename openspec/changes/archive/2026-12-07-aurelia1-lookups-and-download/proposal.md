## Why

The same Aurelia 1 lookups are written out in several places and drift apart (review S3): "version 1 records with a root controller" is filtered in `leaks.ts` twice (`v1Roots`, `withRoot`), in `memory.ts:144` and in `install.ts:148` (the profiler's `v1Roots` dep, without the `behavior` check), and the controller hook names `['bind', 'attached', 'detached', 'unbind']` are copied as `V1_CONTROLLER` into `leaks.ts:47` and `profiler.ts:66` next to `V1_HOOKS` in `vm-hooks.ts`. The Profiler's Save copies the Store's Blob download (`store-tab.ts` `exportState`) and wraps `link.click()` in a `catch` that shows "Chrome did not save the file.", which can never run: `click()` does not throw when Chrome blocks or cancels a download (review S5). Review nit 4: `v1Start` reads `self.isBound` before the `self?.behavior` guard.

Roadmap feature id: `aurelia1-lookups-and-download` (roadmap "Next: round 16", item 2; architecture §22 R16-2).
Dependencies: none. Round 15 `compare-profiles` changed `profiler-tab.ts` (built); this change keeps its Compare and Load code as is.

## What Changes

- `v1Roots(records)` in `src/hook/v1.ts` is the one filter for Aurelia 1 records with a root controller; `leaks.ts`, `memory.ts` and `install.ts` use it.
- `V1_CONTROLLER_HOOKS` is exported from `vm-hooks.ts`; `V1_HOOKS` is built from it; `leaks.ts` and `profiler.ts` import it.
- `downloadJson(name, text)` in `src/panel/download.ts` is the one Blob download; Store Export and Profiler Save call it.
- `NOT_SAVED` and its `catch` are removed. Save always announces "Saved <file name>", as it did in every case that could happen.
- `v1Start` checks the controller before it reads `isBound`.

Aurelia 1: works as before (leak check, Memory counts, Profiler on v1 unchanged).

## Capabilities

### New Capabilities
None.

### Modified Capabilities
- `profiler-tab-ui`: ADDED "Save and Export share one download".

## Impact

`src/hook/v1.ts`, `src/hook/vm-hooks.ts`, `src/hook/leaks.ts`, `src/hook/memory.ts`, `src/hook/install.ts`, `src/hook/profiler.ts`; new `src/panel/download.ts`; `src/panel/tabs/profiler-tab.ts`, `src/panel/tabs/store-tab.ts`; tests `tests/hook-v1*.spec.ts` (or the nearest v1 helper spec), new `tests/download.spec.ts`, `tests/profiler-tab.spec.ts` (the `NOT_SAVED` case is removed). No user guide change.
