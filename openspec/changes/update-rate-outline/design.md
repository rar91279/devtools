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
| v2 500 flash frames | 130.5, 127.6 ms | |
| v1 500 flash frames | 81.5, 79.4 ms | |
| `sort:updates` on 1,000 rows | 4.7, 4.4, 4.4 ms | |

## Findings
