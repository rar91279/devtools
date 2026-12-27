## Why

Feature R99/14 (group 6, review point 5, M). Build after R99/7 and R99/9 (same field and shortcut table).

Router opens on the page you landed on, as if all were well. History says "by a guard" but not by which. Check match is a button that compares a text with routes that stand right below.

## What Changes

- One line under the Navigate field after a navigation that was redirected, cancelled or failed: `/invoices redirected to orders by canLoad of invoice-list`. It links to its History row and goes with the next normal navigation.
- The guard is named only for a redirect, and only when exactly one `canLoad` of that route and its parents exists.
- The route check runs while you type and shows its sentence under the field. The button Check match and Shift+Enter go.

**Aurelia 1:** same line; the guard is `canActivate`. Named only when the same rule holds.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `panel-router-tab`: Routes says how the last navigation ended; A guard is named only when it is sure; Check match; Nested Check match result; Check match on an Aurelia 2 child route

## Impact

- `router-tab.ts|html`, `src/shared/cancel-text.ts`, `src/shared/shortcuts.ts`
- Bytes: 0 in the hook files.
