## Why

Feature R99/18 (group 7, decision of 2026-12-27, S). Depends on no other change of this round.

There is no real large graph to look at. The largest one of the fixtures is `app` with 47 boxes in 21 pieces; the browser tests make big graphs from names such as `field7`. Find in the graph cannot be judged on that.

## What Changes

- A component `order-form` with 40 properties and getters that merge, in both test apps, on a page of its own.

**Aurelia 1:** the same component with `@computedFrom` or `@observable`, so that its getters are observed.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `reactivity-graph`: A real large graph to test with

## Impact

- `e2e/fixtures/aurelia-app/src/pages/`, `e2e/fixtures/aurelia1-app/src/pages/` and their routes
- Never `e2e/fixtures/aurelia-app/package.json`
- Bytes: 0 in the hook files.
