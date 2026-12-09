# Design

## Context

HEAD `23dcbff1` (names binding, lines not). A record holds `action`, `prev` (the index of the state before) and its state, kept within the hook's 8 MB budget or fetched on demand (`StoreActionRecord` `types.ts:767`, `stateDropped`; `store-tab.ts` `fetchState` :760). aurelia-store hands middlewares `pipedActions[0]` with `name` and `params`; `@aurelia/state` dispatches an action object to its handlers. Copy paths hide secrets with `stringifyHidden` and `readHidePattern` (`store-tab.ts:877`); the clipboard write pattern is `editor-open.ts:65`; `actionLabel` and its `shortcut:` are `store-format.ts:5-6`.

## Decisions

**D1 Text.** Pure `storeActionTest(record, before, after, version, hidePattern): string` in `store-format.ts`:
```
// <store> action #<index>: <label>
const before = <JSON>;
const action = <JSON>;            // v2 only
const after = <JSON>;
expect(handler(before, action)).toEqual(after);                 // v2
expect(await <name>(before, <params JSON, comma-separated>)).toEqual(after);   // v1
```
JSON through `stringifyHidden` with two-space indent. A v1 action name that is not a valid identifier is written as `handler`. The `actionLabel` heuristic is reused, not changed. ASK USER default: no framework or handler imports.

**D2 Size.** When the text is over the existing 1 MB copy cap it is cut there with a last line `// cut at 1 MB`.

**D3 Panel.** `copyAsTest()` in `store-tab.ts` awaits `fetchState` for the before and after records when not held, builds the text and writes it with `navigator.clipboard.writeText`, announcing "Copied as test" (or "Could not copy" on a rejected write). One getter `copyAsTestDisabled` (the before or after state is dropped, or the row is from before a reload, item 3) drives `disabled` and the title "The state before or after this action was not kept". The button sits with the other copy actions in the detail pane, before the `open-actions` group.

**D4 Order.** Aurelia 1 first.

No `types.ts` change; architecture §4 contracts unchanged.

## Risks

Low: panel-side, on click. A handler signature other than `(state, action)` in user code (not verified against rc.2 handlers in the fixture) only changes the copied line the user edits anyway.
