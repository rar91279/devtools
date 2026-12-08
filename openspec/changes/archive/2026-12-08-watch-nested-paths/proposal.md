## Why

Log changes and Pause when it changes work only on top-level rows, but the value that changes unexpectedly is usually nested (`selectedUser.name`) or a getter (`isValid`).

Roadmap feature id: `watch-nested-paths` (roadmap "Next: round 26", item 6; closes backlog #59). Dependencies: last in round 26; after `member-sources` (both change the Computed rows) and `map-set-editing` (both touch `property-path.ts` and the shared path type).

## What Changes

- W/B and the two menu items appear on a nested row when the object holding it already has an observer for that key (`$observers[key]` on Aurelia 2, `__observers__[key]` on Aurelia 1, the same rule as the top level), and on a Computed row when the view-model has an observer for the getter.
- The watch belongs to the object it was set on: the hook resolves the path once and subscribes to that object's observer; the console label and the Timeline Change row show the path (`toggled-panel.selectedUser.name: …`).
- If a parent on the path is replaced and its own observer reports it, the watch stops with "Stopped the watch on selectedUser.name: selectedUser was replaced." in the live region where the detached message goes.
- The watch key becomes a path in the shared types; the "N watched" header count and the Timeline Change row follow it.

## v1 behaviour

Works on Aurelia 1 through `__observers__` on the nested object and `listen` in `v1.ts`; a `@computedFrom` getter is watchable when aurelia-binding stored an observer for it.

## Capabilities

### New Capabilities
None.

### Modified Capabilities
- `property-watch-and-break`: MODIFIED "Snapshot watch fields"; ADDED "Nested and getter watches" and "Nested watch stops when a parent is replaced".
- `timeline-recording`: ADDED "Watched change rows carry the path".

## Impact

`src/hook/property-watch.ts` (path keys, nested observers, parent listeners), `src/hook/v1.ts` (`observersOf` and `listen` take an object), `src/hook/debug-values.ts` (`watchable` on nested rows), `src/hook/install.ts`, `src/shared/types.ts` (`setPropertyWatch` path, watch key), `src/sidebar/components/property-list.ts` (`canWatch` on nested rows), `src/sidebar/components/inspector-view.ts|html` (Computed rows, watched count, the stop message), `src/hook/timeline.ts` (Change row title); unit tests; e2e on both fixtures (`toggled-panel`); user guide and Antora `components.adoc`. No permission, dependency or pre-hook byte. The hook never creates an observer.
