## Why

Feature R99/4 (group 1, review point 4, S). Build after R99/1 (same file).

After Stop, a timer that waited 987 ms is selected, not the click that blocked the page for 301 ms. The same activity says 987 ms in the list and 1,601 ms in its rows.

## What Changes

- Stop selects the activity with the longest working time. Waiting decides only between equals.
- In that activity the longest row is selected, not the first.
- An activity ends where its last row ends.
- `still waiting at Stop` in the detail and the tooltip of an unfinished row.

**Aurelia 1:** same.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `profiler-tab-ui`: Stop selects what blocked the page

## Impact

- `src/shared/profile.ts` (`longestActivity`), `src/panel/tabs/profiler-tab.ts`, `profiler-waterfall.ts`
- Bytes: 0 in the hook files.
