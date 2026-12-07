# Design

## Context

Contracts (architecture §4) do not change: `createProfiler` keeps its `v1Roots?: () => Controller[]` dep, `createLeakCheck` and the Memory summary keep their deps. No `types.ts` addition. Both download callers are panel tabs (`src/panel/tabs/`), so the helper lives in `src/panel/`, not `src/sidebar/` as the roadmap draft said.

## Decisions

**D1 `v1Roots`.** In `src/hook/v1.ts`:

```ts
export const v1Records = (records: AppRecord[]): AppRecord[] => records.filter((record) => record.version === 1 && record.aurelia?.root?.behavior);
export const v1Roots = (records: AppRecord[]): Controller[] => v1Records(records).map((record) => record.aurelia.root);
```

`leaks.ts` uses `v1Roots(deps.records())` and builds `withRoot` from `v1Records`; `memory.ts` uses `v1Records`/`v1Roots`; `install.ts` passes `v1Roots: () => v1Roots(getAppRecords(window, pre))` to `createProfiler`. The profiler's dep gains the `behavior` check; its `wrapV1` already returns early for a root without a view-model and controller prototype, so no root it wrapped before is dropped.

**D2 Hook names.** `vm-hooks.ts`: `export const V1_CONTROLLER_HOOKS = ['bind', 'attached', 'detached', 'unbind'];` and `V1_HOOKS = [...V1_CONTROLLER_HOOKS, ...V1_ROUTER_HOOKS]`. `leaks.ts` and `profiler.ts` drop their `V1_CONTROLLER` and import it.

**D3 `downloadJson`.** `src/panel/download.ts`:

```ts
export function downloadJson(name: string, text: string): void
```

Creates a Blob URL of type `application/json`, an anchor with `download = name`, clicks it, and revokes the URL in a `setTimeout`. `store-tab.ts` `exportState` calls `downloadJson(`${this.storeName}-state.json`, JSON.stringify(this.shownState, null, 2))`; `profiler-tab.ts` `save` calls `downloadJson(name, saveProfileFile(...))`, sets `fileError = null` and announces "Saved <name>". `NOT_SAVED` and the `try/catch` go; `fileError` stays for Load and Compare errors.

**D4 Nit 4.** `v1Start` returns `orig.apply(self, args)` (the existing idle path) when `self?.behavior` is missing, before it reads `self.isBound` / `self.isAttached`.

## Copy

Removed: "Chrome did not save the file." Unchanged: "Saved <file name>", Store "Export" and its title. No new text.

## Risks

`memory.ts` or `leaks.ts` may rely on the record and not only on the root (for example the record's container). D1 keeps a records helper for that; the existing `hook-leaks` and `hook-memory` specs run unchanged.
