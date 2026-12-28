## Why

Feature R99/15 (group 6, review point 6, M). Build after R99/11 (same tab).

A Timeline row says `click → increment()`, but its buttons lead to the element the user has just clicked. The guide already promises an Editor button there.

## What Changes

- Sources and Editor (Alt+O, Alt+Shift+O) in the detail of an event whose handler is a plain call of a method of its component.

**Aurelia 1:** same.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `timeline-tab-ui`: From an event to its handler

## Impact

- `timeline-tab.ts|html`, `src/shared/profile.ts` (`calledMethod`)
- Bytes: 0 in the hook files.
