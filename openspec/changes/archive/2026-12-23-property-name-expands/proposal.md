## Why

Discord feedback item 7: the expand arrow of a property row is a small target. Users click the property name to open an object and nothing happens; only the arrow (and a click on a non-editable value) toggles the row.

## What Changes

- In the shared property list, a click on the name of an expandable row (object, array, Map, Set, group rows) expands or collapses it, like the arrow. A click on an editable value still starts editing; a click on an object value still toggles; keyboard behaviour is unchanged (the row keeps its keys, the arrow stays `tabindex="-1"`).
- A click that ends a text selection in the name does not toggle (so names stay copyable).
- The name of an expandable row shows the pointer cursor; nothing else changes visually.
- Every surface that renders `property-list` gets it: Elements pane, panel inspector (Components), Sources pane, Services, Store, Messaging, Timeline details and plugin content.

## Capabilities

### Modified Capabilities
- `component-live-state`: added "Name click toggles an expandable row".

## Impact

`src/sidebar/components/property-list.html` and `.ts`, `src/sidebar/styles/property-rows.css`; `tests/property-list.spec.ts` (createFixture). User guide and the Antora inspector page: one sentence. 0 hook bytes. The UX expert reviews before the commit.
