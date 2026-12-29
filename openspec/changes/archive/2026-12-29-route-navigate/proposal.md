## Why

Feature R100/12 (group 4, decision of the user, S). Depends on nothing.

`Use in Navigate` only fills a field; for a route without parameters there is nothing left to type.

## What Changes

- A route without parameters has the button `Navigate`, which goes there at once.
- With parameters the button is `Use in Navigate` and fills the field as today.
- Double-click and Alt+Enter keep filling the field.

**Aurelia 1:** the same.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `panel-router-tab`: Use in Navigate; Navigate goes at once; Single click only selects a route

## Impact

- `src/panel/tabs/router-tab.ts|html`
- Bytes: 0 in the hook files.
