## Why
Rows with a value have different buttons in every place: Computed has no Copy, plugin rows have none, payload rows have no menu. Feature: round 98 item 7, review point 10 (rows) and the right-click. Depends on: `dotted-name-explains` (same rows).

## What Changes
- On hover or focus every row with a value has Copy and then `…` at the right end. Computed gets Copy; its Sources and Editor stand before it and also show only on hover.
- Plugin rows get Copy. Payload rows in Messaging, Timeline and Store get `…` with `Log to console`.
- A right-click on a value row opens the menu of `…`.

## Capabilities
### Modified Capabilities
- `property-watch-and-break`, `component-inspector`, `devtools-panel`.

## Impact
`property-list.*`, `inspector-view.html` (Computed), `plugin-content.*`, `messaging-tab.*`, `timeline-tab.*`, `store-tab.*`, `console-refs.ts` only if a target is missing; components.adoc, console.adoc, messaging.adoc, timeline.adoc, store.adoc, plugins.adoc, shortcuts.adoc.
