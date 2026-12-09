## Why

Several rows do something on double-click that no visible control offers, or a different thing per tab. A user cannot discover such an action, and a keyboard or screen-reader user cannot do it. The round 10 rules ask for one visible place per action.

Roadmap feature id: `double-click-actions` (roadmap "Next: round 28", item 6; backlog #93). Dependencies: after `tree-stars-and-qualifiers` (both touch `tree-view.ts`).

## What Changes

- Inventory the seven double-click handlers against visible controls and keys (table in `design.md`).
- Each double-click gets a visible control and a key where it has none; one with both stays as a shortcut; one that means something different from the same gesture elsewhere is aligned or dropped.
- The split-pane double-click reset stays and gets a key if it has none.
- The guide's Keyboard shortcuts section lists every double-click.

## Capabilities

### New Capabilities
None.

### Modified Capabilities
- `devtools-panel`: ADDED "Every double-click has a visible action and a key".

## Impact

`src/sidebar/components/tree-view.html|ts`, `property-list.html|ts`, `split-pane.html|ts`, `src/panel/tabs/messaging-tab.*`, `router-tab.*`, `store-tab.*`, `timeline-tab.*` (only where the inventory finds a gap), unit and e2e specs, guide Keyboard shortcuts, Antora `shortcuts.adoc`. No permission, dependency or pre-hook byte.
