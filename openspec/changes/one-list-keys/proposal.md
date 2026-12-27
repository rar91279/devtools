## Why
Every tree opens with →, a value does not. Enter leads to the details in four tabs and not in seven, and the arrows of Router History do not select. Feature: round 98 item 16, audit group 1. Depends on: `one-detail-head`, `store-reads-only`, `value-row-buttons`.

## What Changes
- One shared key handler for lists: arrows, Home, End, PgUp, PgDn select, Enter goes to the details, Esc back.
- → and ← open and close a value; Enter opens a value that cannot be edited.
- ↓ on "More actions" opens the menu everywhere.
- "Clear filter" puts the cursor into the search field everywhere.

## Capabilities
### Modified Capabilities
- `devtools-panel`, `store-tab`, `component-live-state`, `ui-states`.

## Impact
New `src/shared/list-keys.ts` (or beside `tree-view`), all tabs with a list, `property-list.ts`, `more-menu.*`, `inspector-view.*`; panel-basics.adoc, shortcuts.adoc, `src/shared/shortcuts.ts`.
