## Why

Users of React, Vue, Preact, Pinia and TanStack devtools and of the old Aurelia inspector name nested editing as soon as they open an object. Checked against the code (2026-12-06): the inspector shows nested rows as editable, but a nested edit goes through the legacy `updateValues(info, property)` call, which assigns `instance[name]` on the row's own debug object with no result, no error and no path; an array item is assigned by index, which Aurelia's array observer does not see, so bindings do not update. There is no way to add or delete an item or a key.

Roadmap feature id: `deep-editing` (roadmap "Next: round 14", item 5; architecture §20 R14-5; backlog deferred round 3 #9).
Dependencies: none.

## What Changes

- New hook calls `setPropertyPath`, `addPropertyEntry`, `deletePropertyEntry` that walk from the component's view-model along a path. Array items change through `splice`/`push`, so Aurelia's array observers fire; object keys by assignment.
- Nested rows in Bindables, Properties and Custom attributes are edited through `setPropertyPath`, with the same pending and error behaviour as top-level rows.
- More actions gets "Add item" (arrays), "Add property" (objects) and "Delete" (nested rows).
- The legacy `updateValues` path is removed.
- Maps, Sets, getters and Store state stay read-only (Store leaves: round 15).

Aurelia 1: same behaviour (arrays observed through the same mutation methods).

## Capabilities

### New Capabilities
None.

### Modified Capabilities
- `component-live-state`: ADDED "Nested values are edited by path", "Add and delete nested entries".

## Impact

`src/hook/install.ts` (new calls, remove `updateValues`), new `src/hook/property-path.ts`, `src/shared/types.ts`, `src/sidebar/sidebar-debug-host.ts`, `src/sidebar/components/property-list.ts|html`, `src/sidebar/sidebar-app.css`, both surfaces (panel and Elements pane), specs, user guide "Live values and editing", Antora `components.adoc` and `elements-pane.adoc`.
