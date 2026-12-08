# Design

## Context

HEAD `b44a013` (names binding, lines not).

- `debug-values.ts` builds Map entries with `mapEntryToDebugInfo` (row name `[n]`, an `entryObject` `{ key, value }` with the original key under `MAP_ENTRY_METADATA_KEY`, `canEdit: false`) and Set items as `[n]` rows with `canEdit: false`. Each row has a debug id in `debugValueLookup`.
- `property-path.ts` `run` walks string or number keys and refuses a Map or Set parent with `REFUSED` ("This value cannot be changed here"); `setPropertyPath` assigns or splices; `addPropertyEntry` pushes or adds a key; `deletePropertyEntry` splices or deletes.
- `console-refs.ts` `step` already reads a Map by key and a Set by position for Log to console.
- `format.ts` `flattenProperties` builds each row's `path` from row names; `property-list.ts` decides `editable`, `addKind` (`item` for arrays, `property` for objects) and `canDelete`.

## Decisions

**D1 Path segment.** `ConsolePathSegment = string | number | { entry: number; id: number }`. `flattenProperties` gives a Map entry child (and a Set item) the segment `{ entry: n, id: <row debug id> }` instead of `[n]`; the `value` row under a Map entry keeps the segment `'value'`. Every consumer of a path (edit, add, delete, Log to console, Copy) gets a unit test with the new segment before the type changes.

**D2 Resolve.** In `run`, a `{ entry, id }` step on a Map looks up `debugValueLookup[id]`, takes its original key (`MAP_ENTRY_METADATA_KEY`) and checks `map.has(key)` (identity for object keys); on a Set it takes the item from the row's stored value and checks `set.has(item)`. A failed check, or an id that is gone, answers `missing(path)` ("The value at roleCounts[2] is no longer there", `[n]` from `entry`). The lookup goes through a `resolveEntry(id)` dep the hook passes in (no import of the debug value store into `property-path.ts`).

**D3 Writes.** Edit a Map entry's value: `map.set(key, value)` with the original key (path `[…, { entry, id }, 'value']` or the entry row itself). Delete on an entry: `map.delete(key)`; on a Set item: `set.delete(item)`. Add on a Map: `addKind 'entry'` with fields "New entry key" and "New entry value" (both read as number, `true`, `false`, `null`, JSON, else text); an existing key replaces its value (`map.set`). Add on a Set: `addKind 'item'` with "New item value", `set.add(value)`. Map keys and Set items are never edited in place.

**D4 Panel.** `canEdit` on Map entry rows (their value) and on the `value` child; Set items stay non-editable but deletable. Map and Set rows get Add (entry or item) in More actions; Escape cancels and refocuses the parent row as today. With `live-map-set` the edited row is confirmed by the next compare; until then the pending state shows as for other edits.

**D5 Out of scope.** Map/Set editing in Store state or Services State; WeakMap and WeakSet (not iterable); editing keys or Set items in place.

## ASK USER (recorded default)

- Map values are edited in place; Map keys and Set items change by Delete and Add only. Default: yes (user, 2026-12-08).

## Measurement

Not a recording path: writes on user action only.

## Risks

- The shared path segment type changes; every path consumer is covered by a test before the change (task 1.1).
- A row id dropped by the 16-root limit gives "no longer there"; reselecting the component rebuilds the ids.

## As built

- The entry value is edited on the `value` row under an open Map entry (path `[…, { entry, id }, 'value']`). The entry row itself stays read-only, since its value is the `key => value` preview.
- The hook keeps the original key (or Set item) next to the row in `debugValueLookup` (`entry.key`, never sent to the panel); `resolveEntry(id)` returns it with the collection it was read from, and the write checks both the collection and `has(key)`. A key that only moved is still written by key, not refused.
- Log to console walks `{ entry }` by position (a Map entry logs `{ key, value }`), so it needs no lookup.
- Store state paths never hold an entry step; `storeEditState` takes `(string | number)[]` and the Store tab refuses an entry step.
- The panel shows Delete only on entries and items in a Map or Set, not on `size` or on the `key`/`value` rows of an entry. A blank "New entry key" says "Couldn't set value: Enter an entry key" without calling the hook.
- The Aurelia 1 `collections-page` now renders its Map and Set (`repeat.for`), so the e2e sees each write on the page.
