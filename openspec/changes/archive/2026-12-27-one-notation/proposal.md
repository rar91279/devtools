## Why
The same thing is written in several ways: `(2)` and `(2 times)`, `300.4 ms` and `300 ms`, `2025` and `2,025`, two sizes of MB. Feature: round 98 item 4, audit group 9. Depends on: `updates-method-and-result` (the direction of an update).

## What Changes
- One set of small functions in `src/shared` for counts, durations, large numbers, percent and sizes; the copies go.
- One word each for a container, a component and a slot.

## Capabilities
### Modified Capabilities
- `problems-tab`, `devtools-panel`.

## Impact
`src/shared/` (one module for numbers), `problems-tab.*`, `timeline-tab.ts`, `profiler-tab.ts`, `profiler-waterfall.ts`, `memory-tab.ts`, `creation-flame.ts`, `store-tab.ts`, `messaging-tab.ts`, `services-tab.*`, `inspector-view.html`, `src/shared/profile.ts`, `src/shared/problems.ts`; their pages of the guide.
