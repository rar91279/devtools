## 1. Build

- [x] 1.1 Verify first: each point of `design.md`. Drop what is not true and write the reason into Results below.
- [x] 1.2 Tests first: a parent around slow children; nested children counted once; joined updates; the sum never above the activity; waiting above working.
- [x] 1.3 Change `rankComponents`; keep one function for panel and agents.
- [x] 1.4 Tooltip on Total and the missing share.
- [x] 1.5 Update or add the e2e spec, do not run it.
- [x] 1.6 Docs in sync: `profiler.adoc` (Ranked).
- [x] 1.7 `bun run lint`, the touched unit tests and `bun run build` are green; the four byte bars hold. Write the bytes into Results.

## 2. QA (one QA at the end of the round)

- [x] 2.1 [e2e] both fixtures: a slow child inside a parent update stands first in Ranked.
- [x] 2.2 Compare the share with a calculation by hand from the saved profile.

## Results

- Verified: update rows have no parent, so rows inside them are found by time. A joined row stands where its first update began and is as long as all of them together. `ownUpdates` (time of the component's own updates that ran in its rows) also holds the children of those updates, so taking only the children away from the update would have counted them twice; `misplaced` in `profile.ts` corrects this.
- Rule: each moment of the activity counts for the row that began last; waiting is no work. This also ends the double count of Aurelia 1, which binds all siblings before it attaches them, and of an update that a child's hook causes in its parent.
- Changed with it: profiles saved without `ownUpdates` rank by the place of the rows (requirement "Updates inside a component's own hooks counted once"), because their sum could be above the activity.
- After the review: `misplaced` corrects joined rows only, and only when the rows carry `ownUpdates`. Otherwise the place in time decides, so idle time in the activity no longer lets a component count twice. Not decidable from the recording: joined updates of which some ran in an own row with `ownUpdates` and others in the Aurelia 1 gap between bind and attached, or around an own row, can still count that part twice, within the idle time.
- Compare lists the time of each row, not a total per component, so it does not have the old rule.
- Structure: `rankInstances` holds the rule for one activity; `rankComponents` adds up its result for the panel, agents call it directly. Agents do not get the word "approximate".
- Not fixed: the hook counts an update that runs inside another update of the same component twice (plain repeat rows, for example). Ranked cuts such a row at the end of its activity; see the backlog.
- Bytes: hook.js 258,936 (unchanged), hook-plugins.js 19,856 (was 19,918), hook-agents.js 29,995 (was 29,941), prehook.js 3,714. Room came from merged code in `profile.ts`, `startup.ts` and `profile-compare.ts` and from leaving out the unused `Symbol.toStringTag` of the bundles.
- 20,000 rows are ranked in about 45 ms (was 26 ms).
- The e2e spec was written and not run.
