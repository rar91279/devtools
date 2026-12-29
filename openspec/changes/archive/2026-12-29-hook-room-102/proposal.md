## Why

Feature R102/1 (group 1, M). Depends on nothing. Items 4, 5, 6, 7, 8, 11 and 12 need it.

The three page scripts are full: `hook.js` has 29 bytes left, `hook-plugins.js` 23, `hook-agents.js` 47. Without room no item with hook code can be built, and no bar is raised.

## What Changes

- The production build writes `let` for `const` in the four built page scripts. The sources keep `const`.
- Repeated code is merged by hand only when the items need more than that.
- No function, call or answer goes, not even one for agents.

**Aurelia 1:** the page scripts are the same for both versions; nothing changes for either.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `release-packaging`: Room in the hook is won without loss

## Impact

- `vite.config.mjs` and its unit test; the built page scripts
- Bytes, measured in a scratch build: `hook.js` 259,971 to 256,403 (-3,568, 3,597 left), `hook-plugins.js` 19,977 to 19,659 (-318, 341 left), `hook-agents.js` 29,953 to 29,637 (-316, 363 left), `prehook.js` 3,702 to 3,658 (-44, 438 left)
