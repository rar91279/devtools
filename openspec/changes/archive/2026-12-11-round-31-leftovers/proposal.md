## Why

The round 31 QA passed once its one blocking defect (a Console error link opened through an HTML page fetched in place of a script) was fixed in `af6f2d7d`, but left two open points. Timeline recording read 10% (Aurelia 2) and 10-18% (Aurelia 1) above round 30, at the 15% bar on Aurelia 1; the round 30 number came from an older build measured at another time, so the comparison is rough and needs one interleaved same-hour A/B before anything is changed. And the QA did not check every doc for contradictions with the six round 31 features.

Roadmap feature id: `round-31-leftovers` (roadmap "Next: round 32", item 0). Dependencies: none; built first.

## What Changes

- (a) One interleaved A/B of the page recording cost (idle and Timeline recording) between the hook of `8cc1a3a6` (the round 30 QA build) and the hook of the round 32 start, on both fixtures. If Timeline recording is more than 15% slower and slower in most pairs, the duration timing in `eventWrapper` and the navigation timing is made cheaper, test-first; else the numbers are recorded and the point is closed.
- (b) The user guide, the Antora pages and the round 31 specs are checked against each other for the six round 31 features; whatever disagrees is fixed.

Aurelia 1: (a) measures both fixtures; a code change in (a) touches `timeline.ts` and `v1-timeline.ts` and runs the Aurelia 1 specs three times. (b) covers the Aurelia 1 notes of the round 31 features.

## Capabilities

### New Capabilities
None.

### Modified Capabilities
- `timeline-recording`: ADDED "Duration timing cost" (the bar the A/B checks; the timing reads the clock only for a pushed row).

## Impact

Measurement only unless (a) crosses the bar: then `src/hook/timeline.ts` (`eventWrapper`, `spanNavigation`), `src/hook/v1-timeline.ts`, their unit tests and the timeline e2e on both fixtures. (b) `docs/user-guide.md`, `docs/antora/modules/ROOT/pages/*.adoc`, `openspec/specs/*` where a contradiction is found. No permission, dependency or pre-hook byte; no UI change.
