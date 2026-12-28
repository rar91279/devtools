## Why

Feature R100/15 (group 6, backlog, QA of round 99, S). Depends on nothing.

Small faults the QA of round 99 left: a frozen value offers actions that always fail, three looks differ from their neighbours, and a browser test failed once on GitHub.

## What Changes

- No `Edit value` and `Delete` on a frozen value.
- Rows of the Columns menu are as high as in other menus (24.2 px).
- 4 px at the sides of the Router's address bar.
- In Components, Router and Store the scrollbar stands only beside the rows.
- The cause of the flaky `messaging-panel.spec.ts:68`, or what is proven about it.

**Aurelia 1:** the same.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `component-live-state`: Frozen values offer no change
- `property-watch-and-break`: Snapshot watch fields
- `ui-theme`: Scrollbar beside the rows only; Same height and air for menus and bars

## Impact

- `src/hook/property-watch.ts`, `src/shared/types.ts`, `observe-text.ts`, `src/sidebar/components/property-list.ts`, `src/panel/column-menu.css`, `router-tab.css`, `store-tab.html|css|ts`, `src/sidebar/styles/component-tree.css`, `src/panel/tabs/messaging-tab.*`
- Bytes: `hook.js` +8 for the frozen value (measured alone and together with R100/13: 259,983). The roadmap expected none.
