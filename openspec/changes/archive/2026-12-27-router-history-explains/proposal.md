## Why
The failed row `users/fail` is selected in History, and the right side shows `users/1` and `id 1`. The reason is cut, one failure makes three rows, and a redirect does not say where to. Feature: round 97 item 5, point 3 of the review. Depends on: `hook-headroom-round-97` for the agent's words only.

## What Changes
- The selected navigation says in full what became of it; values of another navigation are hidden.
- A failed navigation is one row, a redirect names its target, newest first.
- "Use in Navigate" selects the first parameter.

## Capabilities
### Modified Capabilities
- `panel-router-tab`, `agent-tools`.

## Impact
`router-tab.ts` and `.html`, `src/shared/cancel-text.ts`, the agent's Timeline rows. 0 bytes in hook.js, about 300 in hook-plugins.js.

Aurelia 1: the same, but a cancelled navigation has no reason there and keeps "cancelled".
