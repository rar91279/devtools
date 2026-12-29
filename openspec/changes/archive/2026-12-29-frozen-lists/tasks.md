## 1. Build

- [x] 1.1 Verify first: each point of `design.md`. Drop what is not true and write the reason into Results below.
- [x] 1.2 Tests first: the unit scenarios in the hook and in the property list.
- [x] 1.3 The mark in the hook.
- [x] 1.4 Edit, Delete and Add in the property list.
- [x] 1.5 A frozen array in the order form of both fixtures.
- [x] 1.6 Update or add the e2e spec, do not run it. Wait for state, never for a fixed time.
- [x] 1.7 Docs in sync: the Components page, where it names frozen values; one line in `CHANGELOG.md`.
- [x] 1.8 Set the row in `docs/team/backlog.md` to its new state.
- [x] 1.9 `bun run lint`, the touched unit tests and `bun run build` are green; the four byte bars hold. Write the bytes into Results.

## 2. QA (one QA at the end of the round)

- [x] 2.1 [e2e] both fixtures: the frozen array of the order form in the panel and in the Elements pane.

## Results

Verify first:

1. True, reproduced in unit tests of the hook and of the property list: the hook gave no mark for a frozen or sealed value, and the list offered "Edit value", "Delete" and "Add item".
2. True, tested.
3. True: an older panel reads `"frozen"` as set, so only "Edit value" of an item stays there and is refused with the message as before.
4. True, tested: a later read takes the offers away.
5. True, tested with the proxy of `@aurelia/runtime`: `Object.isFrozen` looks through it.
6. The offers are as before. But the hook refused every change in such an object, because it asked `Object.isExtensible` for all of them.

Not in the design: point 6 also hit sealed values and frozen Maps and Sets. The spec promised "Edit value" there, and the hook always answered "This value cannot be changed here". `run` in `property-path.ts` now asks what the change needs: an edit is refused when the parent is frozen, a delete when it is sealed, an add when it cannot grow; a Map or Set is never refused. A delete in a sealed array has to be refused before `splice`, which would move the items and then throw. One old unit expectation, that a frozen Map is refused, was turned around.

Built:

- `fixedSize` in `debug-values.ts` gives `"frozen"`, `true` or nothing, on arrays, objects and the group rows of a long array.
- The property list has no "Edit value" below `"frozen"`; "Delete" and "Add" already asked `fixedSize`.
- The rows of arrays, Maps and Sets share one branch in `setValueOnDebugInfo`; without that `hook.js` was 2 bytes over the bar.
- `couriers`, a frozen array, in the order form of both fixtures.

An object or array that only cannot grow still offers "Add", which is refused: a new row in the backlog.

Bytes: `hook.js` 259,950 (+69, 50 left), `hook-plugins.js` 19,951 (49), `hook-agents.js` 29,953 (47), `prehook.js` 3,702 (394).

E2E, extended and not run: `watch-unobserved-fields-devtools.spec.ts` opens `couriers` on both fixtures.
