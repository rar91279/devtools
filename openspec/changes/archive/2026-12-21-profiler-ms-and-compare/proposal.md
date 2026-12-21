## Why

Round 83, user decision 2026-12-21: top finding 2.11 of `docs/team/tab-review-2026-12-21.md`. Half the Profiler rows read "0.0 ms", which looks like "took nothing" or "not measured", and Compare paints a +0.1 ms jitter red as if it were a regression. Noise pass NP4 (`docs/team/backlog.md` "Round 83").

## What Changes

- A time above 0 that rounds to 0.0 reads "<0.1 ms" everywhere the Profiler prints milliseconds with one decimal (Waterfall rows and names, Ranked, detail lines, Compare Before/After). An exact 0 reads "0 ms".
- Compare colours a change (`diff-up`/`diff-down`) only when it is at least 1 ms and at least 10% of the Before time (a row with no Before: at least 1 ms). Smaller changes keep their text, uncoloured. Folding into "<n> unchanged" stays as it is (changes that round to 0.0).

## Capabilities

### Modified Capabilities
- `profiler-tab-ui`: small times and coloured changes.

## Impact

`src/shared/profile.ts` (`formatMs`), `src/panel/tabs/profiler-tab.ts` (`oneDecimal`, `side`, `comparisonItem`), unit specs. 0 hook bytes. Aurelia 1 and 2 alike. Profiler screenshots change in QA's one docs run.
