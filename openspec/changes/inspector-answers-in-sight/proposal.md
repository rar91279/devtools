## Why
The inspector knows why a view does not follow a value, what a getter holds and that a switch is on, but shows it in a tooltip, under Internals or not at all. Feature: round 97 item 4, points 2, 8 and 9 of the review. Depends on: nothing.

## What Changes
- Reactivity without rows lists the state Aurelia does not observe, with the fix.
- Computed stands directly below Properties, no longer under Internals. Evaluate suggests `this.` for getters too.
- Updates can be turned off where it was turned on, and the row menu shows a check mark on what is on.

## Capabilities
### Modified Capabilities
- `reactivity-section`, `component-inspector`, `property-watch-and-break`.

## Impact
`inspector-view.ts` and `.html`, `property-list.html`, `src/shared/observe-text.ts`, the menu styles, `devtools-shell.ts`. 0 hook bytes. Panel, Elements pane and Sources pane.

Aurelia 1: all of it, with its own words for the fix.
