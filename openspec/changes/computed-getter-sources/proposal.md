## Why

Feature R102/5 (group 2, S). Depends on 1.

*Sources* and *Editor* of an Aurelia 2 getter with `@computed` fail while nothing has observed the getter, and lead to Aurelia's own wrapper afterwards. Proven with the real `@aurelia/runtime`: the hook calls `getObserver()` without its arguments, which throws.

## What Changes

- *Sources* and *Editor* open the getter of the app, observed or not.
- Nothing is observed for it and no getter runs.

**Aurelia 1:** not affected: Aurelia 1 has no such decorator. `@computedFrom` works.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `component-inspector`: Computed rows open their source

## Impact

- `src/hook/reactivity.ts` and its tests
- Bytes, measured: `hook.js` about +80
