# Design

## Context

HEAD `8cc1a3a6` (names binding, lines not). `updates.ts`: `LIFETIME` 600 ms, `MAX_BOXES` 50 with its `shortcut:` (:35), the overlay CSS (:43-53, `.box` 2px solid `ACCENT`), `drawBox(id, component, rect, count)` (:183-202) sets `className = 'box'` and the "×N" label. The count passed is the component's updates coalesced into the box. `components-tab.ts`: `QUALIFIERS` (:114-131, `is:updated` :119 reads the update badge), `parseTreeQuery` (:134), `rowFilterOf` (:149), `toTreeItems` (:106), unknown-filter text (:754). `tree-view.ts` `flatten` builds rows with levels; filtering shows matches with their ancestors.

## Decisions

**D1 Strength.** `drawBox` picks the class from `count`: `box` (1-2), `box hot` (3-9), `box hotter` (10+). CSS: `.hot { border-width: 3px }`, `.hotter { border-width: 4px; background: <ACCENT at 12% alpha> }`. Forced colours keep `Highlight` for the border and drop the fill. Reduced motion unchanged. Thresholds are constants next to `LIFETIME`. The `shortcut:` keeps the box cap and drops the tint wording.

**D2 Qualifier.** `sort:updates` is a qualifier that does not filter by itself; `parseTreeQuery` sets `sort: 'updates'`. With it, the Components tab hands the tree a flat item list: every row that passes the other words and qualifiers and has an update count, ordered by count (ties by tree order), each at level 0. Rows without a count are left out (a "most updated" list of rows that never updated says nothing). The list is built once per search or count change in the same getter that builds the tree items, not per render. Selection, Reveal and the inspector work as on any row.

**D3 Words.** The unknown-filter text lists `sort:updates`; the guide's search table gains it.

ASK USER defaults: the rate shows as outline strength in the one accent colour; "most updated" is the `sort:updates` qualifier, not a button.

## Measurement

Recording cost with Track updates on (RC1 method, 500 counter clicks, median of 7, two runs, both fixtures, against `profiler-binding-detail`'s last commit the same hour). Components filter time for `sort:updates` on `?many=1000` with counts on 1,000 rows (median of 7, three runs).

## Results

Headless, the same hour; base = `833371bd`. Flash cost: the `MEASURE=1` case in `e2e/tests/update-highlighting.spec.ts` clicks the counter 500 times with Track updates on and runs each click's flash frame by hand (the page's `requestAnimationFrame` captured), summing only the frame time; median of 7, two runs. Filter: the `SEARCH_COST_MEASURE=1` case "sort:updates with counts on every row" in `e2e/tests/search-cost-devtools.spec.ts` (real DevTools, `?many=1000`, counts on all rows), search up to layout, median of 7, three runs; on the base `sort:updates` is plain text that matches nothing.

| | Base | After |
| --- | --- | --- |
| v2 500 flash frames | 130.5, 127.6 ms | 126.0, 127.3 ms |
| v1 500 flash frames | 81.5, 79.4 ms | 84.8, 82.2 ms |
| `sort:updates` on 1,000 rows (2,044 tree rows) | 4.7, 4.4, 4.4 ms (matches nothing) | 13.9, 12.7, 11.2 ms (lists 2,044 rows) |
| `is:updated` on the same rows | 5.0, 4.9, 6.6 ms | 5.0, 4.3, 4.2 ms |

The flash cost is unchanged within noise: the strength is one map add per update and one lookup per drawn box. The first `sort:updates` build measured 37-41 ms, of which 17-24 ms was the `shownItems` getter walking the tree through Aurelia's observation proxies (the same walk on the raw objects took 4 ms). `items` and `updateCounts` are always replaced, never mutated, so `shownItems` walks them through `ProxyObservable.unwrap` (it still subscribes to the two fields): the getter takes 0.5 ms and the rest is the tree-view rebuilding its rows for a new list. `@nowrap` on the fields was tried first and dropped: it stops the getter from observing the fields at all, so the tree never re-rendered. The order is its own boolean field (`sortByUpdates`), so a search that does not change it does not rebuild the shown rows; `is:updated` stays where it was. `hook.js` 227 780 to 228 080 bytes; `prehook.js` unchanged (3.75 kB).

## Findings

- D1 deviation (user's test, `833371bd`): the strength follows the updates since the box appeared, not the lifetime total the label shows. A box that is redrawn before it expires keeps adding; after it has gone a new box starts from the updates of its frame. So a component updated 12 times long ago and 5 times now shows `box hot` with `×17`. `getUpdateFlashes()` reports each box's class (`className`) so the e2e can read it from the closed shadow root.
- D2: with only `sort:updates` the tree has no text or qualifier filter, so the tab passes a row test that accepts every row; the flat rows count as matches ("1 of N", Enter steps through them) and "No components match" shows only when no row has a count. `sort:name` and other `sort:` words are unknown filters.
- Aurelia 1 batches writes of clicks made in one task into one update, so the hot-flash e2e clicks once per task on both fixtures.
