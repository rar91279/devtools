## Why

"The inspector freezes on large state" is the oldest complaint about framework devtools (Redux DevTools #452, open since 2019, workaround: switch monitor or write a `toJSON` that hides data; Ember Inspector #2532). Expanding a 10 000-item array here sends 10 000 rows from the page and renders all of them; in the Store an array is cut at 100 with "… 9900 more", so item 101 can never be seen. Critique complaint 1, proposal P1 of `docs/team/tool-critique-round-17.md`.

Roadmap feature id: `big-values-in-groups` (roadmap "Next: round 17", item 2; architecture §23 R17-2).
Dependencies: `readable-values` (same files).

## What Changes

- Arrays, Maps and Sets with more than 100 entries expand into groups of 100 named like the Console: `[0 … 99]`, `[100 … 199]`, the last one `[200 … 249]`. Above 10 000 entries the first level is groups of 10 000.
- The page sends only the opened group (no new hook method).
- Group rows have no value, no edit control and no menu, and add nothing to an item's edit path.
- The Store State tree uses the same groups instead of the "… <n> more" row.

Aurelia 1: works the same.

## Capabilities

### New Capabilities
None.

### Modified Capabilities
- `component-inspector`: ADDED "Large collections in groups", "Group rows".
- `store-tab`: ADDED "State tree groups large arrays".

## Impact

`src/hook/install.ts` (`expandDebugValue`, Map/Set conversion, group debug values), `src/shared/types.ts` (`Property.groupOf`), `src/sidebar/format.ts` (`flattenProperties`), `src/sidebar/components/property-list.ts|html` (group rows: no value, edit or menu), `src/sidebar/store-format.ts` (`toProperties`), unit tests, `plain-note` in the v2 and v1 fixtures (`bigList`), one inspector e2e on both versions and one Store unit test. User guide "Live values and editing", "Store tab"; Antora `components.adoc`, `store.adoc`.
