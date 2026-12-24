## Why
"Log changes to console" and "Pause when it changes" end with every page reload, just when one wants to see how a value gets its first changes. Research item P11, authorized. Feature: property watch. Depends on: nothing.

## What Changes
- After a reload on the same origin the watches are set again on the component with the same path of names. A component that is gone drops its watch without a message.
- A restored pause shows on its row, as a new one does.
- All watches end when DevTools closes or the page goes to another origin.

Aurelia 1: same.

## Capabilities
### Modified Capabilities
- `property-watch-and-break`: watches are restored after a reload.

## Impact
`src/devtools/watch-keeper.ts` (new), `src/devtools/devtools.ts`, `sidebar-debug-host.ts`, `inspector-view.ts`, `src/panel/tabs/selection-path.ts` (moved to `src/shared/`), `devtools-shell.ts`. 0 hook bytes planned; at most 300 if a call is missing.
