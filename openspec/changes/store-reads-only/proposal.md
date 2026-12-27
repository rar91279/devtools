## Why
Enter on a row of the Store log changes the state of the page, "a template binding or other framework code" answers nothing, and Show in Timeline can open an empty tab. Feature: round 98 item 11, review points 8 and 9. Depends on: `row-and-detail-actions` (same detail panes).

## What Changes
- Enter and double-click no longer jump; Enter selects. `Jump to state` is the only way.
- When no cause is known, the line of the origin adds `Record the Timeline and repeat to see the event.` In it, `Record the Timeline` starts the recording; you stay in the tab. The same in Messaging for a message without a line of app code.
- Show in Timeline is hidden without a row near the action, title `Show the event nearest to this action`.
- Row name `click → dispatch increment` in place of `click → {'type':'increment'}`, the full text in the tooltip.

## Capabilities
### Modified Capabilities
- `store-tab`, `messaging-tab`, `timeline-tab-ui`.

## Impact
`store-tab.*`, `messaging-tab.*`, `origin-note.ts`, `timeline-tab.ts`, `src/shared/profile.ts` or where the row name is made; store.adoc, messaging.adoc, timeline.adoc, shortcuts.adoc, `src/shared/shortcuts.ts`.
