# Design

## Context

HEAD `44e6b4e` (names binding, lines not). `tree-view.ts`: `VIRTUAL_MIN_ROWS` 300, `OVERSCAN` 20, `rowHeight` from `--row` then `measureRow()` (offsetHeight of a rendered `.tree-node`, re-read on each window update; a `shortcut:` comment names the font-change lag), `range` from `scrollTop` and `clientHeight`, one spacer, `scrollToRow(id)`, one-tab-stop rule for a virtual tree. `timeline-tab.html`: `role=listbox` `.timeline-rows`, `repeat.for="item of visibleItems"`, sticky `.timeline-header`; `.timeline-row` has `height: var(--row)` and a 1px bottom border; rows are one line and the short/long time swap is a container query with the same height. `timeline-tab.ts`: `atTop`, `scrollToTop`, `focusRow(id)`, keyboard `moves`, `tabStopId`, `newCount`/`jumpToNewest`.

## Decisions

**D1 Window.** `windowItems` (template) = `visibleItems.slice(range.start, range.end)` when `visibleItems.length > 300`, else `visibleItems`. `range` follows `tree-view`'s arithmetic (start = floor(top / h) − 20, end = ceil((top + clientHeight) / h) + 20, clamped), with `top` measured below the sticky header. Spacer: one `aria-hidden` element with the full height; rows positioned by a top offset, as in `tree-view`. `repeat.for="item of windowItems; key: id"`. Scroll events update `range` once per animation frame.

**D2 Shared arithmetic only if unchanged.** If `tree-view`'s window code can serve both callers without new parameters, it moves to `src/sidebar/virtual-window.ts` (a pure function `windowOf(count, top, height, rowHeight)`) and both import it; otherwise the Timeline copies the ~20 lines and the build notes say why.

**D3 Reaching rows.** `scrollToItem(id)` sets `scrollTop` so the row is in the window, then focuses after the window updates. Keyboard moves, `select` from another tab, the tab stop's focus handler and `jumpToNewest` use it. If the tab stop row is outside the window, the listbox itself takes the tab stop and forwards focus, as the virtual tree does.

**D4 ARIA.** Each rendered option has `aria-setsize` = `visibleItems.length` and `aria-posinset` = index + 1.

**D5 Re-measure.** A `ResizeObserver` on the first rendered row (Timeline and tree view) updates `rowHeight` when it changes; this replaces the tree view's `shortcut:` comment. A unit test pins `.timeline-row` to `height: var(--row)`.

## Measurement

Before and after (RC1 QA method where timed): (M1) append cost with 5000 rows buffered: time from a stream batch to the rendered row (median of 7); (M2) panel heap in a 10-minute soak with Timeline recording; (M3) `.timeline-row` elements with 3000 rows; (M4) Timeline filter typing time with 5000 rows.

## Risks

- E2E that read off-screen rows need a scroll or the filter: the first task lists them.
- Row height must stay fixed: D5's test and the one-line row rule.

## Build notes

- D2: the arithmetic is shared. `src/sidebar/virtual-window.ts` holds `VIRTUAL_MIN_ROWS`, `OVERSCAN` and `windowOf(count, top, height, rowHeight)`; the tree view and the Timeline both import it with no new parameters.
- D1: no `key:` on the repeat. A repeated warning comes back as a new item with the same row id, and a keyed repeat would keep showing its old count (the same finding as `list-render-cost` D3). The plain repeat matches by object, and the window slices the same objects, so scrolling reuses the views. The window is the `@computed` getter `rendered` over `visibleItems`, `viewTop`, `viewHeight` and `rowHeight`; `viewTop` is the list's `scrollTop` minus the sticky header's `offsetHeight`.
- Beyond the design: the browser's scroll anchoring does not hold a windowed list in place when rows arrive above the view (seen in the e2e: the shown rows moved down by the 10 new ones). `keepPlace` moves the list down by the visible rows added above, in a task after the spacer has grown, and `.timeline-rows.virtual` sets `overflow-anchor: none`. A list of 300 rows or fewer keeps the browser's anchoring as before.
- D5: the tree view and the Timeline observe their row window with the `ResizeObserver` they already use for the viewport; the window update reads the first rendered row's `offsetHeight`. The tree view's `shortcut:` comment is gone.
