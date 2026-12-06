## Why

Round 14 made component state editable at any depth, but the Store state tree is still read-only; Pinia and Redux devtools users expect to change a state value in place. The hook already sets a whole state through the store's own DevTools handler for Jump and Import (`DISPATCH` with `JUMP_TO_STATE`), so an edit can take the same path and stay undoable. Round 15 draft item 2; round 14 ASK USER (Store leaf editing goes to round 15).

Roadmap feature id: `store-leaf-editing` (roadmap "Next: round 15", item 3; architecture §21 R15-3).
Dependencies: round 14 `store-budget-and-pause` (records and pause) and `deep-editing` (edit control and paths), both built.

## What Changes

- On the current row of a store with time travel, string, number, boolean and null values in the State tree can be edited with the inspector's edit control.
- An edit sets the page's store state and adds an `@edit <path>` row that Jump undoes like any action.
- Other rows and stores without time travel stay read-only.

Aurelia 1: the same for `aurelia-store` stores with their DevTools connection.

## Capabilities

### New Capabilities
None.

### Modified Capabilities
- `store-tab`: MODIFIED "State tree"; ADDED "Edit a state value".
- `state-store-inspection`: ADDED "Edit the current state", "Edit errors".

## Impact

`src/hook/store.ts` (`storeEditState`), `src/hook/install.ts` (eval API), `src/shared/types.ts`, `src/sidebar/sidebar-debug-host.ts`, `src/panel/tabs/store-tab.ts|html`, `src/sidebar/components/property-list.ts` (edit enabled per list), `tests/hook-store*.spec.ts`, `tests/store-tab*.spec.ts`, `e2e/tests/store-devtools.spec.ts`, `e2e/tests/aurelia1-devtools.spec.ts`. User guide "Store"; Antora `store.adoc`.
