## Why
The user gave the profiler of the Svelte DevTools as a reference. Compared with it, our Ranked view has no view over the whole recording, sorts by a number it does not show (own plus update time, while the column prints only own time), and its headers do not sort. Feature: Profiler, round 94 item 13. Depends on: `small-ui-round-94`.

## What Changes
- An entry "All activities" above the activity list, with Ranked over the whole recording.
- Columns Instances, Start, Updates, Average, Own time, Total with a small bar, Waiting, Requests; every header sorts.
- "By component | By instance" instead of "Group by component".
- A detail with the key numbers and the share of all time.

Aurelia 1: the same; its updates exist since "Aurelia 1 updates".

## Capabilities
### Modified Capabilities
- `profiler-tab-ui`.

## Impact
`src/shared/profile.ts` (`rank`), `profiler-tab.*`. 0 hook bytes, no new collector.
