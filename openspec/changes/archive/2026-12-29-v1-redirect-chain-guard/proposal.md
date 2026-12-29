## Why

Feature R102/7 (group 3, S). Depends on 1 and 6 (same requirement, same function).

On Aurelia 1 nobody is named as soon as a redirect led to another one: a redirect route to a page with a guard, or a guard to a page whose guard says no. Chains like "/ to /orders to /login" are usual.

## What Changes

- Each step is matched with the result of its own pipeline.
- After several redirects the guard is named that led to the page shown, or that stopped the last navigation.
- A redirect route is no guard: when it was the last one, nobody is named.

**Aurelia 1:** only for Aurelia 1.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `router-inspection`: Guard of an Aurelia 1 navigation

## Impact

- `src/hook/router-v1.ts`, tests
- Bytes, measured with item 6: `hook.js` +463 for both; round 101 guessed 200 for this one alone
