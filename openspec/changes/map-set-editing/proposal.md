## Why

Maps and Sets are the one read-only value kind left in the inspector ("This value cannot be changed here"), although a Map of settings or a Set of selected ids is often what a developer wants to flip while debugging.

Roadmap feature id: `map-set-editing` (roadmap "Next: round 26", item 5; closes backlog #49). Dependencies: after `live-map-set` (an edited Map or Set row is confirmed by its next compare; both touch the Map/Set code of `debug-values.ts`).

## What Changes

- A Map entry's value is editable like any value (Enter, the value editor, JSON or a primitive).
- A Map row gets Add entry (key and value fields; an existing key replaces its value) and each entry Delete; a Set row gets Add item and each item Delete.
- The hook addresses an entry by a new path segment `{ entry, id }` (the entry's position for messages, and the id of the row it was shown in, which holds the original key), so a Map that changed in between answers "The value at roleCounts[2] is no longer there" instead of changing the wrong entry. Object keys are matched by identity.
- Writes go through `Map.prototype.set`/`delete` and `Set.prototype.add`/`delete`, so the app's own observers fire.

## v1 behaviour

Shared `debug-values.ts` and `property-path.ts`; works the same on Aurelia 1 (tested with the Aurelia 1 fixture's Map and Set from `live-map-set`).

## Capabilities

### New Capabilities
None.

### Modified Capabilities
- `component-live-state`: MODIFIED "Nested values are edited by path"; ADDED "Map and Set entries are added and deleted".

## Impact

`src/shared/types.ts` (`ConsolePathSegment` gains `{ entry: number; id: number }`), `src/hook/debug-values.ts` (`mapEntryToDebugInfo`, Set item rows: `canEdit`, path segment), `src/hook/property-path.ts` (`run`, `setPropertyPath`, `addPropertyEntry`, `deletePropertyEntry`), `src/hook/console-refs.ts` (`step` for the new segment), `src/sidebar/format.ts` (`flattenProperties` path), `src/sidebar/components/property-list.ts|html` (`addKind` for Map and Set, Add entry fields); unit tests; e2e on both fixtures; user guide and Antora `components.adoc`. No permission, dependency or pre-hook byte.
