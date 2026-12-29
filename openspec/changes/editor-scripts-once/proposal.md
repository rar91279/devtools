## Why

Feature R102/9 (group 4, S). Depends on nothing.

*Editor* on a component whose script has no source map reads all scripts of the page again at each click. The second look was built for the moment after a reload, but nothing remembers that it already led nowhere.

## What Changes

- After a second look that led to no file, the next click uses the kept scripts.
- A reload or a new script allows one more look.
- A Vite page after a reload is found with one click, as since round 101.

**Aurelia 1:** the same.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `component-source-navigation`: Code is looked for again after a reload

## Impact

- `src/sidebar/source-locator.ts` and its tests
- No hook bytes
