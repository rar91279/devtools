## Why

Feature R99/16 (group 6, review point 7 and the decision on Ctrl+K of 2026-12-28, M). Depends on no other change of this round.

Template controllers are as loud as components in the tree. One match in Find component still needs an Enter. Ctrl+K opens with a list full of link attributes, cannot start a recording and says "No commands match" for a service.

## What Changes

- The names `if`, `repeat`, `promise`, `then`, `au-slot` and so on have the grey of their condition.
- Find component selects the only match when nothing is selected; the focus stays in the field.
- Ctrl+K leaves out the link attributes of the router while its field is empty.
- Ctrl+K offers `Record a profile` and `Record the Timeline`, and services once something is typed.

**Aurelia 1:** same; the link attributes are `route-href`.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `component-tree-ui`: Template controllers are quiet; The only match is selected
- `devtools-panel`: Entries that need a typed word; Command palette; Command palette shortcut listed

## Impact

- `tree-view.html`, `styles/component-tree.css`, `components-tab.ts`, `command-palette.ts|html`, `panel-app.ts` (`buildPaletteEntries`)
- Bytes: 0 in the hook files.
