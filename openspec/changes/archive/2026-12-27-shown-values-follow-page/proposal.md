## Why
Properties says `quantity 3` while the page says 1, Computed says `doubled: 0` beside value 1, and Refresh reads only the tree. All four critics put this first. Feature: round 98 item 5, review point 1. Depends on: nothing; item 6 opens Computed only after it.

## What Changes
- While the inspector is shown, the selected component is read once a second and what changed is replaced: one-line previews, open objects and lists, plain fields, Computed, attributes.
- Refresh reads the selected component as well as the tree.
- No words on the screen.

## Capabilities
### Modified Capabilities
- `component-live-state`.

## Impact
`src/sidebar/devtools-shell.ts` (beside `compareCollections`), `inspector-view.ts`, `property-list.ts`, `sidebar-debug-host.ts`; components.adoc (`Shown values follow the page within a second.` in place of the two rules), elements-pane.adoc, sources-pane.adoc.
