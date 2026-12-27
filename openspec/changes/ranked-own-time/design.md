## Context

`rankComponents` (`src/shared/profile.ts:288`) adds `duration(span)` of every `update` row. The guide promises "without child components" (`profiler.adoc:167`). The hook joins all updates of one component in one activity into one row (`updateSpans`, `src/hook/profiler.ts`): `count` is the number of writes and `end` is the start plus the summed time, not the real end.

Contracts: `architecture.md` section 4. New in `types.ts`: nothing.

## Verify first

1. Write a failing unit test: a parent update around two slow children.
2. Look at how the hook joins updates: which child rows can be placed inside a joined row, and what `ownUpdates` already removes.
3. Measure hook-agents.js with the change.

## Decisions

- Subtract only the time of component rows that ran inside the update. Never subtract nested rows twice: use the union of the outermost ones (`unionLength`).
- The own times of all components of an activity never add up to more than the activity. Clamp at zero.
- A row counts as approximate when its update row has `count` above 1 and children were subtracted.
- If hook-agents.js goes over its bar, shorten code there with the same behaviour. Never a second rule for agents.

## Risks

- Existing tests may have fixed the wrong numbers. Change them only where the new rule explains the difference.
- Compare uses summed values of its own (`profile-compare.ts`): check that it does not keep the old rule.
