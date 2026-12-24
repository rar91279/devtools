## Why
A developer who looks at an action wants to know where it came from, and today first has to turn a setting on and repeat the action. Round 94 measured the cost in Chrome: 12 to 41 µs per call, 2.0 MB for two full logs (`docs/team/record-origins-cost.md`). User decision, 2026-12-24: on by default. Feature: ruling 5, round 95 item 8, the first of the hook work. Depends on: nothing.

## What Changes
- "Record where actions and messages come from" is on until the user turns it off.
- While it is off, an entry shows only the button "Record origins", no "Origin not recorded".
- The Store takes no stack while its log is paused.

Aurelia 1 and 2. A choice the user has already stored stays.

## Capabilities
### Modified Capabilities
- `devtools-settings`, `state-store-inspection`, `store-tab`, `messaging-tab`, `message-bus-inspection` (its requirement "Origins are off by default" said the opposite).

## Impact
`devtools-shell.ts`, `devtools.ts`, `origin-note.ts`, `store-tab.html`, `messaging-tab.html`, `src/hook/store.ts`. About 3 hook bytes (sketch: 253,590).
