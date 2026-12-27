## Why
`build/hook.js` has 4 of 260,000 bytes left. The hook points of this round need about 930. Feature: round 97 item 0, room in the hook. Depends on: nothing. Everything with hook bytes waits for it.

## What Changes
- `hook-plugins.js` gets the tree, view and service helpers from `pluginKit()` instead of a second copy.
- Handlers that only agents call move from `hook.js` to `hook-plugins.js`, which agents already load on demand.
- Goal: at least 2,000 bytes free in `hook.js`. Behaviour stays the same on Aurelia 1 and 2.

## Capabilities
### Modified Capabilities
- `release-packaging`, `agent-tools`, `plugin-api`, `i18n-tab` (what loads the script).

## Impact
`src/hook/install.ts` (`pluginKit`), `src/hook/agent-tools.ts`, `src/hook-plugins/`. No new file, no higher bar, no change of a public hook method.
