## Why

Feature R99/7 (group 2, audit 4 and 5, S). Depends on no other change of this round.

The Sources pane reacts to `?` and Alt+P although it has neither settings nor a picker button; after `?` Alt+P is dead. In the Waterfall and the creation graph the arrows and Space probably scroll the pane too, and Esc in the empty address field of the Router probably toggles the drawer of DevTools.

## What Changes

- The Sources pane ignores `?` and Alt+P.
- A key that the Waterfall, the creation graph or the "More tabs" menu uses does nothing else.
- Esc in the empty Navigate field stays in the panel.

**Aurelia 1:** same.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `sources-sidebar`: No keys for what the pane lacks
- `devtools-panel`: A used key does nothing else

## Impact

- `src/sidebar/devtools-shell.ts` (`onShortcut`), `src/sources/`, `profiler-waterfall.ts`, `creation-flame.ts`, `tab-bar.ts`, `router-tab.ts`
- Bytes: 0 in the hook files.
