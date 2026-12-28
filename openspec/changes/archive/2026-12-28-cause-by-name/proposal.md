## Why

Feature R99/22 (group 9, review points 9 and 10, L). Depends on R99/17 (lines in Updates) and comes after group 8, which has the first claim on the bytes.

Updates says `click → apply()` below a component that has no `apply()`. Store and Messaging know the click only while the Timeline records; otherwise they say "a template binding or other framework code" and ask to repeat. Today one click has three names in three tabs.

## What Changes

- Updates: `click → voucher-box.apply()`. When it is the selected component itself, `click → increment()` as today. The name selects the component; Sources and Editor show on hover as on a getter.
- Store and Messaging: `click → dispatch removeLine in basket` for a dispatch in a template, else `click → voucher-box.apply()`, also without a recording. It replaces both sentences.
- The same words in all three tabs.

**Aurelia 1:** same.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `component-inspector`: Updates by cause
- `component-update-highlighting`: Event and time of a cause; Causes without a recording
- `store-tab`: Action causes, Dispatched by framework code, The click behind an action without a recording
- `messaging-tab`: Message causes

## Impact

- `src/hook/timeline.ts` (`createCauses`, `note`, `followCause`, `eventWrapper`), `install.ts` (causes of store and messages), `src/shared/types.ts`
- `inspector-view.html`, `store-tab.html`, `messaging-tab.html`, `src/shared/origin-note.ts`
- Bytes: scratch build: point 9 alone +93, both on top of group 8 +127 in hook.js. Following every event always costs 1 byte more; its time is not measured.
