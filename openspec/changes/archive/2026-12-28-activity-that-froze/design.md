## Context

The hook ends an unfinished row at `stoppedAt` (`snapshotSpan`, `src/hook/profiler.ts`) and gives it `waiting` when its call had returned. The activity ends at its last finished work, therefore the two times.

Contracts: `architecture.md` section 4. New in `types.ts`: nothing.

## Verify first

1. `end === stoppedAt` marks an unfinished row in the snapshot, so no hook byte is needed. Check rows of requests and navigations too.
2. Whether agents and Compare use the end of the activity (`duration(activity)`); they must get the same number.

## Decisions

- Correct the end where a profile is read, once, so list, rows, Compare, agents and saved files agree.
- Working time is the union of rows without their waiting.
- Text only for a row that waited, not for one that was running when the limit was reached.

## Risks

- Saved profiles of older builds: `stoppedAt` exists since version 3; without it nothing is claimed.
- A new activity per click while an old one waits stays out (hook room).
