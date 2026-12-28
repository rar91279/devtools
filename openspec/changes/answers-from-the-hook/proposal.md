## Why

Feature R100/17 (group 7, review point 12 and a decision of the user, M). Depends on R100/16 (room).

A red row has an empty Component cell although the wrapper of the handler knows the component. The first update has no old value. On Aurelia 1 an update does not name the child.

## What Changes

- 1. An error thrown in an event handler names its component, in Problems and Timeline.
- 2. The first update has its old value: `basket.quantity in text: 3 → 1`. No getter of the app runs for it.
- 3. Aurelia 1 names the child: `value in counter-badge.count: 1`.
- In this order, each measured before the next is started. What does not fit goes to the backlog.

**Aurelia 1:** 1 and 2 the same, 3 is for Aurelia 1.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `error-recording`: An error of a handler names its component
- `component-update-highlighting`: Values of recent updates; Describe recent updates

## Impact

- `src/hook/timeline.ts`, `errors.ts`, `install.ts`, `updates.ts`, `v1-bindings.ts`
- Bytes: measured in scratch builds, only built, never run: 1 is +81, 2 is +29. 3 is not measured.
