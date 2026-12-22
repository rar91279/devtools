## Why

Review round 86, U6 and U11:
- **U6**: Reactivity lists a `fromView` binding (`parity.from-view="parity"` in the fixture's `counter`) under "Goes to", although the value flows from `counter-badge` into `counter.parity`. The property's dotted title then says "Bind it directly", although it is bound. Both point the wrong way for the one mode where direction matters.
- **U11**: the Template rows that bind the selected element use the selection fill. Several rows then look like a multi-selection, and the meaning ("Binds <tag>, the selected element") sits in a nested title that the button's own title hides. Screen readers get nothing.

## What Changes

- Reactivity: a `fromView` hop is listed under "Comes from" as "<child> · <property>" with `fromView`, not under "Goes to".
- A property whose only bindings are `fromView` gets the title "Written by the view (fromView); changing it in code updates nothing." instead of the Not observed advice.
- Template: the rows of the selected element get an accent edge (`box-shadow: inset var(--space-1) 0 0 var(--accent)`) instead of the selection fill. The binding head carries "Binds <label>, the selected element" as its `aria-description`.

## Capabilities

### Modified Capabilities
- `reactivity-section`: Goes to group, and fromView in Comes from.
- `component-inspector`: Template rows of the selected element.

## Impact

Code:
- `src/sidebar/components/inspector-view.ts|html` (Reactivity groups, Template rows)
- `src/sidebar/styles/inspector-internals.css:300`
- `src/sidebar/format.ts` (title)

Plus unit specs, e2e text if a group changes (grep the shape), the guide and Antora components. 0 hook bytes if the hop already carries its mode (verify first). QA: `reactivity.png`.
