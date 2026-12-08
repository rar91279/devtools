# Design

## Context

HEAD `bff9546` (names binding, lines not). Architecture §4 contracts unchanged: the Store tab already holds the parsed state of the newest 50 records and fetches older ones (`store-state-budget`, round 23). No `types.ts` addition.

- `store-format.ts` `toProperties(value, expanded, path)` (:18-21) → `arrayRows` (:24-32, groups of `valueGroups`) and `entryRows` (:34-46), which call `toProperties` on every child, open or not, to compute `canExpand` and `expandedValue`.
- `findInState(properties, text)` (:72-93) prunes the built rows; ancestors of a match are copied with `isExpanded: true`.
- `stateSizeText(state)` (:105-115) stringifies the state and each top-level key.
- `store-tab.ts` `showState` (:561-572) calls `toProperties(this.selected?.state, this.expanded)` on every selection, action and find change; `expandedPaths` (:522, :556) records open paths before a rebuild.
- `property-list.ts` `toggleExpand` (:482-500): a row with `expandedValue` opens at once; a row without one and without `debugId` does nothing.

## Decisions

**D1 Children on demand.** `entryRows` and `arrayRows` build a child's rows only when its path is in `expanded`. A closed child gets `canExpand` from a cheap test (array: `length > 0`; object: the first own enumerable key, `for...in` with an own check, stopping at the first) and `expandedValue: { key, properties: [] }` marked unbuilt (`built: false` on the expanded value object, a field the Store tab alone reads). Array groups the same: a closed group builds no rows below it.

**D2 Build on open.** `property-list` gets an optional bindable `expand-row` callback (`(property) => Property[] | null`). `toggleExpand` on a row whose `expandedValue` is unbuilt calls it, stores the rows and opens the row; the Store tab passes `buildChildren(property)`, which reads the value at the row's key path from `selected.state` and calls `toProperties` for that subtree. The host-backed path (`debugId`) is unchanged. Opened paths stay in `expanded` as today, so a new action rebuilds the same open paths and nothing else.

**D3 Find on values.** `findInState(state, text)` walks the value (depth first, arrays by index, array groups as today's `valueGroups`), counts hits on key names and scalar text exactly as now (`scalarText`), stops at `FIND_LIMIT`, and builds rows only along the paths to hits (a hit's own children closed and unbuilt, as D1). The existing find tests keep their expectations; they now pass the state instead of rows.

**D4 Size once.** `stateSizeText` keeps its text. It stringifies each top-level key once and sums the lengths plus braces, commas, quotes and key names for the total (equal to `JSON.stringify(state).length`; a unit test checks equality on the existing cases). The Store tab caches the text per record object in a `WeakMap`, so reselecting a record costs nothing.

## As built

- D2 differs: instead of an `expand-row` bindable and a Store tab `buildChildren` that reads the value at the row's key path, a closed row's `expandedValue` carries `build: () => Property[]` (a closure over the value, the open-path set and the key). `property-list` `toggleExpand` calls it once and replaces the expanded value with the built rows. Reasons: key paths join names with dots, so a key holding a dot could not be read back; the payload list, which also uses `toProperties`, works without wiring; no lookup on open. `ExpandedValue` gains the optional `build` field (panel-side only, never sent across the page boundary).
- D3: `findInState(state, text, expanded)`; the open-path set is passed so a closed row under a match opens with the paths that were open before, as the prebuilt copies did.
- D4: the per-record cache is a `WeakMap<StoreActionRecord, string>` in the Store tab.

## Measurement

Before and after, v2 fixture `?bigstate`, one "Add big state" (1.5 MB), Store tab open in real DevTools: (M1) time from clicking a record to its state rows rendered (median of 7); (M2) one find keystroke to rendered result on the same state (median of 7); (M3) panel heap after 50 record selections, read after a full collection (the soak method, `00c7a28`).

## Risks

- A row opened by find and then by the user must not build twice: find marks the rows it builds as built.
- `valueGroups` boundaries must match between lazy and eager builds, or expanded group keys stop matching; unit test over 50 000 items compares the keys of opened groups with today's.
