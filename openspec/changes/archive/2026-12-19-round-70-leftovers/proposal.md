## Why

Round 70 QA's ponytail review left two small visual jumps (backlog "Round 71", group B): the Profiler's stacked activity list renders 160 px high before the split has measured itself and then drops to its 60 px start, and the Services Registration section blinks for a name held by several containers while the "Registered in" list loads.

Feature id: `round-70-leftovers` (round 71 group B). Dependencies: `polish-round-70` (archived). 0 hook bytes.

## What Changes

- `split-pane`: before the first size is known (width 0), the start size is the stacked start when the split has one, else its minimum, so the Profiler list starts at 60 px instead of 160 px and does not jump.
- Services: the Registration section's "key kind only" rule (no section, key kind in the header) decides from the containers that hold the name, which are known when the row is selected, not from the still-loading "Registered in" list; a name held by several containers shows the section from the first frame.

## Capabilities

### Modified Capabilities
- `split-pane`: start size before the first measure.
- `services-tab`: key-kind-only rule for names in several containers.

## Impact

- `src/sidebar/components/split-pane.ts`, `src/panel/tabs/services-tab.ts`; `tests/split-pane.spec.ts`, `tests/services-tab.spec.ts`.
- No docs text change (the guide describes the end state, which stays); no screenshot change.
