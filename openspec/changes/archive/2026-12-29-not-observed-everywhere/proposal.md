## Why

Feature R100/2 (group 1, review point 2, S). Depends on nothing.

The sentence that says why a field does not update is there only on a component where nothing is observed. On normal components a dotted name is the only sign, and it also stands under fields that only the view writes, where it is wrong.

## What Changes

- Open Reactivity section, below the rows, only when there are such fields: `Not observed: note, stressOn, profileCardOn`. Each name shows the sentence of today.
- No underline on a field that only the view writes. Its tooltip and its line in Reactivity stay. In Properties once Reactivity has loaded: reading the data flow at every selection is too slow on a large component.
- Not taken: a number in the closed title of a normal component.

**Aurelia 1:** the same, with the advice of Aurelia 1.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `reactivity-section`: Not observed line under the rows; Written by the view title
- `component-inspector`: Not observed mark

## Impact

- `src/sidebar/components/inspector-view.ts|html`, `property-list.ts`, `src/shared/flow-chains.ts`, `src/shared/observe-text.ts`
- Bytes: 0 in the hook files.
