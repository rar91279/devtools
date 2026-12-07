## Why

Round 12 added Save and Load for profiles but no way to compare two of them, so "did my change make the route faster?" still means reading two waterfalls by eye. Backlog round-14 #1, round 15 draft item 3.

Roadmap feature id: `compare-profiles` (roadmap "Next: round 15", item 4; architecture §21 R15-4).
Dependencies: round 14 `slow-interactions` (profile snapshot with `interactions`), built.

## What Changes

- With a profile shown, "Compare…" loads a saved profile as "Before"; the shown profile is "After".
- A "Differences" table for the selected activity and a chosen activity of the file: Component, Step, Before, After, Change, largest change first, plus a "Slow interactions" row.
- "Close comparison" returns to the normal view. No page call.

Aurelia 1: the same; it compares whatever the profiles hold.

## Capabilities

### New Capabilities
None.

### Modified Capabilities
- `profiler-tab-ui`: ADDED "Compare with a saved profile", "Differences table", "Compared activity", "Close a comparison".

## Impact

New `src/panel/profile-compare.ts` and `tests/profile-compare.spec.ts`; `src/panel/tabs/profiler-tab.ts|html|css`; `tests/profiler-tab*.spec.ts`; `e2e/tests/profiler.spec.ts`. User guide "Profiler tab"; Antora `profiler.adoc`; a docs screenshot "profiler compare".
