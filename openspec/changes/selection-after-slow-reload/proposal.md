## Why
With SLOW=4, 1 of about 31 runs on Aurelia 1 lost the selected `user-card` after a reload; alone it passed 20 of 20. Feature: round 94 leftovers, round 95 item 7. Depends on: nothing.

## What Changes
- After a reload the tab looks for the component selected last, also when it was picked in Elements. Before, it could look for the row selected earlier.
- *Measure startup* measures that component too.
- The two suspected causes did not cause the failed run and are not changed (see design).

Seen on Aurelia 1; the code is shared by both versions.

## Capabilities
### Modified Capabilities
- `component-tree-ui`.

## Impact
`src/panel/tabs/components-tab.ts`. 0 hook bytes.
