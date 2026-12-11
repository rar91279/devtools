## Why

To find the slow click among hundreds of Timeline events the user scrolls and opens rows one by one; Chrome's own panels filter by duration. Timeline rows carry no duration today: `TimelineRow.duration` is in the contract, but no hook code sets it. Closes backlog #68.

Roadmap feature id: `timeline-duration-filter` (roadmap "Next: round 31", item 1). Dependencies: `round-30-leftovers` (f) first (the hook build the measurement runs on).

## What Changes

- While the Timeline records, an event row carries the handler's duration and a router navigation end row the time from start to end.
- The row shows the duration muted after its title ("12.4 ms").
- The Timeline filter accepts a duration token `>N`, `>Nms` or `>=N` anywhere in its text; rows below the threshold and rows without a duration are hidden; the rest of the text filters as today; a malformed token is plain text.
- Aurelia 1 and Aurelia 2 alike (the v1 event rows use the same wrapper; v1 navigations go through `v1-timeline.ts`).

## Capabilities

### New Capabilities
None.

### Modified Capabilities
- `timeline-recording`: ADDED "Durations on event and navigation rows".
- `timeline-tab-ui`: ADDED "Duration threshold in the filter", "Row duration text".

## Impact

`src/hook/timeline.ts` (`eventWrapper`, `spanNavigation`), `src/hook/v1-timeline.ts`, `src/panel/tabs/timeline-tab.ts|html` (`toItem`, `visibleItems`, the incremental paths), unit tests, e2e on both fixtures, guide Timeline, Antora `timeline.adoc`. A recording-path change (one clock read per handled event while the Timeline records): measured. No permission, dependency or pre-hook byte.
