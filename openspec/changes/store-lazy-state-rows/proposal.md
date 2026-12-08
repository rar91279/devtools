## Why

Selecting a Store action builds a property row for every key and every array group of its state, open or closed (`toProperties`, `store-format.ts`; its `shortcut:` says about 70 ms for 50 000 items), and the size line stringifies the whole state and then each top-level key again. On a 1.5 MB state (`?bigstate`) this is paid on every click in the action log and on every find keystroke, and every built row stays in the panel heap while the record is shown.

Roadmap feature id: `store-lazy-state-rows` (roadmap "Next: round 24", item 1; closes the `store-format.ts` shortcut "build closed groups on expand"). Dependencies: none; before `hide-secrets-in-exports` (both touch `store-tab.ts`).

## What Changes

- State rows are built only for the paths that are open; a closed row knows only that it can expand and builds its children when opened.
- Find in state walks the state value and builds rows only for matches and their ancestors, with the same 200-match cap and the same results.
- The size line is computed once per record, with one serialisation of each top-level key (the total is their sum plus the separators).
- No visible change.

## v1 behaviour

aurelia-store states go through the same Store tab code; works as before, faster.

## Capabilities

### New Capabilities
None.

### Modified Capabilities
- `store-tab`: ADDED "State rows built when opened" and "Size line computed once per action".

## Impact

`src/sidebar/store-format.ts` (`toProperties`, `findInState`, `stateSizeText`), `src/panel/tabs/store-tab.ts` (`showState`, expand handling), possibly `src/sidebar/components/property-list.ts` (`toggleExpand` asks the owner to build children for a row without `debugId`); unit tests. No hook change, no permission, dependency or pre-hook byte.
