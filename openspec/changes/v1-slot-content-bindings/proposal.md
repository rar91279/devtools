## Why

Feature R102/8 (group 3, S). Depends on 1.

Since round 101 the tree shows components in the default content of an Aurelia 1 `<slot>`. Reactivity, the Template section and "Its bindings" still leave out what is bound there.

## What Changes

- Texts, attributes and events in the shown default content count as bindings of the component that wrote the slot.
- A slot that got content from outside is not listed with its default.

**Aurelia 1:** only for Aurelia 1.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `reactivity-inspection`: Default content of an Aurelia 1 slot
- `elements-sidebar`: Selected element's own bindings, also for an element directly in the template (added in the build)

## Impact

- `src/hook/reactivity.ts`, `src/hook/template-snapshot.ts`, tests
- Bytes, measured: `hook.js` +8, because two reads of the bindings become one. A fallback for a view without the list costs some more
