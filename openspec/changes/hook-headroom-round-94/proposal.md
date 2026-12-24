## Why
`build/hook.js` has 1,043 of 260,000 bytes left. The dirty-check filter and the startup steps need about 700, item 0 up to 200, and later fixes need room. Feature: release packaging. Depends on: `round-93-followups`. Before `dirty-checked-filter` and `component-startup`.

## What Changes
- The recording of creations (Memory tab) moves from `hook.js` to `hook-plugins.js`, which the panel loads on demand.
- Duplicate helpers and walks are merged.
- Goal: at least 3,000 bytes less, better 4,000, without losing a function or a check.

Aurelia 1 and 2: works as before.

## Capabilities
### Modified Capabilities
- `release-packaging`: the round's goal.

## Impact
`src/hook/creations.ts`, `src/hook-plugins/`, `install.ts`, `sidebar-debug-host.ts` (`evalPlugin` for the three calls), the method-name pin. No visible change.
