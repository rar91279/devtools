## Why
History says "cancelled" and not why, although the router tells it. Feature: ruling 21, round 95 item 10. Depends on: nothing. Round 96 gives agents the same answer.

## What Changes
- A cancelled navigation says "cancelled: canLoad or canUnload returned false", "redirected by a guard" or "cancelled: no route matches", else "cancelled".

Aurelia 2. Aurelia 1 keeps "cancelled": its router gives no reason.

## Capabilities
### Modified Capabilities
- `router-inspection`, `panel-router-tab`.

## Impact
`src/hook/router.ts` (one field), `src/shared/` (the words), `router-tab.ts`. About 61 hook bytes (sketch: 253,648).
