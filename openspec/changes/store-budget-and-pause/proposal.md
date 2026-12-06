## Why

Freezing on large state is the top complaint about Redux DevTools, and our Store tap is the one buffer without a byte cap. Checked against the code (2026-12-06): `src/hook/store.ts` `push()` makes a full `JSON.stringify` plus `JSON.parse` copy of the state on every action, keeps both (`json` and `state`) for up to the Timeline buffer size (500 by default, 5000 at most) and diffs every pair of states. A 1 MB state and 500 actions keep about 1 GB of strings and objects in the page. There is also no way to stop the tap for a burst of actions, which Messaging has (Pause).

Roadmap feature id: `store-budget-and-pause` (roadmap "Next: round 14", item 4; architecture §20 R14-4).
Dependencies: none.

## What Changes

- Each store keeps at most 8 MB of state JSON; past it, the oldest states (after row 0) are dropped and their rows say the state was not kept.
- States over 1 MB are not compared; the row shows no change count and the State changes section says "Too large to compare (over 1 MB)."
- The Store toolbar gets Pause/Resume, with the same words and place as Messaging: while paused the page skips copying and comparing.

Aurelia 1 (`aurelia-store`): same behaviour.

## Capabilities

### New Capabilities
None.

### Modified Capabilities
- `state-store-inspection`: MODIFIED "Bounded log"; ADDED "State size budget", "Pause recording actions".
- `store-tab`: ADDED "Pause and resume", "State over budget".

## Impact

`src/hook/store.ts`, `src/shared/types.ts` (`StoreActionRecord.stateDropped`, `tooLarge`), `src/sidebar/sidebar-debug-host.ts` (`configureStoreLog`), `src/panel/tabs/store-tab.ts|html`, specs, user guide "Store tab", Antora `store.adoc`.
