## Why
"after click button.save" shows in Recent updates only while the Timeline records, and a hint asks the user to record. Research item P5, authorized. Feature: Track updates. Depends on: nothing.

## What Changes
- While Track updates is on, updates carry their cause even when the Timeline does not record. No Timeline row is stored or sent for it.
- A cause without a Timeline row is plain text; with a row it stays a link in the panel.
- The hint "Record the Timeline to see what caused each update." goes.

Aurelia 1: same, for events, EventAggregator messages and navigation, through `v1-timeline.ts`.

## Capabilities
### Modified Capabilities
- `component-update-highlighting`: causes without recording, hint removed.
- `performance-track`: entries on the Updates track name their cause without a recording.

## Impact
`src/hook/timeline.ts`, `v1-timeline.ts`, `updates.ts`, `install.ts`; `inspector-view`; docs and tests that quote the hint. Budget 900 hook bytes (sketch: 637).
