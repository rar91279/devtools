## Context

Contracts: architecture section 4; all four parts are panel-side. `formatTimestamp` (`src/sidebar/format.ts`) and `formatMs` (`src/shared/profile.ts`) are the shared formatters. No new `types.ts` additions.

## Decisions

**D1 Duration header.** The Timeline list header gets "Duration" over the existing duration cell (same column width, right-aligned like the cell).

**D2 Filtered chip counts.** The chip counts are computed in the pass that already applies the text filter to the rows (one pass, no second walk over a 5000-row log): a row that passes the text filter adds to its layer's count whether its chip is on or off.

**D3 Store milliseconds.** Drop the `.slice(0, 10)` so the time is `HH:MM:SS.mmm` (the cache in `timeTexts` stays); the "Page reloaded at" divider keeps seconds. The time column min width grows by two characters.

**D4 One change detail.** The Timeline detail skips the `from` and `to` fields of a `change: 'watched'` detail when the payload has `oldValue`/`newValue`; the hook still sends them (the row title uses them, and older recordings loaded from a file keep working).

**D5 Profiler measure first.** For the fixture row QA or the reviewer saw (an activation of about 2 ms), log the value the list cell formats and the value the Selected row formats. If they are different quantities (total vs own, or span vs rounded parts), the Selected row labels the second one ("own 2.1 ms") or both use the same; if one is rounded twice, format once from the raw value with `formatMs`. Results record which.

## Risks

- D2 changes what a count means for users who read it as "rows of this kind recorded"; the chip title says "N shown with the current filter" when a filter is set.

## Results

- **D1:** the header reads "Duration" over the cell; the cell is now a fixed 64 px right-aligned column (it was `auto` and hidden when empty), so the header lines up and empty cells keep the column.
- **D2:** `visibleItems` does the one walk: a row that passes the text and duration filter adds to its layer's count, and only rows of chips that are on go into the list. The chips read those counts (a private field set in the same walk) and depend on `visibleItems`. A separate computed for the walk was tried and dropped: a computed read by another computed in the same turn returned its stale value (the long-list scroll test caught it). With a filter set, the chip title ends with "N shown with the current filter".
- **D3:** the time is the full `formatTimestamp` text; the Store time column is `flex: 0 0 auto`, so it widens by itself and needs no min width change. The reload divider keeps seconds.
- **D4:** `from` and `to` are dropped from the Event section only when the payload has `oldValue` and `newValue`; the row title still reads `from → to`.
- **D5, measured** on the v2 fixture (navigation to /about, then /users/1): the Waterfall list and the Selected row agree for every row (both format `duration(span)` once with `formatMs`). The difference is in Ranked: `about-page` Own time 0.6 ms against "own 0.4 ms" in the Selected row, `user-detail` 1.0 ms against 0.1 ms. They are different quantities: the Ranked own time sums the Aurelia time of every row of the component (template compile, render, hooks such as `loading()`), the Selected row showed the activation's own time. Fix: the Selected row of a Ranked row starts with the list's number labelled "own 0.6 ms in this activity", then the activation line. No rounding issue was found.
