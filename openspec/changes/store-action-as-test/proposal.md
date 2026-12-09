## Why

A reducer bug found in the Store log becomes a regression test by hand today: copy the state before, the action and the state after, then write the assertion. One click does it. Closes backlog #73.

Roadmap feature id: `store-action-as-test` (roadmap "Next: round 30", item 4). Dependencies: `store-keep-log-on-reload` first (its earlier rows disable this action).

## What Changes

- The action detail pane gains **Copy as test** next to the existing copy actions.
- It copies a plain test body: a comment naming the store, the action index and label; `before`, `action` and `after` as pretty-printed JSON literals; one assertion: `@aurelia/state`: `expect(handler(before, action)).toEqual(after);`; `aurelia-store`: `expect(await <actionName>(before, ...params)).toEqual(after);`.
- No framework or handler imports (the body works in Jest, Vitest and bun test). Secrets are hidden with the Settings pattern, as in every copy.
- States the panel does not hold yet are fetched first; the button is disabled with the title "The state before or after this action was not kept" when either state was dropped or the row is from before a reload.
- Aurelia 1 (`aurelia-store`) first, then `@aurelia/state`.

## Capabilities

### New Capabilities
None.

### Modified Capabilities
- `store-tab`: ADDED "Copy an action as a test", "Copy as test needs both states".

## Impact

`src/sidebar/store-format.ts` (pure `storeActionTest`), `src/panel/tabs/store-tab.ts|html` (`copyAsTest`, disabled getter), unit tests, e2e on both fixtures, guide Store, Antora `store.adoc`. No hook change, no permission, dependency or pre-hook byte. Not a recording path.
