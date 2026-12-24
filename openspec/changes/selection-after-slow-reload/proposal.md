## Why
With SLOW=4, 1 of about 31 runs on Aurelia 1 lost the selected `user-card` after a reload; alone it passed 20 of 20. Feature: round 94 leftovers, round 95 item 7. Depends on: nothing.

## What Changes
- Find the cause, prove it with a unit test, then fix it. Without a proven cause nothing changes.

Seen on Aurelia 1; the code is shared by both versions.

## Capabilities
### Modified Capabilities
- `component-tree-ui`.

## Impact
`src/panel/tabs/components-tab.ts`, perhaps `devtools-shell.ts`. 0 hook bytes.
