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
