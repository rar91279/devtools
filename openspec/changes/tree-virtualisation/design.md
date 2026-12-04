# Design

## Context

- `TreeView.rows` (getter) walks the whole `nodes` tree and returns every row, with `hidden: true` for rows the filter hides. The template repeats over `rows` keyed by id, so the DOM holds every row.
- Rows have a fixed height: `.tree-node { height: var(--row) }`. `--row` changes with the font size setting (round 3 F14), so the height is a runtime value, not a constant.
- The scroll container differs per surface: in the sidebar it is `.tree-body` (`max-height: 240px; overflow-y: auto`); in the panel `.tree-pane .tree-body` has `max-height: none` and the split-pane slot (`overflow: auto`) scrolls, with the breadcrumb and notices above the tree.
- `<tree-view>` is shared by Components, Router, Services, Messaging and the inspector's Reactivity section. Only Components reaches large sizes, but every user gets the same behaviour.
- Callers scroll rows into view through `treeView.rowElement(id)?.scrollIntoView({ block: 'nearest' })` (`components-tab.ts:475`, `router-tab.ts:557`, `router-tab.ts:714`) and `hoverIdChanged`.
- Data flow is unchanged: hook `getComponentTreeV2()` -> debug host -> `ComponentsTab.items` -> `withoutRows` (tree settings) -> `<tree-view nodes>`.

## Goals / Non-Goals

**Goals:** constant DOM size for large trees, the same keyboard, ARIA, filter, Find stepping and selection behaviour as today, no visible change for trees of 300 rows or fewer.

**Non-Goals:** other long lists, variable row heights, lazy children from the hook, horizontal virtualisation, a faster hook snapshot.

## Decisions

**D1 Threshold.** `VIRTUAL_MIN_ROWS = 300` visible rows (after the filter). At or below it the template renders every visible row and no spacers. Existing unit and e2e tests run below the threshold and stay valid. Alternative rejected: always virtualise; it would change every e2e that finds an off-screen row by role and name.

**D2 Window.** In virtual mode the repeat iterates `windowRows`, a slice of the visible rows from `first - 20` to `last + 20`, where `first`/`last` come from the scroller's `scrollTop`, the tree body's offset inside the scroller, the viewport height and the measured row height. One spacer `div.tree-spacer` (`aria-hidden="true"`, `role="none"`) carries the full height, and the rendered rows sit in `div.tree-window` (`role="none"`), absolutely positioned at `start × rowHeight`. As built: two spacers updated by separate bindings let Chrome clamp `scrollTop` when a layout ran between their updates (End landed near the top), so the scroll height must never depend on the window. The tree body also has `overflow-anchor: none`, since scroll anchoring undid `scrollTop` when the window changed, and `focusRow` focuses with `preventScroll` in virtual mode because the window offset may apply a task after the row renders. Filter-hidden rows are not part of the slice.

**D3 Row height.** Measured from the first rendered row's `offsetHeight` on every window update. Until measured, `--row` is read from computed style. Shipped without the `ResizeObserver` on a row: a font-size change applies on the next scroll (backlog).

**D4 Scroll container.** On `attached`, walk from the tree body up to the first element whose computed `overflow-y` is `auto` or `scroll` (the tree body itself in the sidebar). Listen to its `scroll` (passive) and coalesce updates to one per animation frame; observe its size with `ResizeObserver`. Remove both in `detaching`.

**D5 No re-walk on scroll.** The flat list of rows is cached in a field and rebuilt only when `nodes`, `filter`, `regex` or `collapsed` change. Scrolling only changes `windowStart`/`windowEnd`. A unit test counts tree walks while scrolling (must be 0). This replaces the `rows` getter with an explicit recompute, because a getter that reads the scroll state would re-walk the tree on every scroll frame.

**D6 Scroll to a row.** `scrollToRow(id, block: 'nearest' | 'center' = 'nearest')` computes the row's offset from its index in the visible rows, sets the scroller's `scrollTop` when the row is outside the viewport, updates the window synchronously and returns once the row is rendered. `focusRow` calls it before focusing; `hoverIdChanged`, `reveal` and the tab callers use it instead of `rowElement(id)?.scrollIntoView`. `rowElement` stays for tests.

**D7 Tab stop.** When the tabbable row (focused, else selected, else first) is not in the window, `.tree-body` gets `tabindex="0"`; its `focus` handler calls `scrollToRow(tabbableId)` and moves focus to the row. When the row is in the window the body has no tabindex, as today. Exactly one element in the tree is tabbable in both modes.

**D8 ARIA.** Rows already carry `aria-level`, `aria-setsize` and `aria-posinset`, which is what screen readers need when rows are not all in the DOM. `aria-busy` is unchanged. No `aria-activedescendant`.

**D9 Keyboard.** Arrow keys, Home, End, `*` and type-ahead already work on the visible-row data and end in `focusRow`, which now scrolls first. End on a 3,000-row tree scrolls to the bottom and focuses the last row.

**D10 Settings and filter.** Tree settings remove rows before the tree (round 3); the filter removes rows from the visible list. Both reduce the row count and can switch between plain and virtual mode; the scroll position is clamped to the new height on that switch.

## Data flow

Page hook: unchanged (`getComponentTreeV2`). Debug host: unchanged. UI: `components-tab` -> `<tree-view nodes>` -> cached flat rows -> window slice -> DOM.

## Aurelia 1 vs 2

UI only; the v1 tree from the controller walk (round 2) uses the same component.

## Performance budget

| Item | Budget | Check |
|---|---|---|
| DOM rows in virtual mode | ≤ viewport rows + 40 (≤ 120 at 1080p) | e2e counts `[role=treeitem]` with `?many=1000` |
| Snapshot received to rows painted, 1,000 components | ≤ 100 ms (CI bound ≤ 300 ms) | e2e timing around a Refresh |
| Scroll frame | no tree walk; window update ≤ 4 ms | unit walk counter; manual Performance recording |
| Trees ≤ 300 rows | unchanged DOM and behaviour | existing specs green |

## Risks / Trade-offs

- [Variable height rows from a long badge list wrapping] -> rows already use `white-space: nowrap` and a fixed height; a unit test asserts the window math with a measured height, not a constant.
- [Playwright locators for off-screen rows in large trees] -> only the new spec uses large trees, and it scrolls through `Home`/`End`/Find instead of locating far rows.
- [Scroll jumps when a snapshot replaces nodes] -> keep `scrollTop`, clamp to the new height, keep the focused id (existing survivor logic).
- [Focus lost when the focused row leaves the window by scrolling] -> DOM focus moves to the body only if the row is removed while focused; the body hands it back on the next key.

## Open Questions

None.
