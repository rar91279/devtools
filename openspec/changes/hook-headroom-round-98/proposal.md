## Why
`build/hook.js` has 24 of 260,000 bytes left. The three hook points and the Hide values gap of this round need about 1,240. Feature: round 98 item 0, room in the hook. Depends on: nothing. Items 1, 2 and 3 wait for it.

## What Changes
- What only agents call for recording and for watching a property moves from `hook.js` to `hook-plugins.js`, which agents already load on demand.
- `hook-plugins.js` and `hook-agents.js` get the helpers for hidden names from the hook instead of a second copy.
- Code that stands twice in `hook.js` is merged: the styles of the two labels on the page first.
- Behaviour stays the same on Aurelia 1 and 2. No public hook method goes, no page script is added, no bar is raised.

## Capabilities
### Modified Capabilities
- `release-packaging`, `plugin-api`.

## Impact
`src/hook/agent-tools.ts`, `src/hook/install.ts` (`pluginKit`, `parts`), `src/hook/overlay.ts`, `src/hook/updates.ts`, `src/hook/di-snapshot.ts`, `src/hook/store.ts`, `src/hook/router.ts`, `src/hook-plugins/*`, `src/hook-agents/*`.
