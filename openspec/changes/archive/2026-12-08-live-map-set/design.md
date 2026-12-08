# Design

## Context

HEAD `b44a013` (names binding, lines not).

- `debug-values.ts`: values are stored in `debugValueLookup[id]` with their `root` (the component read) and `expandableValue`; `expandId(id)` expands inside the root; `collectionToDebugInfo` builds the `size` row and `rangeRows`; Maps and Sets group by 100 (`ValueRange`). `roots` keeps the last 16 roots with `top` and `expanded` id sets; `dropRoot` forgets them.
- `watch.ts` `watchComponent` subscribes to property observers only; `map.set` on an unchanged property pushes nothing.
- `devtools-shell.ts` live-state block: the 500 ms poll runs only for components without observers, and only while the inspector is visible.
- `property-list.ts` keeps the expanded state per row and applies pushed values in place with the "changed" mark.

## Decisions

**D1 Hook compare.** New hook method `collectionStamps(ids: number[])` (`install.ts`, implemented in `debug-values.ts`). For each id whose `debugValueLookup` entry is a Map, a Set or a Map/Set `ValueRange`: compute `size` and the `formatPreview` string of each entry in the shown range (a whole collection of at most 100 entries, or the group's range); compare with the stamp kept from the previous ask in a `Map<number, { size; previews: string[] }>`; on the first ask store and answer nothing; on a difference store the new stamp and answer `{ id, size, rows }` with `rows` built as `expandId(id)` would (same ids for unchanged keys through `idFor`). Ids not in the ask are dropped from the stamp map (the panel sends every expanded id each time), so a closed row's strings go with the next ask. Stamps hold strings and numbers only, never app values. Each id's work runs inside `try`; an error answers `{ id, error }` for that id only.

**D2 Panel ask.** `property-list.ts` reports its expanded Map/Set ids (rows whose value kind is `map`/`set`, or group rows under them) to the shell through the inspector. `DevtoolsShell` runs one 1000 ms timer while the inspector is visible and the id list is non-empty; it calls `collectionStamps(ids)` (one eval) and hands answers to the inspector, which replaces that row's children and size in place with the "changed" mark. The timer stops when the list empties, the component changes or the inspector hides, and the shell then sends one ask with `[]` so the hook drops its stamps.

**D3 Scope.** Only Map and Set rows inside component properties (Bindables, Properties, Custom attributes). Store state, Services State and arrays are unchanged (arrays update through their own observers). A Map nested in a Map entry is compared only when its own row is expanded.

## ASK USER (recorded default)

- An expanded Map or Set row is compared once a second while the inspector is visible; no observer is created, nothing runs with no such row open. Default: yes, 1 s (user, 2026-12-08).

## Measurement

Page cost of one ask on a 10 000-entry Map with its first group expanded (unit, asserted under 2 ms, median of 7). The recording-cost run (500 counter clicks, median of 7, two runs) with a Map row expanded on the item's last commit, within run noise of the round 25 QA numbers; first task records the same run without the item.

## Risks

- The ask must never run without an expanded Map or Set row; unit and e2e check that no `collectionStamps` eval happens with all rows closed.
- A preview that does not change while a deep value changes (`{…}` for a nested object) is not reported; the row of that nested value updates when its own row is expanded (D3).

## As built

- **D1** as designed: `changedCollections` in `debug-values.ts` keeps a `Map<id, string[]>` (size, then up to 100 previews; a range over 100 entries keeps the size only, its groups are compared on their own rows); `install.ts` `collectionStamps` answers `{ id, properties, preview }` through `getExpandedDebugValueForId`, or `{ id, error }` for that id only.
- **D2, changed:** `property-list` does not keep an id list. It fires `au-devtools:collection-expanded` when a Map, Set or Map/Set group row opens; the shell then walks the selected component's bindables and properties (and its custom attributes') for open collection rows, which are the same `Property` objects the lists show. The walk runs on each 1 s tick; with no open row the timer stops and, if the last ask had ids, one ask with `[]` drops the hook's stamps. The ask also runs right on expand, so a change made just after opening is not missed.
- **Hidden inspector, changed:** the timer stops when the inspector hides (surface hidden, Settings open, or another panel tab) and the hook keeps its strings, so a change made while hidden shows on the first ask after the inspector is shown again. Deselecting or closing the last row still drops them.
- **Apply:** `applyExpandedValue` keeps a child row object whose `debugId`, value and type are unchanged (so its own open state and view stay) and marks the others and the parent row changed. A reopened page Map or Set is read again instead of reusing its cached rows, since nothing compared it while closed.
- **Fixtures:** v2 `Add role to Core` under `?scopes` (uses the Map size, no new view-model property); Aurelia 1 `?collections` route `/collections` with `collections-page` (`roles` Map, `tags` Set, two buttons), gated so no other spec sees it.

## Measurements

- Unit: one ask on the first 100-entry group of a 10 000-entry Map, median of 7: under 2 ms (asserted).
- e2e page side, `teams[0].roleCounts` (5 entries): 0.004 ms per ask (median of 7 batches of 100).
- Page cost of 500 counter clicks (median of 7, two runs each, real DevTools open on the panel). "Closed" means no Map row open, which runs no ask and is the code path of the starting commit; "open" has the Map row expanded and asked once a second.

| | closed (before) | open (after) |
|---|---|---|
| v2 `?scopes`, run A | 6.5 / 5.0 ms | 6.6 / 4.3 ms |
| v2 `?scopes`, run B | 5.5 / 6.5 ms | 4.8 / 7.2 ms |
| Aurelia 1 `/collections`, run A | 4.1 / 5.6 ms | 7.6 / 6.4 ms |
| Aurelia 1 `/collections`, run B | 4.4 / 5.6 ms | 6.4 / 4.1 ms |

Within run noise: the ask runs once a second between clicks, never inside one.
