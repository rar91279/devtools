## Why

A Map or Set inside a property is shown as it was when its row was opened: `map.set(...)`, `set.add(...)` or `delete` never show until the component is selected again (guide "Known limitations": "Map and Set changes inside a property are not pushed live"). Aurelia 2 keeps its Map and Set observers private and the extension never creates observers, so the panel has to compare.

Roadmap feature id: `live-map-set` (roadmap "Next: round 26", item 4; closes backlog #61). Dependencies: after `member-sources`; before `map-set-editing` (which confirms edits through this change's compare and touches the same Map/Set code).

## What Changes

- While the inspector is visible and at least one Map or Set row (or one of its 100-entry groups) is expanded, the panel asks the hook once a second which of those collections changed.
- The hook keeps, per watched collection, its `size` and the one-line previews of the shown range (at most 100 entries), and answers only for collections that changed: the new size and the rows of the shown range, built as on expand.
- Changed rows get the usual "changed" mark. No ask runs with no expanded Map or Set row, or with the inspector hidden; the kept previews are dropped when the row closes, the component is deselected or the inspector hides.
- The guide's "Known limitations" line about Map and Set goes.

## v1 behaviour

Map and Set values are read by the shared `debug-values.ts` on both versions; works the same on Aurelia 1. The Aurelia 1 fixture gains a Map and a Set with add buttons for the e2e.

## Capabilities

### New Capabilities
None.

### Modified Capabilities
- `component-live-state`: ADDED "Expanded Map and Set rows follow the page" and "Map and Set compare in the hook".

## Impact

`src/hook/debug-values.ts` (compare state per expanded collection), `src/hook/install.ts` (new hook method `collectionStamps`), `src/sidebar/sidebar-debug-host.ts`, `src/sidebar/devtools-shell.ts` (the 1 s ask beside the live-state poll), `src/sidebar/components/property-list.ts` (expanded Map/Set ids, apply rows); both fixtures (a button that adds a role to `roleCounts`; a v1 Map and Set with add buttons); unit tests; e2e; user guide and Antora `components.adoc`. No permission, dependency or pre-hook byte. Hook code runs only when asked.
