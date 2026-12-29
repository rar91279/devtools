## Why

Feature R101/6 (group 2, S). Depends on R101/5 (both change `tree.ts`).

With `view-cache` on a layout Aurelia 1 takes the layout view from its cache and adds the new page to its children, but leaves the old page there. The tree then shows two pages.

## What Changes

- Only the page on the screen is a row.
- An element of the page belongs to the page that is shown, not to the one before.

**Aurelia 1:** only for Aurelia 1.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `component-tree`: Aurelia 1 router layouts

## Impact

- `src/hook/tree.ts` (`walkV1`), `src/hook/v1.ts` (`v1Places`), the Aurelia 1 fixture
- Bytes, measured in a scratch build: `hook.js` +37
