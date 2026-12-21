## Why

Round 84 Resources small findings of `docs/team/tab-review-2026-12-21.md` that are still open at HEAD: 3.20 (the On page column repeats "rendered" / "not rendered" on every row), 3.24 (converters and behaviors have no use count in the detail header), 3.26 (the filter does not point at the list it filters). Already built: 3.19, 3.21, 3.22, 3.23, 3.25 (round 81). True at HEAD: 3.27 (`tc` and `local` already sit next to the name; the count badge is pushed right by `margin-left: auto`, `resources-tab.css:65-71`).

## What Changes

- On page column: the number only ("3"), nothing for 0; the unit moves into the column header's title ("Rendered now, or bindings that use it now"). The row's accessible text keeps the words ("3 rendered", "not rendered", "used 2 times").
- Detail header summary for value converters and binding behaviors: "value converter · used 1 time", "binding behavior · not used", as elements already read "custom element · 2 rendered".
- The filter field gets `aria-controls` pointing at the resource tree.

## Capabilities

### Modified Capabilities
- `resources-tab`: number-only On page column; use count in the converter and behavior summary; filter `aria-controls`.

## Impact

`src/panel/tabs/resources-tab.ts|html|css`, unit specs, the Resources e2e that reads "rendered" in the tree. 0 hook bytes. Aurelia 1 and 2.
