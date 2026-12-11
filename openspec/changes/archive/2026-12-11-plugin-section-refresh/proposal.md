## Why

An expanded plugin section in the inspector (Validation errors, i18n) shows what it read when the component was selected. After the user types into a validated field, the section stays stale until it is collapsed and expanded again, although the inspector already receives the property pushes that refresh its Reactivity section. Closes backlog #87.

Roadmap feature id: `plugin-section-refresh` (roadmap "Next: round 31", item 4). Dependencies: `round-30-leftovers` (a) (both touch `inspector-view.ts` `componentChanged`).

## What Changes

- When the selected component's properties change, every expanded plugin section of that component is pulled again, at most once per 500 ms.
- Collapsed sections still cost nothing; pushes for other components pull nothing.
- Panel and Elements pane alike; Aurelia 1 and Aurelia 2 alike (the pushes are shared).

## Capabilities

### New Capabilities
None.

### Modified Capabilities
- `plugin-ui`: ADDED "Expanded plugin sections follow property changes".

## Impact

`src/sidebar/components/inspector-view.ts` (`notifyPropertyChanged`, `componentChanged`, detach), unit tests, one e2e on the v2 fixture's forms page, guide Plugins, Antora plugins page. Panel-side only; not a recording path. No permission, dependency or pre-hook byte.
