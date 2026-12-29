## Why

Feature R102/4 (group 2, M). Depends on 1.

The leak check reports Aurelia 1 components that Aurelia keeps on purpose. Proven with the real packages of the fixture: a layout with `view-cache` with its page, the rows of a `repeat` with `view-cache`, and the default content of a `<slot>` that hands its content on, in a hidden cached `if`.

## What Changes

- The three count as kept for reuse.
- A component that left a listener, an interval or a subscription behind is still reported when only a view cache holds it.
- A planted leak is still found.

**Aurelia 1:** only for Aurelia 1.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `leak-check`: Aurelia 1 view caches are no leaks

## Impact

- `src/hook/leaks.ts`, `src/hook/tree.ts`, tests; `src/shared/leak-text.ts` only if the sentence about kept components is wrong for them
- Bytes, measured: `hook.js` +251 (layout and slot 133, `repeat` 118)
