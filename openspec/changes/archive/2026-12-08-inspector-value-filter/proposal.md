## Why

The inspector's filter finds a property by name only. A user who knows a value (an id, an email, a status word) and wants to see where a component holds it must expand every row by hand.

Roadmap feature id: `inspector-value-filter` (roadmap "Next: round 25", item 7; closes backlog #117). Dependencies: after `inspector-router-hooks` (both touch `inspector-view.ts|html`).

## What Changes

- The filter keeps a row whose name or whose shown one-line value contains the text, case-insensitively, in the same sections as today.
- Loaded children of an expanded row match the same way and keep their parent visible.
- The matched part of the name or value is marked with the existing search highlight. Nothing is fetched from the page for the filter.

## v1 behaviour

Shared panel code; works on Aurelia 1 the same way.

## Capabilities

### New Capabilities
None.

### Modified Capabilities
- `component-inspector`: MODIFIED "Property filter" (names and shown values); ADDED "Property filter on loaded children".

## Impact

`src/sidebar/components/inspector-view.ts` (`filtered`, `matching`, `section`), `src/sidebar/components/property-list.ts|html` (match marking on the value), unit and e2e tests. No hook change, no permission, dependency or pre-hook byte.
