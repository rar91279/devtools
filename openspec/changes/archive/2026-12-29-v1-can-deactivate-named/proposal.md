## Why

Feature R102/6 (group 3, S). Depends on 1.

On Aurelia 1 a `canDeactivate` that stopped a navigation is not named: "cancelled" is all the Router tab and an agent say. It is the most usual reason for a click that does nothing, a form with unsaved changes.

## What Changes

- The event names it, "canDeactivate of <class>", when only one page can have done it.
- The Router tab reads "cancelled by canDeactivate of Home"; an agent gets the field `guard` as before.

**Aurelia 1:** only for Aurelia 1.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `router-inspection`: Guard of an Aurelia 1 navigation
- `panel-router-tab`: Why a navigation was cancelled

## Impact

- `src/hook/router-v1.ts`, the comment of `guard` in `types.ts`, tests, the e2e spec of the Router tab
- Bytes, measured together with item 7: `hook.js` +463; alone about +254
